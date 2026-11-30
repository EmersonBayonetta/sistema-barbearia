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
  Sparkles,
  UserCheck,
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

  const gruposOrganizados = useMemo(() => {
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
    const matrizes = empresas.filter((e) => e.matrizId === null);

    const grupos: Array<{ principal: Empresa; filiais: Empresa[] }> = [];

    for (const m of matrizes) {
      const filiaisDesta = filtradas.filter((f) => f.matrizId === m.id);
      const matrizVisivel = idsFiltrados.has(m.id);

      if (matrizVisivel || filiaisDesta.length > 0) {
        grupos.push({
          principal: m,
          filiais: filiaisDesta,
        });
      }
    }

    const matrizesUsadas = new Set(grupos.map((g) => g.principal.id));
    for (const item of filtradas) {
      if (item.matrizId && !matrizesUsadas.has(item.matrizId)) {
        const pai = empresas.find((e) => e.id === item.matrizId);
        if (pai && !matrizesUsadas.has(pai.id)) {
          matrizesUsadas.add(pai.id);
          grupos.push({
            principal: pai,
            filiais: filtradas.filter((f) => f.matrizId === pai.id),
          });
        }
      }
    }

    return grupos;
  }, [empresas, busca, mostrarInativas]);

  const entrarNaUnidade = (empresa: Empresa) => {
    navigate(`/empresa/${empresa.id}/agendamentos`);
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
                Selecione a unidade ou filial para abrir os agendamentos · Expediente 08:00 às 20:00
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

        {/* Lista de Matrizes e Filiais */}
        {carregando ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-xl border border-[#E5E7EB] bg-white"
              />
            ))}
          </div>
        ) : gruposOrganizados.length === 0 ? (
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
          <div className="space-y-6">
            {gruposOrganizados.map(({ principal, filiais }) => {
              const temFiliais = filiais.length > 0;
              const situacaoPrincipal = obterSituacaoUnidadeHoje(principal);

              return (
                <section
                  key={principal.id}
                  className="atelier-card overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
                >
                  {/* Cabeçalho da Matriz / Unidade Principal */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F1F5F9] bg-white px-6 py-5">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#111827] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                          <Building2 className="h-3 w-3" />
                          {temFiliais ? 'Matriz' : 'Unidade Principal'}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            !principal.ativa
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : situacaoPrincipal.abertaAgora
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              !principal.ativa
                                ? 'bg-rose-600'
                                : situacaoPrincipal.abertaAgora
                                  ? 'bg-emerald-600'
                                  : 'bg-amber-500'
                            }`}
                          />
                          {situacaoPrincipal.rotulo}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <h2 className="font-editorial text-xl font-semibold text-[#111827] sm:text-2xl">
                          {principal.nome}
                        </h2>
                        {principal.apelidoUnidade ? (
                          <span className="text-sm font-medium text-[#6B7280]">
                            · {principal.apelidoUnidade}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#6B7280]">
                        {principal.endereco ? (
                          <span className="inline-flex items-center gap-1.5 text-[#374151]">
                            <MapPin className="h-3.5 w-3.5 text-[#9CA3AF]" />
                            {principal.endereco}
                          </span>
                        ) : null}
                        {principal.telefone ? (
                          <span className="tabular-nums-mono inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-[#9CA3AF]" />
                            {formatarTelefone(principal.telefone)}
                          </span>
                        ) : null}
                        <span className="tabular-nums-mono inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-[#9CA3AF]" />
                          {principal.horarioAbertura}–{principal.horarioFechamento}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-[#6B7280]">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5 text-[#9CA3AF]" />
                          <strong className="tabular-nums-mono font-semibold text-[#111827]">
                            {principal._count?.profissionais ?? 0}
                          </strong>{' '}
                          barbeiro(s) (2 turnos)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5 text-[#9CA3AF]" />
                          <strong className="tabular-nums-mono font-semibold text-[#111827]">
                            {principal._count?.servicos ?? 0}
                          </strong>{' '}
                          serviço(s)
                        </span>
                        <span className="tabular-nums-mono text-[#9CA3AF]">
                          CNPJ {formatarCnpj(principal.cnpj)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => entrarNaUnidade(principal)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#1F2937]"
                    >
                      Operar {principal.apelidoUnidade || 'unidade'}
                      <ArrowRight className="h-4 w-4 text-[#9CA3AF]" />
                    </button>
                  </div>

                  {/* Filiais definidas por unidade */}
                  {temFiliais ? (
                    <div className="bg-[#F9FAFB] p-5 sm:px-6">
                      <p className="mb-3.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B7280]">
                        <GitBranch className="h-3.5 w-3.5 text-[#9CA3AF]" />
                        Filiais por unidade ({filiais.length})
                      </p>
                      <div className="grid gap-3.5 md:grid-cols-2">
                        {filiais.map((filial) => {
                          const situacaoFilial = obterSituacaoUnidadeHoje(filial);
                          return (
                            <div
                              key={filial.id}
                              className="group flex flex-col justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 transition hover:border-[#D1D5DB] hover:shadow-xs"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-semibold text-[#111827]">
                                      {filial.apelidoUnidade || filial.nome}
                                    </p>
                                    {filial.endereco ? (
                                      <p className="mt-1 flex items-center gap-1 text-xs text-[#6B7280]">
                                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                                        {filial.endereco}
                                      </p>
                                    ) : null}
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                      !filial.ativa
                                        ? 'border-rose-200 bg-rose-50 text-rose-700'
                                        : situacaoFilial.abertaAgora
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                          : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]'
                                    }`}
                                  >
                                    {situacaoFilial.rotulo}
                                  </span>
                                </div>

                                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280]">
                                  <span className="tabular-nums-mono inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3 text-[#9CA3AF]" />
                                    {filial.horarioAbertura}–{filial.horarioFechamento}
                                  </span>
                                  {filial.telefone ? (
                                    <span className="tabular-nums-mono inline-flex items-center gap-1">
                                      <Phone className="h-3 w-3 text-[#9CA3AF]" />
                                      {formatarTelefone(filial.telefone)}
                                    </span>
                                  ) : null}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
                                <span className="tabular-nums-mono text-[11px] text-[#6B7280]">
                                  {filial._count?.profissionais ?? 0} barbeiro(s) ·{' '}
                                  {filial._count?.servicos ?? 0} serviço(s)
                                </span>

                                <button
                                  type="button"
                                  onClick={() => entrarNaUnidade(filial)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition hover:bg-[#111827] hover:text-white"
                                >
                                  Selecionar unidade
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
