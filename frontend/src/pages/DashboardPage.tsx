import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  RefreshCw,
  Scissors,
  UserX,
  XCircle,
} from 'lucide-react';
import { AgendamentoDetalhesDrawer } from '../components/agenda/AgendamentoDetalhesDrawer';
import { AgendamentoFormDrawer } from '../components/agenda/AgendamentoFormDrawer';
import { DisponibilidadeProfissionaisChart } from '../components/agenda/DisponibilidadeProfissionaisChart';
import { ApiErrorBanner } from '../components/ui/ApiErrorBanner';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useEmpresaAtiva } from '../context/EmpresaContext';
import { useToast } from '../context/ToastContext';
import { agendamentosApi, ApiError, servicosApi } from '../lib/api';
import {
  formatarDataCurta,
  formatarDataExtenso,
  formatarMoeda,
  formatarNomeCliente,
  formatarTelefone,
  obterHojeBrasilStr,
  obterPartesBrasil,
  somarDiasStr,
} from '../lib/formatters';
import type {
  Agendamento,
  DashboardResponse,
  DisponibilidadeResponse,
  Servico,
  StatusAgendamento,
} from '../types/api';

type FiltroNaoFinalizados = 'todos' | 'atrasados' | 'data';

export function DashboardPage() {
  const { empresa } = useEmpresaAtiva();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const dataInicialParam = searchParams.get('data');
  const [dataSelecionada, setDataSelecionada] = useState<string>(() =>
    dataInicialParam && /^\d{4}-\d{2}-\d{2}$/.test(dataInicialParam)
      ? dataInicialParam
      : obterHojeBrasilStr(),
  );
  const [servicoReferenciaId, setServicoReferenciaId] = useState<number | 'padrao'>('padrao');
  const [filtroEmAberto, setFiltroEmAberto] = useState<FiltroNaoFinalizados>('todos');

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [disponibilidade, setDisponibilidade] = useState<DisponibilidadeResponse | null>(null);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [formAberto, setFormAberto] = useState(false);
  const [slotInicial, setSlotInicial] = useState<{
    profissionalId: number;
    inicioIso: string;
  } | null>(null);
  const [agendamentoEdicao, setAgendamentoEdicao] = useState<Agendamento | null>(null);
  const [agendamentoDetalhe, setAgendamentoDetalhe] = useState<Agendamento | null>(null);

  const [acaoEmCurso, setAcaoEmCurso] = useState<{
    agendamento: Agendamento;
    novoStatus: 'CONCLUIDO' | 'FALTOU' | 'CANCELADO';
  } | null>(null);
  const [salvandoBaixa, setSalvandoBaixa] = useState(false);

  const hojeStr = obterHojeBrasilStr();
  const amanhaStr = useMemo(() => somarDiasStr(hojeStr, 1), [hojeStr]);

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [respDash, respDisp, listaServicos] = await Promise.all([
        agendamentosApi.dashboard(empresa.id, dataSelecionada),
        agendamentosApi.disponibilidade(empresa.id, {
          data: dataSelecionada,
          servicoIds: servicoReferenciaId !== 'padrao' ? [servicoReferenciaId] : undefined,
          duracaoMinutos: servicoReferenciaId === 'padrao' ? 60 : undefined,
        }),
        servicosApi.listar(empresa.id, true),
      ]);
      setDashboard(respDash);
      setDisponibilidade(respDisp);
      setServicos(listaServicos);
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Erro ao carregar os agendamentos em aberto e indicadores da unidade.',
      );
    } finally {
      setCarregando(false);
    }
  }, [empresa.id, dataSelecionada, servicoReferenciaId]);

  useEffect(() => {
    void carregarDados();
  }, [carregarDados]);

  const abrirSlotParaAgendar = (profissionalId: number, inicioIso: string) => {
    setAgendamentoEdicao(null);
    setSlotInicial({ profissionalId, inicioIso });
    setFormAberto(true);
  };

  const abrirEdicao = (ag: Agendamento) => {
    setSlotInicial(null);
    setAgendamentoEdicao(ag);
    setFormAberto(true);
  };

  const naoFinalizadosTodos = dashboard?.naoFinalizados ?? [];
  const naoFinalizadosAtrasados = dashboard?.atrasados ?? [];
  const naoFinalizadosNaData = useMemo(
    () =>
      naoFinalizadosTodos.filter(
        (ag) => obterPartesBrasil(ag.inicio).dataStr === dataSelecionada,
      ),
    [naoFinalizadosTodos, dataSelecionada],
  );

  const listaNaoFinalizadosVisivel = useMemo(() => {
    if (filtroEmAberto === 'atrasados') return naoFinalizadosAtrasados;
    if (filtroEmAberto === 'data') return naoFinalizadosNaData;
    return naoFinalizadosTodos;
  }, [filtroEmAberto, naoFinalizadosTodos, naoFinalizadosAtrasados, naoFinalizadosNaData]);

  const valorTotalEmAberto = useMemo(
    () => naoFinalizadosTodos.reduce((acc, item) => acc + item.valorTotal, 0),
    [naoFinalizadosTodos],
  );

  const executarBaixaRapida = async () => {
    if (!acaoEmCurso) return;
    setSalvandoBaixa(true);
    const rotulosStatus = {
      CONCLUIDO: 'Concluído',
      FALTOU: 'Faltou',
      CANCELADO: 'Cancelado',
    };
    try {
      await agendamentosApi.atualizarStatus(empresa.id, acaoEmCurso.agendamento.id, {
        status: acaoEmCurso.novoStatus as StatusAgendamento,
      });
      notify({
        variant: 'success',
        title: 'Atendimento finalizado',
        description: `${formatarNomeCliente(acaoEmCurso.agendamento.cliente)} marcado como ${rotulosStatus[acaoEmCurso.novoStatus]}.`,
      });
      setAcaoEmCurso(null);
      await carregarDados();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Não foi possível finalizar',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
    } finally {
      setSalvandoBaixa(false);
    }
  };

  const agendamentosDia: Agendamento[] = dashboard?.agendamentosDia ?? [];

  return (
    <div className="space-y-5">
      {/* Cabeçalho Principal */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#111827] sm:text-3xl">
            Dashboard · Agendamentos Não Finalizados
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Acompanhe todos os atendimentos em aberto aguardando conclusão, os indicadores do dia e o
            gráfico de horários livres.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              navigate(`/empresa/${empresa.id}/agendamentos?data=${dataSelecionada}`)
            }
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#374151] transition hover:bg-[#F9FAFB]"
          >
            <CalendarDays className="h-4 w-4 text-[#6B7280]" />
            Calendário &amp; Visão Geral
          </button>

          <button
            type="button"
            disabled={!empresa.ativa}
            onClick={() => {
              setAgendamentoEdicao(null);
              setSlotInicial(null);
              setFormAberto(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#1F2937] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#9CA3AF]" />
            Novo Agendamento
          </button>
        </div>
      </div>

      {erro ? <ApiErrorBanner message={erro} onRetry={carregarDados} retrying={carregando} /> : null}

      {/* Barra de Seleção de Data */}
      <section className="atelier-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-0.5">
            <button
              type="button"
              onClick={() => setDataSelecionada((prev) => somarDiasStr(prev, -1))}
              className="rounded-md p-1.5 text-[#374151] hover:bg-white"
              aria-label="Dia anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDataSelecionada(hojeStr)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                dataSelecionada === hojeStr
                  ? 'bg-[#111827] text-white'
                  : 'text-[#6B7280] hover:bg-white hover:text-[#111827]'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setDataSelecionada(amanhaStr)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                dataSelecionada === amanhaStr
                  ? 'bg-[#111827] text-white'
                  : 'text-[#6B7280] hover:bg-white hover:text-[#111827]'
              }`}
            >
              Amanhã
            </button>
            <button
              type="button"
              onClick={() => setDataSelecionada((prev) => somarDiasStr(prev, 1))}
              className="rounded-md p-1.5 text-[#374151] hover:bg-white"
              aria-label="Próximo dia"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <input
            type="date"
            value={dataSelecionada}
            onChange={(e) => e.target.value && setDataSelecionada(e.target.value)}
            className="tabular-nums-mono rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-medium text-[#111827] outline-none focus:border-[#111827] focus:bg-white"
          />

          <span className="hidden md:inline capitalize text-sm font-medium text-[#6B7280]">
            {formatarDataExtenso(dataSelecionada)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void carregarDados()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`} />
          Atualizar dashboard
        </button>
      </section>

      {/* Indicadores Operacionais & Financeiros da Data */}
      {dashboard ? (
        <section className="grid gap-3 md:grid-cols-3">
          <div className="atelier-card rounded-xl border border-[#E5E7EB] bg-white px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]">
                Pendentes na data
              </p>
              <span className="h-2 w-2 rounded-full bg-amber-500" />
            </div>
            <p className="tabular-nums-mono mt-2 text-2xl font-semibold text-[#111827]">
              {dashboard.resumo.pendentesDia}
            </p>
            <p className="tabular-nums-mono mt-1 text-xs text-[#6B7280]">
              Previsto: {formatarMoeda(dashboard.resumo.faturamentoPrevistoDia)}
            </p>
          </div>

          <div className="atelier-card rounded-xl border border-[#E5E7EB] bg-white px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]">
                Concluídos na data
              </p>
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
            </div>
            <p className="tabular-nums-mono mt-2 text-2xl font-semibold text-emerald-700">
              {dashboard.resumo.concluidosDia}
            </p>
            <p className="tabular-nums-mono mt-1 text-xs text-[#6B7280]">
              Realizado: {formatarMoeda(dashboard.resumo.faturamentoConcluidoDia)}
            </p>
          </div>

          <div className="atelier-card rounded-xl border border-[#E5E7EB] bg-white px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]">
                Faltas / Cancelados
              </p>
              <span className="h-2 w-2 rounded-full bg-rose-500" />
            </div>
            <p className="tabular-nums-mono mt-2 text-2xl font-semibold text-[#111827]">
              {dashboard.resumo.faltasDia}{' '}
              <span className="text-base font-normal text-[#9CA3AF]">
                / {dashboard.resumo.canceladosDia}
              </span>
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">Vagas liberadas na data</p>
          </div>
        </section>
      ) : null}

      {/* SEÇÃO PRINCIPAL DO PONTO FIXO 2: Agendamentos que ainda não foram finalizados */}
      <section className="atelier-card overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] bg-[#111827] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#374151] bg-[#1F2937] text-[#F1B014]">
              {naoFinalizadosAtrasados.length > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CalendarClock className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="font-editorial text-lg font-semibold text-white leading-tight sm:text-xl">
                Agendamentos Ainda Não Finalizados ({naoFinalizadosTodos.length})
              </h2>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                {naoFinalizadosAtrasados.length > 0 ? (
                  <>
                    <strong className="text-amber-400">
                      {naoFinalizadosAtrasados.length} atrasado(s) aguardando baixa
                    </strong>{' '}
                    ·{' '}
                  </>
                ) : null}
                Total em aberto:{' '}
                <strong className="tabular-nums-mono text-white">
                  {formatarMoeda(valorTotalEmAberto)}
                </strong>
              </p>
            </div>
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-[#374151] bg-[#1F2937] p-0.5 text-xs">
            {[
              { id: 'todos' as const, label: `Todos em aberto (${naoFinalizadosTodos.length})` },
              {
                id: 'atrasados' as const,
                label: `Atrasados urgentes (${naoFinalizadosAtrasados.length})`,
              },
              {
                id: 'data' as const,
                label: `Na data (${naoFinalizadosNaData.length})`,
              },
            ].map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => setFiltroEmAberto(op.id)}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  filtroEmAberto === op.id
                    ? 'bg-white text-[#111827]'
                    : 'text-[#D1D5DB] hover:text-white'
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5">
          {carregando && !dashboard ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-[#F3F4F6]" />
              ))}
            </div>
          ) : listaNaoFinalizadosVisivel.length === 0 ? (
            <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/70 px-6 py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-emerald-900">
                Nenhum agendamento em aberto neste filtro
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Todos os atendimentos listados aqui já foram finalizados ou você pode abrir um novo
                horário acima.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {listaNaoFinalizadosVisivel.map((ag) => {
                const pIni = obterPartesBrasil(ag.inicio);
                const pFim = obterPartesBrasil(ag.fim);
                return (
                  <div
                    key={ag.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-2xs transition ${
                      ag.atrasado
                        ? 'border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/60'
                        : 'border-[#E5E7EB] bg-white hover:border-[#D1D5DB]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setAgendamentoDetalhe(ag)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#111827]">
                          {formatarNomeCliente(ag.cliente)}
                        </span>
                        <span className="tabular-nums-mono text-xs text-[#6B7280]">
                          {formatarTelefone(ag.cliente.telefone)}
                        </span>
                        <StatusBadge status={ag.status} atrasado={ag.atrasado} />
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280]">
                        <span
                          className={`tabular-nums-mono inline-flex items-center gap-1 font-medium ${
                            ag.atrasado ? 'text-amber-800' : 'text-[#111827]'
                          }`}
                        >
                          <Clock
                            className={`h-3.5 w-3.5 ${
                              ag.atrasado ? 'text-amber-600' : 'text-[#9CA3AF]'
                            }`}
                          />
                          {formatarDataCurta(ag.inicio)} · {pIni.horaStr}–{pFim.horaStr}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Scissors className="h-3 w-3 text-[#9CA3AF]" />
                          {ag.profissional.nome}
                        </span>
                        <span className="truncate font-medium text-[#374151]">
                          {ag.servicos.map((s) => s.servico.nome).join(' + ')}
                        </span>
                        <span className="tabular-nums-mono font-semibold text-emerald-700">
                          {formatarMoeda(ag.valorTotal)}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAcaoEmCurso({ agendamento: ag, novoStatus: 'CONCLUIDO' })}
                        className="inline-flex items-center gap-1 rounded-md bg-[#047857] px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#065F46]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Concluir
                      </button>
                      <button
                        type="button"
                        onClick={() => setAcaoEmCurso({ agendamento: ag, novoStatus: 'FALTOU' })}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Faltou
                      </button>
                      <button
                        type="button"
                        onClick={() => setAcaoEmCurso({ agendamento: ag, novoStatus: 'CANCELADO' })}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:bg-[#F3F4F6]"
                        title="Cancelar agendamento"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Gráfico Metrificado dos Funcionários (Horários Disponíveis para Atendimento) */}
      <DisponibilidadeProfissionaisChart
        empresa={empresa}
        dataStr={dataSelecionada}
        disponibilidade={disponibilidade}
        agendamentosDia={agendamentosDia}
        servicos={servicos}
        servicoReferenciaId={servicoReferenciaId}
        carregando={carregando}
        onChangeServicoReferencia={setServicoReferenciaId}
        onAgendarHorario={abrirSlotParaAgendar}
      />

      <AgendamentoFormDrawer
        open={formAberto}
        onClose={() => setFormAberto(false)}
        empresa={empresa}
        agendamentoEdicao={agendamentoEdicao}
        slotInicial={slotInicial}
        dataPadrao={dataSelecionada}
        onSaved={() => {
          void carregarDados();
        }}
      />

      <AgendamentoDetalhesDrawer
        agendamento={agendamentoDetalhe}
        empresaId={empresa.id}
        onClose={() => setAgendamentoDetalhe(null)}
        onReagendar={abrirEdicao}
        onUpdated={() => {
          void carregarDados();
        }}
      />

      <ConfirmModal
        open={Boolean(acaoEmCurso)}
        title={
          acaoEmCurso?.novoStatus === 'CONCLUIDO'
            ? 'Confirmar conclusão do atendimento'
            : acaoEmCurso?.novoStatus === 'FALTOU'
              ? 'Registrar falta no atendimento'
              : 'Cancelar agendamento'
        }
        tone={acaoEmCurso?.novoStatus === 'CONCLUIDO' ? 'primary' : 'danger'}
        confirmLabel={
          acaoEmCurso?.novoStatus === 'CONCLUIDO'
            ? 'Confirmar Conclusão'
            : acaoEmCurso?.novoStatus === 'FALTOU'
              ? 'Confirmar Falta'
              : 'Confirmar Cancelamento'
        }
        loading={salvandoBaixa}
        description={
          acaoEmCurso ? (
            <>
              Confirmar alteração do atendimento de{' '}
              <strong>{formatarNomeCliente(acaoEmCurso.agendamento.cliente)}</strong> (
              {formatarDataCurta(acaoEmCurso.agendamento.inicio)} às{' '}
              <strong className="tabular-nums-mono">
                {obterPartesBrasil(acaoEmCurso.agendamento.inicio).horaStr}
              </strong>
              ) como{' '}
              <strong>
                {acaoEmCurso.novoStatus === 'CONCLUIDO'
                  ? 'Concluído'
                  : acaoEmCurso.novoStatus === 'FALTOU'
                    ? 'Faltou'
                    : 'Cancelado'}
              </strong>
              ?
            </>
          ) : (
            ''
          )
        }
        onConfirm={executarBaixaRapida}
        onCancel={() => setAcaoEmCurso(null)}
      />
    </div>
  );
}
