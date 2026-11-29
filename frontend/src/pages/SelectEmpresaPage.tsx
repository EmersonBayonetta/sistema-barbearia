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
import { AtelierRule, BrandDivider, BrandLogo } from '../components/ui/BrandMark';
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
    <div className="min-h-screen text-[#211C0D]">
      {/* Cabeçalho exclusivo do Atendente — sem botão Admin */}
      <header className="relative overflow-hidden bg-[#211C0D] text-[#F8F5E3] shadow-xl">
        <AtelierRule />
        <div
          className="pointer-events-none absolute -right-20 -top-16 h-72 w-72 rotate-12 bg-[#F1B014]/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-12 h-44 w-44 rotate-12 bg-[#F1B014]/15"
          aria-hidden="true"
        />

        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-7 sm:px-8">
          <div className="flex items-center gap-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[#F1B014]/35 bg-[#181408] p-2 shadow-lg">
              <BrandLogo className="h-full w-full" />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-editorial text-3xl uppercase tracking-wider text-[#F8F5E3] leading-none sm:text-4xl">
                  RPV Barbearia Shop
                </h1>
                <span className="rounded-md bg-[#F1B014] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#211C0D]">
                  Since 2026
                </span>
              </div>

              <div className="max-w-md">
                <BrandDivider label="CENTRAL DE ATENDIMENTO" tone="dark" />
              </div>

              <p className="text-xs text-[#D6D0BA] sm:text-sm">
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
        <div className="atelier-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6BC] bg-[#FFFDF5] px-4 py-3.5">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#605C4E]" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar matriz, filial, rua ou bairro..."
              className="w-full rounded-lg border border-[#D4CCB0] bg-[#F8F5E3]/55 py-2 pl-9 pr-3 text-sm text-[#211C0D] outline-none transition focus:border-[#F1B014] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#605C4E]">
              <input
                type="checkbox"
                checked={mostrarInativas}
                onChange={(e) => setMostrarInativas(e.target.checked)}
                className="h-4 w-4 rounded border-[#C8C0A2] accent-[#211C0D]"
              />
              Mostrar unidades inativas
            </label>
            <span className="tabular-nums-mono hidden rounded-full border border-[#DDD6BC] bg-[#F8F5E3] px-3 py-1 text-[11px] font-semibold text-[#211C0D] sm:inline">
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
                className="h-56 animate-pulse rounded-xl border border-[#DDD6BC] bg-white"
              />
            ))}
          </div>
        ) : gruposOrganizados.length === 0 ? (
          <div className="atelier-card rounded-xl border border-dashed border-[#C8C0A2] bg-white px-6 py-14 text-center">
            <Building2 className="mx-auto h-10 w-10 text-[#605C4E]" strokeWidth={1.4} />
            <h2 className="mt-3 text-base font-semibold text-[#211C0D]">
              Nenhuma unidade disponível para seleção
            </h2>
            <p className="mt-1 text-sm text-[#605C4E]">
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
                  className="atelier-card overflow-hidden rounded-2xl border border-[#D4CCB0] bg-[#FFFDF7]"
                >
                  {/* Cabeçalho Flagship da Matriz / Unidade Principal */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E1C9] bg-gradient-to-r from-[#FFFDF7] via-[#FBF8E9] to-[#F5EECA] px-6 py-5">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#211C0D] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#F1B014]">
                          <Building2 className="h-3 w-3" />
                          {temFiliais ? 'Matriz' : 'Unidade Principal'}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            !principal.ativa
                              ? 'border-[#EAB8B0] bg-[#FDF0EE] text-[#9B2C2C]'
                              : situacaoPrincipal.abertaAgora
                                ? 'border-[#B3D5C0] bg-[#ECF5EE] text-[#1E5B3A]'
                                : 'border-[#D4CCB0] bg-white text-[#605C4E]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              !principal.ativa
                                ? 'bg-[#9B2C2C]'
                                : situacaoPrincipal.abertaAgora
                                  ? 'bg-[#1E5B3A]'
                                  : 'bg-[#F1B014]'
                            }`}
                          />
                          {situacaoPrincipal.rotulo}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-2.5">
                        <h2 className="font-editorial text-3xl uppercase text-[#211C0D] leading-none">
                          {principal.nome}
                        </h2>
                        {principal.apelidoUnidade ? (
                          <span className="text-sm font-bold text-[#8A5E00]">
                            · {principal.apelidoUnidade}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#605C4E]">
                        {principal.endereco ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#211C0D]">
                            <MapPin className="h-3.5 w-3.5 text-[#B47D00]" />
                            {principal.endereco}
                          </span>
                        ) : null}
                        {principal.telefone ? (
                          <span className="tabular-nums-mono inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-[#B47D00]" />
                            {formatarTelefone(principal.telefone)}
                          </span>
                        ) : null}
                        <span className="tabular-nums-mono inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-[#B47D00]" />
                          {principal.horarioAbertura}–{principal.horarioFechamento}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-[#605C4E]">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5" />
                          <strong className="tabular-nums-mono text-[#211C0D]">
                            {principal._count?.profissionais ?? 0}
                          </strong>{' '}
                          barbeiro(s) (2 turnos)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" />
                          <strong className="tabular-nums-mono text-[#211C0D]">
                            {principal._count?.servicos ?? 0}
                          </strong>{' '}
                          serviço(s)
                        </span>
                        <span className="tabular-nums-mono opacity-75">
                          CNPJ {formatarCnpj(principal.cnpj)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => entrarNaUnidade(principal)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#211C0D] px-5 py-2.5 text-sm font-semibold text-[#F8F5E3] shadow-xs transition hover:bg-[#332C15]"
                    >
                      Operar {principal.apelidoUnidade || 'unidade'}
                      <ArrowRight className="h-4 w-4 text-[#F1B014]" />
                    </button>
                  </div>

                  {/* Filiais definidas por unidade */}
                  {temFiliais ? (
                    <div className="bg-[#F8F5E3]/55 p-5 sm:px-6">
                      <p className="mb-3.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#605C4E]">
                        <GitBranch className="h-3.5 w-3.5 text-[#B47D00]" />
                        Filiais por unidade ({filiais.length})
                      </p>
                      <div className="grid gap-3.5 md:grid-cols-2">
                        {filiais.map((filial) => {
                          const situacaoFilial = obterSituacaoUnidadeHoje(filial);
                          return (
                            <div
                              key={filial.id}
                              className="group flex flex-col justify-between gap-3 rounded-xl border border-[#DDD6BC] border-l-[4px] border-l-[#F1B014] bg-white p-4 transition hover:border-[#C8C0A2] hover:shadow-sm"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-base font-bold text-[#211C0D]">
                                      {filial.apelidoUnidade || filial.nome}
                                    </p>
                                    {filial.endereco ? (
                                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#605C4E]">
                                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B47D00]" />
                                        {filial.endereco}
                                      </p>
                                    ) : null}
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                      !filial.ativa
                                        ? 'border-[#EAB8B0] bg-[#FDF0EE] text-[#9B2C2C]'
                                        : situacaoFilial.abertaAgora
                                          ? 'border-[#B3D5C0] bg-[#ECF5EE] text-[#1E5B3A]'
                                          : 'border-[#D4CCB0] bg-[#F8F5E3] text-[#605C4E]'
                                    }`}
                                  >
                                    {situacaoFilial.rotulo}
                                  </span>
                                </div>

                                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#605C4E]">
                                  <span className="tabular-nums-mono inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3 text-[#B47D00]" />
                                    {filial.horarioAbertura}–{filial.horarioFechamento}
                                  </span>
                                  {filial.telefone ? (
                                    <span className="tabular-nums-mono inline-flex items-center gap-1">
                                      <Phone className="h-3 w-3 text-[#B47D00]" />
                                      {formatarTelefone(filial.telefone)}
                                    </span>
                                  ) : null}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAD4] pt-3">
                                <span className="tabular-nums-mono text-[11px] text-[#605C4E]">
                                  {filial._count?.profissionais ?? 0} barbeiro(s) ·{' '}
                                  {filial._count?.servicos ?? 0} serviço(s)
                                </span>

                                <button
                                  type="button"
                                  onClick={() => entrarNaUnidade(filial)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1B014] px-3.5 py-1.5 text-xs font-bold text-[#211C0D] transition hover:bg-[#F5BE38]"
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
