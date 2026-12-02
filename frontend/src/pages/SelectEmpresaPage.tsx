import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Clock,
  GitBranch,
  MapPin,
  Phone,
  Search,
} from 'lucide-react';
import { ApiErrorBanner } from '../components/ui/ApiErrorBanner';
import { BrandLogo } from '../components/ui/BrandMark';
import { ApiError, empresasApi } from '../lib/api';
import {
  formatarCnpj,
  formatarTelefone,
  obterPartesBrasil,
  parseHorarioParaMinutos,
} from '../lib/formatters';
import type { Empresa } from '../types/api';

function obterSituacaoUnidadeHoje(empresa: Empresa): {
  abertaAgora: boolean;
  funcionaHoje: boolean;
  rotulo: string;
} {
  if (!empresa.ativa) {
    return { abertaAgora: false, funcionaHoje: false, rotulo: 'Unidade desativada' };
  }
  const agora = obterPartesBrasil(new Date());
  const dias = empresa.diasFuncionamento.split(',').map(Number);
  const funcionaHoje = dias.includes(agora.diaSemana);

  if (!funcionaHoje) {
    return { abertaAgora: false, funcionaHoje: false, rotulo: 'Fechada hoje' };
  }

  const ab = parseHorarioParaMinutos(empresa.horarioAbertura);
  const fe = parseHorarioParaMinutos(empresa.horarioFechamento);
  const abertaAgora = agora.minutosDoDia >= ab && agora.minutosDoDia <= fe;

  return {
    abertaAgora,
    funcionaHoje: true,
    rotulo: abertaAgora ? 'Aberta agora' : `Abre ${empresa.horarioAbertura}`,
  };
}

