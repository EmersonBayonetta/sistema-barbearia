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
          <h1 className="font-editorial text-4xl uppercase text-[#211C0D] leading-none">
            Dashboard · Agendamentos Não Finalizados
          </h1>
          <p className="mt-1.5 text-sm text-[#605C4E]">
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
            className="inline-flex items-center gap-2 rounded-lg border border-[#C8C0A2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#211C0D] transition hover:border-[#F1B014] hover:bg-[#FEF6DC]"
          >
            <CalendarDays className="h-4 w-4 text-[#B47D00]" />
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
            className="inline-flex items-center gap-2 rounded-lg bg-[#211C0D] px-4 py-2.5 text-sm font-semibold text-[#F8F5E3] transition hover:bg-[#332C15] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#F1B014]" />
            Novo Agendamento
          </button>
        </div>
      </div>

      {erro ? <ApiErrorBanner message={erro} onRetry={carregarDados} retrying={carregando} /> : null}

      {/* Barra de Seleção de Data */}
      <section className="atelier-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4CCB0] bg-[#FAF8EC] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] p-0.5">
            <button
              type="button"
              onClick={() => setDataSelecionada((prev) => somarDiasStr(prev, -1))}
              className="rounded-md p-1.5 text-[#211C0D] hover:bg-white"
              aria-label="Dia anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDataSelecionada(hojeStr)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                dataSelecionada === hojeStr
                  ? 'bg-[#211C0D] text-[#F1B014]'
                  : 'text-[#605C4E] hover:bg-white'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setDataSelecionada(amanhaStr)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                dataSelecionada === amanhaStr
                  ? 'bg-[#211C0D] text-[#F1B014]'
                  : 'text-[#605C4E] hover:bg-white'
              }`}
            >
              Amanhã
            </button>
            <button
              type="button"
              onClick={() => setDataSelecionada((prev) => somarDiasStr(prev, 1))}
              className="rounded-md p-1.5 text-[#211C0D] hover:bg-white"
              aria-label="Próximo dia"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <input
            type="date"
            value={dataSelecionada}
            onChange={(e) => e.target.value && setDataSelecionada(e.target.value)}
            className="tabular-nums-mono rounded-lg border border-[#C8C0A2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#211C0D] outline-none focus:border-[#F1B014]"
          />

          <span className="hidden md:inline capitalize text-sm font-medium text-[#605C4E]">
            {formatarDataExtenso(dataSelecionada)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void carregarDados()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8C0A2] bg-white px-3 py-1.5 text-xs font-semibold text-[#211C0D] hover:bg-[#F8F5E3]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`} />
          Atualizar dashboard
        </button>
      </section>

      {/* Indicadores Operacionais & Financeiros da Data (sem card de capacidade de equipe) */}
      {dashboard ? (
        <section className="grid gap-3 md:grid-cols-3">
          <div className="atelier-card rounded-xl border border-[#D4CCB0] border-t-[3px] border-t-[#F1B014] bg-white px-4 py-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#605C4E]">
              Pendentes na data
            </p>
            <p className="font-editorial mt-1 text-3xl text-[#8A5E00] leading-none">
              {dashboard.resumo.pendentesDia}
            </p>
            <p className="tabular-nums-mono mt-1.5 text-xs text-[#605C4E]">
              Previsto: {formatarMoeda(dashboard.resumo.faturamentoPrevistoDia)}
            </p>
          </div>

          <div className="atelier-card rounded-xl border border-[#D4CCB0] border-t-[3px] border-t-[#1E5B3A] bg-white px-4 py-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#605C4E]">
              Concluídos na data
            </p>
            <p className="font-editorial mt-1 text-3xl text-[#1E5B3A] leading-none">
              {dashboard.resumo.concluidosDia}
            </p>
            <p className="tabular-nums-mono mt-1.5 text-xs text-[#605C4E]">
              Realizado: {formatarMoeda(dashboard.resumo.faturamentoConcluidoDia)}
            </p>
          </div>

          <div className="atelier-card rounded-xl border border-[#D4CCB0] border-t-[3px] border-t-[#9B2C2C] bg-white px-4 py-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#605C4E]">
              Faltas / Cancelados
            </p>
            <p className="font-editorial mt-1 text-3xl text-[#211C0D] leading-none">
              {dashboard.resumo.faltasDia}{' '}
              <span className="text-lg text-[#605C4E]">/ {dashboard.resumo.canceladosDia}</span>
            </p>
            <p className="mt-1.5 text-xs text-[#605C4E]">Vagas liberadas na data</p>
          </div>
        </section>
      ) : null}

      {/* SEÇÃO PRINCIPAL DO PONTO FIXO 2: Agendamentos que ainda não foram finalizados */}
      <section className="atelier-card overflow-hidden rounded-2xl border border-[#D4CCB0] bg-[#FFFDF7]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#383018] bg-[#211C0D] px-5 py-4 text-[#F8F5E3]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#F1B014]/50 bg-[#2C240E] text-[#F1B014]">
              {naoFinalizadosAtrasados.length > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CalendarClock className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="font-editorial text-2xl uppercase tracking-wide text-[#F8F5E3] leading-none">
                Agendamentos Ainda Não Finalizados ({naoFinalizadosTodos.length})
              </h2>
              <p className="mt-1 text-xs text-[#C8C1AA]">
                {naoFinalizadosAtrasados.length > 0 ? (
                  <>
                    <strong className="text-[#F1B014]">
                      {naoFinalizadosAtrasados.length} atrasado(s) aguardando baixa
                    </strong>{' '}
                    ·{' '}
                  </>
                ) : null}
                Total em aberto:{' '}
                <strong className="tabular-nums-mono text-[#F8F5E3]">
                  {formatarMoeda(valorTotalEmAberto)}
                </strong>
              </p>
            </div>
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-[#473E22] bg-[#181409] p-0.5 text-xs">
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
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  filtroEmAberto === op.id
                    ? 'bg-[#F1B014] text-[#211C0D]'
                    : 'text-[#D6D0BA] hover:text-white'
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
                <div key={i} className="h-24 animate-pulse rounded-xl bg-[#F4F0DC]" />
              ))}
            </div>
          ) : listaNaoFinalizadosVisivel.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#B6DAC6] bg-[#F2FAF5] px-6 py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#1E5B3A]" />
              <p className="mt-2 text-sm font-bold text-[#16462B]">
                Nenhum agendamento em aberto neste filtro
              </p>
              <p className="mt-1 text-xs text-[#2B6B46]">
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
                        ? 'border-[#E5B84B] border-l-4 border-l-[#D97706] bg-[#FEF9EA]'
                        : 'border-[#DDD6BC] bg-white hover:border-[#F1B014]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setAgendamentoDetalhe(ag)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#211C0D]">
                          {formatarNomeCliente(ag.cliente)}
                        </span>
                        <span className="tabular-nums-mono text-xs text-[#605C4E]">
                          {formatarTelefone(ag.cliente.telefone)}
                        </span>
                        <StatusBadge status={ag.status} atrasado={ag.atrasado} />
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#605C4E]">
                        <span
                          className={`tabular-nums-mono inline-flex items-center gap-1 font-semibold ${
                            ag.atrasado ? 'text-[#9A4208]' : 'text-[#211C0D]'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 text-[#B47D00]" />
                          {formatarDataCurta(ag.inicio)} · {pIni.horaStr}–{pFim.horaStr}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Scissors className="h-3 w-3 text-[#B47D00]" />
                          {ag.profissional.nome}
                        </span>
                        <span className="truncate font-medium text-[#3E3929]">
                          {ag.servicos.map((s) => s.servico.nome).join(' + ')}
                        </span>
                        <span className="tabular-nums-mono font-bold text-[#1E5B3A]">
                          {formatarMoeda(ag.valorTotal)}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAcaoEmCurso({ agendamento: ag, novoStatus: 'CONCLUIDO' })}
                        className="inline-flex items-center gap-1 rounded-md bg-[#1E5B3A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#16462B]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Concluir
                      </button>
                      <button
                        type="button"
                        onClick={() => setAcaoEmCurso({ agendamento: ag, novoStatus: 'FALTOU' })}
                        className="inline-flex items-center gap-1 rounded-md border border-[#EAB8B0] bg-[#FDF0EE] px-2.5 py-1.5 text-xs font-semibold text-[#9B2C2C] hover:bg-[#FAE2E2]"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Faltou
                      </button>
                      <button
                        type="button"
                        onClick={() => setAcaoEmCurso({ agendamento: ag, novoStatus: 'CANCELADO' })}
                        className="inline-flex items-center gap-1 rounded-md border border-[#C8C0A2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3E3929] hover:bg-[#F4F0DC]"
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