export function SelectEmpresaPage() {
  const navigate = useNavigate();

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [mostrarInativas, setMostrarInativas] = useState(false);

  const carregarEmpresas = async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await empresasApi.listar(false);
      setEmpresas(lista);
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar as unidades da barbearia.',
      );
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    void carregarEmpresas();
  }, []);

  const matrizesComFiliais = useMemo(() => {
    const ids = new Set<number>();
    for (const item of empresas) {
      if (item.matrizId !== null) {
        ids.add(item.matrizId);
      }
    }
    return ids;
  }, [empresas]);

  const unidadesFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const filtradas = empresas.filter((e) => {
      if (!mostrarInativas && !e.ativa) return false;
      if (!termo) return true;
      return (
        e.nome.toLowerCase().includes(termo) ||
        (e.apelidoUnidade ?? '').toLowerCase().includes(termo) ||
        (e.endereco ?? '').toLowerCase().includes(termo) ||
        e.cnpj.toLowerCase().includes(termo)
      );
    });

    const idsFiltrados = new Set(filtradas.map((e) => e.id));
    const adicionados = new Set<number>();
    const ordenadas: Empresa[] = [];

    for (const m of empresas.filter((e) => e.matrizId === null)) {
      if (idsFiltrados.has(m.id)) {
        ordenadas.push(m);
        adicionados.add(m.id);
      }
      for (const f of filtradas.filter((item) => item.matrizId === m.id)) {
        ordenadas.push(f);
        adicionados.add(f.id);
      }
    }

    for (const item of filtradas) {
      if (!adicionados.has(item.id)) {
        ordenadas.push(item);
      }
    }

    return ordenadas;
  }, [empresas, busca, mostrarInativas]);

  const entrarNaUnidade = (empresa: Empresa) => {
    navigate(`/empresa/${empresa.id}/dashboard`);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      {/* Cabeçalho minimalista — sem botão Admin */}
      <header className="border-b border-[#1E242C] bg-[#0F1318] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-6 sm:px-8">
          <div className="flex items-center gap-5">
            <BrandLogo className="h-16 w-20 shrink-0" />

            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#8B95A5]">
                Central de Atendimento
              </p>
              <h1 className="font-editorial text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                RPV Barbearia Shop
              </h1>
              <p className="text-xs text-[#9CA3AF] sm:text-sm">
                Selecione a empresa/unidade para abrir o dashboard · Expediente 08:00 às 20:00
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
        {erro ? (
          <ApiErrorBanner message={erro} onRetry={carregarEmpresas} retrying={carregando} />
        ) : null}

        {/* Barra de busca e filtro */}
        <div className="atelier-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar matriz, filial, rua ou bairro..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] py-2 pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] outline-none transition focus:border-[#111827] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#4B5563]">
              <input
                type="checkbox"
                checked={mostrarInativas}
                onChange={(e) => setMostrarInativas(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#111827]"
              />
              Mostrar unidades inativas
            </label>
            <span className="tabular-nums-mono hidden rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1 text-[11px] font-medium text-[#374151] sm:inline">
              {empresas.filter((e) => e.ativa).length} unidade(s) ativa(s)
            </span>
          </div>
        </div>

        {/* Grade padronizada de unidades */}
        {carregando ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-60 animate-pulse rounded-xl border border-[#E5E7EB] bg-white"
              />
            ))}
          </div>
        ) : unidadesFiltradas.length === 0 ? (
          <div className="atelier-card rounded-xl border border-dashed border-[#D1D5DB] bg-white px-6 py-14 text-center">
            <Building2 className="mx-auto h-10 w-10 text-[#9CA3AF]" strokeWidth={1.4} />
            <h2 className="mt-3 text-base font-semibold text-[#111827]">
              Nenhuma unidade disponível para seleção
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              {busca
                ? 'Tente limpar o filtro de busca ou exibir unidades inativas.'
                : 'Nenhuma unidade ativa encontrada no momento.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {unidadesFiltradas.map((unidade) => {
              const situacao = obterSituacaoUnidadeHoje(unidade);
              const ehFilial = unidade.matrizId !== null;
              const tipoRotulo = ehFilial
                ? 'Filial'
                : matrizesComFiliais.has(unidade.id)
                  ? 'Matriz'
                  : 'Unidade Principal';

              return (
                <button
                  key={unidade.id}
                  type="button"
                  onClick={() => entrarNaUnidade(unidade)}
                  className={`atelier-card group flex h-full w-full cursor-pointer flex-col justify-between rounded-xl border border-[#1E242C] bg-[#0F1318] p-5 text-left text-white transition-colors duration-150 hover:border-[#323C4A] hover:bg-[#1E252E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] ${
                    !unidade.ativa ? 'opacity-75' : ''
                  }`}
                >
                  <div className="w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#28303B] bg-[#161B22] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#E5E7EB]">
                        {ehFilial ? (
                          <GitBranch className="h-3 w-3 text-[#9CA3AF]" />
                        ) : (
                          <Building2 className="h-3 w-3 text-[#9CA3AF]" />
                        )}
                        {tipoRotulo}
                      </span>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                          !unidade.ativa
                            ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                            : situacao.abertaAgora
                              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                              : 'border-[#28303B] bg-[#161B22] text-[#D1D5DB]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            !unidade.ativa
                              ? 'bg-rose-400'
                              : situacao.abertaAgora
                                ? 'bg-emerald-400'
                                : 'bg-amber-400'
                          }`}
                        />
                        {situacao.rotulo}
                      </span>
                    </div>

                    <div className="mt-4">
                      <h2 className="font-editorial text-xl font-semibold text-white">
                        {unidade.apelidoUnidade || unidade.nome}
                      </h2>
                      <p className="mt-0.5 truncate text-xs font-medium text-[#8B95A5]">
                        {unidade.matriz ? `${unidade.matriz.nome} · Filial` : unidade.nome}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-[#D1D5DB]">
                      <p className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B95A5]" />
                        <span className="line-clamp-1">
                          {unidade.endereco || 'Endereço não informado'}
                        </span>
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#9CA3AF]">
                        <span className="tabular-nums-mono inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#8B95A5]" />
                          {unidade.horarioAbertura}–{unidade.horarioFechamento}
                        </span>
                        {unidade.telefone ? (
                          <span className="tabular-nums-mono inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-[#8B95A5]" />
                            {formatarTelefone(unidade.telefone)}
                          </span>
                        ) : null}
                      </div>

                      <p className="tabular-nums-mono text-[11px] text-[#8B95A5]">
                        CNPJ {formatarCnpj(unidade.cnpj)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex w-full items-center justify-between gap-3 border-t border-[#1E242C] pt-3.5 transition-colors group-hover:border-[#2C3542]">
                    <span className="tabular-nums-mono whitespace-nowrap text-[11px] text-[#9CA3AF]">
                      {unidade._count?.profissionais ?? 0} barbeiro(s) ·{' '}
                      {unidade._count?.servicos ?? 0} serviço(s)
                    </span>

                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-white">
                      Selecionar
                      <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
