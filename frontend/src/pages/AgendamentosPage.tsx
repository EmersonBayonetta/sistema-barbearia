import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListFilter,
  Plus,
  RefreshCw,
  Search,
  UserX,
  XCircle,
} from 'lucide-react';
import { AgendamentoDetalhesDrawer } from '../components/agenda/AgendamentoDetalhesDrawer';
import { AgendamentoFormDrawer } from '../components/agenda/AgendamentoFormDrawer';
import { CalendarioAgendamentosGrid } from '../components/agenda/CalendarioAgendamentosGrid';
import { ImprevistoModal } from '../components/agenda/ImprevistoModal';
import { VisaoGeralDisponibilidade } from '../components/agenda/VisaoGeralDisponibilidade';
import { ApiErrorBanner } from '../components/ui/ApiErrorBanner';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useEmpresaAtiva } from '../context/EmpresaContext';
import { useToast } from '../context/ToastContext';
import { agendamentosApi, ApiError, profissionaisApi } from '../lib/api';
import {
  formatarDataCurta,
  formatarDataExtenso,
  formatarMoeda,
  formatarNomeCliente,
  formatarTelefone,
  gerarGradeCalendarioMes,
  obterDiasDaSemana,
  obterHojeBrasilStr,
  obterMesStr,
  obterPartesBrasil,
  somarDiasStr,
} from '../lib/formatters';
import type {
  Agendamento,
  DashboardResponse,
  DisponibilidadeResponse,
  Profissional,
  StatusAgendamento,
} from '../types/api';

type ModoVisualizacaoAgenda = 'calendario' | 'semana' | 'lista' | 'pendencias';

const MODOS_VISAO: Array<{
  id: ModoVisualizacaoAgenda;
  rotulo: string;
  icone: typeof Calendar;
}> = [
  { id: 'calendario', rotulo: 'Calendário', icone: Calendar },
  { id: 'semana', rotulo: 'Semana', icone: CalendarRange },
  { id: 'lista', rotulo: 'Histórico', icone: ListFilter },
  { id: 'pendencias', rotulo: 'Pendências', icone: AlertTriangle },
];

export function AgendamentosPage() {
  const { empresa } = useEmpresaAtiva();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const visaoInicial = searchParams.get('visao') as ModoVisualizacaoAgenda | null;
  const dataQuery = searchParams.get('data');

  const [modoAgenda, setModoAgenda] = useState<ModoVisualizacaoAgenda>(() =>
    visaoInicial && ['calendario', 'semana', 'lista', 'pendencias'].includes(visaoInicial)
      ? visaoInicial
      : 'calendario',
  );
  const [dataSelecionada, setDataSelecionada] = useState<string>(() =>
    dataQuery && /^\d{4}-\d{2}-\d{2}$/.test(dataQuery) ? dataQuery : obterHojeBrasilStr(),
  );
  const [mesCalendario, setMesCalendario] = useState<string>(() =>
    obterMesStr(
      dataQuery && /^\d{4}-\d{2}-\d{2}$/.test(dataQuery) ? dataQuery : obterHojeBrasilStr(),
    ),
  );

  // Filtros compartilhados (Calendário / Semana)
  const [somenteNaoFinalizados, setSomenteNaoFinalizados] = useState<boolean>(false);
  const [profissionalCalendarioId, setProfissionalCalendarioId] = useState<string>('todos');

  // Filtros exclusivos da aba Histórico (Lista)
  const [buscaLista, setBuscaLista] = useState('');
  const [statusFiltroLista, setStatusFiltroLista] = useState<StatusAgendamento | ''>('');
  const [profissionalListaId, setProfissionalListaId] = useState('');
  const [dataInicioLista, setDataInicioLista] = useState('');
  const [dataFimLista, setDataFimLista] = useState('');

  // Estados de dados
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [disponibilidadeDia, setDisponibilidadeDia] = useState<DisponibilidadeResponse | null>(
    null,
  );
  const [profissionaisTodos, setProfissionaisTodos] = useState<Profissional[]>([]);
  const [agendamentosPeriodo, setAgendamentosPeriodo] = useState<Agendamento[]>([]);
  const [agendamentosLista, setAgendamentosLista] = useState<Agendamento[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Drawers e modais
  const [formAberto, setFormAberto] = useState(false);
  const [slotInicial, setSlotInicial] = useState<{
    profissionalId: number;
    inicioIso: string;
  } | null>(null);
  const [dataFormulario, setDataFormulario] = useState<string | undefined>(undefined);
  const [agendamentoEdicao, setAgendamentoEdicao] = useState<Agendamento | null>(null);
  const [agendamentoDetalhe, setAgendamentoDetalhe] = useState<Agendamento | null>(null);

  const [imprevistoAberto, setImprevistoAberto] = useState(false);
  const [profissionalImprevistoId, setProfissionalImprevistoId] = useState<number | undefined>(
    undefined,
  );

  const [pendenciaEmAcao, setPendenciaEmAcao] = useState<{
    agendamento: Agendamento;
    novoStatus: 'CONCLUIDO' | 'FALTOU' | 'CANCELADO';
  } | null>(null);
  const [salvandoPendencia, setSalvandoPendencia] = useState(false);

  const diasSemana = useMemo(() => obterDiasDaSemana(dataSelecionada), [dataSelecionada]);
  const gradeMes = useMemo(() => gerarGradeCalendarioMes(mesCalendario), [mesCalendario]);
  const hojeStr = obterHojeBrasilStr();

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [respDash, respDisp, profs] = await Promise.all([
        agendamentosApi.dashboard(empresa.id, dataSelecionada),
        agendamentosApi.disponibilidade(empresa.id, {
          data: dataSelecionada,
          duracaoMinutos: 60,
        }),
        profissionaisApi.listar(empresa.id, false),
      ]);
      setDashboard(respDash);
      setDisponibilidadeDia(respDisp);
      setProfissionaisTodos(profs);

      if (modoAgenda === 'calendario') {
        const listaMes = await agendamentosApi.listar(empresa.id, {
          dataInicio: gradeMes.inicioGradeStr,
          dataFim: gradeMes.fimGradeStr,
        });
        setAgendamentosPeriodo(listaMes);
      } else if (modoAgenda === 'semana') {
        const listaSemana = await agendamentosApi.listar(empresa.id, {
          dataInicio: diasSemana[0],
          dataFim: diasSemana[diasSemana.length - 1],
        });
        setAgendamentosPeriodo(listaSemana);
      } else if (modoAgenda === 'lista') {
        const listaFiltrada = await agendamentosApi.listar(empresa.id, {
          busca: buscaLista || undefined,
          status: statusFiltroLista || undefined,
          profissionalId: profissionalListaId ? Number(profissionalListaId) : undefined,
          dataInicio: dataInicioLista || undefined,
          dataFim: dataFimLista || undefined,
        });
        setAgendamentosLista([...listaFiltrada].reverse());
      }
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Erro ao carregar a agenda e os agendamentos da unidade.',
      );
    } finally {
      setCarregando(false);
    }
  }, [
    empresa.id,
    dataSelecionada,
    modoAgenda,
    gradeMes.inicioGradeStr,
    gradeMes.fimGradeStr,
    diasSemana,
    buscaLista,
    statusFiltroLista,
    profissionalListaId,
    dataInicioLista,
    dataFimLista,
  ]);

  useEffect(() => {
    const delay = modoAgenda === 'lista' ? 180 : 0;
    const t = window.setTimeout(() => {
      void carregarDados();
    }, delay);
    return () => window.clearTimeout(t);
  }, [carregarDados, modoAgenda]);

  const filtrarColecaoVisual = useCallback(
    (lista: Agendamento[]) =>
      lista.filter((ag) => {
        if (somenteNaoFinalizados && ag.status !== 'AGENDADO') return false;
        if (
          profissionalCalendarioId !== 'todos' &&
          ag.profissionalId !== Number(profissionalCalendarioId)
        ) {
          return false;
        }
        return true;
      }),
    [somenteNaoFinalizados, profissionalCalendarioId],
  );

  const agendamentosCalendarioFiltrados = useMemo(
    () => filtrarColecaoVisual(agendamentosPeriodo),
    [agendamentosPeriodo, filtrarColecaoVisual],
  );

  const executarBaixaRapida = async () => {
    if (!pendenciaEmAcao) return;
    setSalvandoPendencia(true);
    const rotulosStatus = {
      CONCLUIDO: 'Concluído',
      FALTOU: 'Faltou',
      CANCELADO: 'Cancelado',
    };
    try {
      await agendamentosApi.atualizarStatus(empresa.id, pendenciaEmAcao.agendamento.id, {
        status: pendenciaEmAcao.novoStatus as StatusAgendamento,
      });
      notify({
        variant: 'success',
        title: 'Pendência resolvida',
        description: `${formatarNomeCliente(pendenciaEmAcao.agendamento.cliente)} atualizado para ${rotulosStatus[pendenciaEmAcao.novoStatus]}.`,
      });
      setPendenciaEmAcao(null);
      await carregarDados();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Não foi possível finalizar',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
    } finally {
      setSalvandoPendencia(false);
    }
  };

  const abrirNovoAgendamento = (dataPadraoCustom?: string) => {
    setAgendamentoEdicao(null);
    setSlotInicial(null);
    setDataFormulario(dataPadraoCustom ?? dataSelecionada);
    setFormAberto(true);
  };

  const abrirSlotParaAgendar = (profissionalId: number, inicioIso: string) => {
    setAgendamentoEdicao(null);
    setSlotInicial({ profissionalId, inicioIso });
    setDataFormulario(undefined);
    setFormAberto(true);
  };

  const abrirEdicao = (ag: Agendamento) => {
    setSlotInicial(null);
    setDataFormulario(undefined);
    setAgendamentoEdicao(ag);
    setFormAberto(true);
  };

  const irParaData = (novaData: string) => {
    setDataSelecionada(novaData);
    setMesCalendario(obterMesStr(novaData));
  };

  const handleRemoverImprevisto = async (bloqueioId: number) => {
    try {
      await profissionaisApi.removerImprevisto(empresa.id, bloqueioId);
      notify({
        variant: 'info',
        title: 'Imprevisto liberado',
        description: 'Os horários do profissional voltaram para a disponibilidade.',
      });
      await carregarDados();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Não foi possível liberar o bloqueio',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
    }
  };

  const totalPendencias = dashboard?.atrasados.length ?? 0;

  return (
    <div className="space-y-5">
      {/* Cabeçalho Principal */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-editorial text-4xl uppercase text-[#211C0D] leading-none">
            Agendamentos &amp; Calendário
          </h1>
          <p className="mt-1.5 text-sm text-[#605C4E]">
            Acompanhe o calendário da unidade e confira abaixo a visão geral de horários livres
            por profissional e turno.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/empresa/${empresa.id}/dashboard?data=${dataSelecionada}`)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#C8C0A2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#211C0D] transition hover:border-[#F1B014] hover:bg-[#FEF6DC]"
          >
            <BarChart3 className="h-4 w-4 text-[#B47D00]" />
            Gráfico no Dashboard
          </button>

          <button
            type="button"
            disabled={!empresa.ativa}
            onClick={() => abrirNovoAgendamento()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#211C0D] px-4 py-2.5 text-sm font-semibold text-[#F8F5E3] transition hover:bg-[#332C15] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#F1B014]" />
            Novo Agendamento
          </button>
        </div>
      </div>

      {erro ? <ApiErrorBanner message={erro} onRetry={carregarDados} retrying={carregando} /> : null}

      {/* Barra Unificada de Visualização (Calendário | Semana | Histórico | Pendências) */}
      <section className="atelier-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4CCB0] bg-[#FAF8EC] px-4 py-3">
        <div className="inline-flex flex-wrap rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] p-0.5 text-xs">
          {MODOS_VISAO.map((modo) => {
            const Icone = modo.icone;
            const ativo = modoAgenda === modo.id;
            return (
              <button
                key={modo.id}
                type="button"
                onClick={() => setModoAgenda(modo.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                  ativo
                    ? 'bg-[#211C0D] text-[#F1B014] shadow-2xs'
                    : 'text-[#605C4E] hover:text-[#211C0D]'
                }`}
              >
                <Icone className="h-3.5 w-3.5" />
                {modo.rotulo}
                {modo.id === 'pendencias' && totalPendencias > 0 ? (
                  <span
                    className={`tabular-nums-mono rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                      ativo
                        ? 'bg-[#F1B014] text-[#211C0D]'
                        : 'bg-[#D97706] text-white'
                    }`}
                  >
                    {totalPendencias}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {modoAgenda === 'semana' ? (
            <>
              <div className="inline-flex items-center rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] p-0.5">
                <button
                  type="button"
                  onClick={() => irParaData(somarDiasStr(dataSelecionada, -7))}
                  className="rounded-md p-1.5 text-[#211C0D] hover:bg-white"
                  aria-label="Semana anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => irParaData(hojeStr)}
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
                  onClick={() => irParaData(somarDiasStr(dataSelecionada, 7))}
                  className="rounded-md p-1.5 text-[#211C0D] hover:bg-white"
                  aria-label="Próxima semana"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <input
                type="date"
                value={dataSelecionada}
                onChange={(e) => e.target.value && irParaData(e.target.value)}
                className="tabular-nums-mono rounded-lg border border-[#C8C0A2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#211C0D] outline-none focus:border-[#F1B014]"
              />
            </>
          ) : null}

          {modoAgenda === 'calendario' || modoAgenda === 'semana' ? (
            <>
              <select
                value={profissionalCalendarioId}
                onChange={(e) => setProfissionalCalendarioId(e.target.value)}
                className="rounded-lg border border-[#C8C0A2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#211C0D] outline-none focus:border-[#F1B014]"
                aria-label="Filtrar por barbeiro no calendário"
              >
                <option value="todos">Todos os barbeiros</option>
                {(dashboard?.profissionaisAtivos ?? profissionaisTodos.filter((p) => p.ativo)).map(
                  (p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.nome}
                    </option>
                  ),
                )}
              </select>

              <div className="inline-flex rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSomenteNaoFinalizados(false)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    !somenteNaoFinalizados
                      ? 'bg-white text-[#211C0D] shadow-2xs'
                      : 'text-[#605C4E] hover:text-[#211C0D]'
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setSomenteNaoFinalizados(true)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    somenteNaoFinalizados
                      ? 'bg-[#211C0D] text-[#F1B014] shadow-2xs'
                      : 'text-[#605C4E] hover:text-[#211C0D]'
                  }`}
                >
                  Em aberto
                </button>
              </div>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => void carregarDados()}
            className="rounded-lg border border-[#C8C0A2] bg-white p-2 text-[#605C4E] transition hover:bg-[#F8F5E3] hover:text-[#211C0D]"
            title="Atualizar agendamentos"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </section>

      {/* 1. CONTEÚDO PRINCIPAL DA ABA ESCOLHIDA (Calendário / Semana / Histórico / Pendências) */}
      {modoAgenda === 'calendario' ? (
        <CalendarioAgendamentosGrid
          empresa={empresa}
          mesStr={mesCalendario}
          dataSelecionada={dataSelecionada}
          agendamentos={agendamentosCalendarioFiltrados}
          carregando={carregando}
          onChangeMes={(novoMes) => {
            setMesCalendario(novoMes);
            if (!dataSelecionada.startsWith(novoMes)) {
              setDataSelecionada(novoMes === obterMesStr(hojeStr) ? hojeStr : `${novoMes}-01`);
            }
          }}
          onSelectDia={(dia) => {
            setDataSelecionada(dia);
            setMesCalendario(obterMesStr(dia));
          }}
          onAgendarDia={(dia) => abrirNovoAgendamento(dia)}
          onVerDisponibilidadeDia={(dia) => {
            navigate(`/empresa/${empresa.id}/dashboard?data=${dia}`);
          }}
          onSelectAgendamento={(ag) => setAgendamentoDetalhe(ag)}
        />
      ) : null}

      {modoAgenda === 'semana' && dashboard ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD6BC] bg-white px-4 py-2.5">
            <span className="flex items-center gap-2 text-xs font-semibold text-[#605C4E]">
              <CalendarRange className="h-4 w-4 text-[#B47D00]" />
              Visão Semanal (Seg a Sáb) — clique em um dia para atualizar a Visão Geral abaixo
            </span>
            <span className="tabular-nums-mono text-xs text-[#605C4E]">
              {diasSemana[0].split('-').reverse().join('/')} a{' '}
              {diasSemana[diasSemana.length - 1].split('-').reverse().join('/')}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
            {diasSemana.map((diaStr) => {
              const itens = agendamentosCalendarioFiltrados.filter(
                (ag) => obterPartesBrasil(ag.inicio).dataStr === diaStr,
              );
              const ehHoje = diaStr === hojeStr;

              return (
                <div
                  key={diaStr}
                  className={`flex flex-col rounded-xl border bg-white ${
                    ehHoje ? 'border-[#F1B014] ring-1 ring-[#F1B014]/30' : 'border-[#DDD6BC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => irParaData(diaStr)}
                    className="flex items-center justify-between rounded-t-xl border-b border-[#ECE6CE] bg-[#F8F5E3] px-3.5 py-2.5 text-left hover:bg-[#FEF6DC]"
                  >
                    <div>
                      <p className="text-xs font-bold capitalize text-[#211C0D]">
                        {formatarDataExtenso(diaStr).split(',')[0]}
                      </p>
                      <p className="tabular-nums-mono text-[11px] text-[#605C4E]">
                        {diaStr.split('-').reverse().join('/')}
                      </p>
                    </div>
                    <span className="tabular-nums-mono rounded-full border border-[#DDD6BC] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#3E3929]">
                      {itens.length}
                    </span>
                  </button>

                  <div className="min-h-[240px] flex-1 space-y-2 p-2.5">
                    {itens.length === 0 ? (
                      <p className="py-8 text-center text-xs text-[#605C4E]">
                        Sem horários {somenteNaoFinalizados ? 'em aberto' : ''}
                      </p>
                    ) : (
                      itens.map((ag) => (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => setAgendamentoDetalhe(ag)}
                          className="w-full rounded-lg border border-[#DDD6BC] bg-[#FCFBF8] p-2 text-left transition hover:border-[#F1B014] hover:bg-[#FEF6DC]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="tabular-nums-mono inline-flex items-center gap-1 text-[11px] font-bold text-[#8A5E00]">
                              <Clock className="h-3 w-3" />
                              {obterPartesBrasil(ag.inicio).horaStr}
                            </span>
                            <StatusBadge status={ag.status} atrasado={ag.atrasado} />
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold text-[#211C0D]">
                            {formatarNomeCliente(ag.cliente)}
                          </p>
                          <p className="truncate text-[11px] text-[#605C4E]">
                            {ag.profissional.nome}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {modoAgenda === 'lista' ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-xl border border-[#DDD6BC] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#605C4E]" />
              <input
                type="text"
                value={buscaLista}
                onChange={(e) => setBuscaLista(e.target.value)}
                placeholder="Buscar cliente, sobrenome, telefone ou barbeiro..."
                className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>

            <select
              value={statusFiltroLista}
              onChange={(e) => setStatusFiltroLista(e.target.value as StatusAgendamento | '')}
              className="rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
            >
              <option value="">Todos os status</option>
              <option value="AGENDADO">Agendado (Pendentes)</option>
              <option value="CONCLUIDO">Concluído</option>
              <option value="FALTOU">Faltou</option>
              <option value="CANCELADO">Cancelado</option>
            </select>

            <select
              value={profissionalListaId}
              onChange={(e) => setProfissionalListaId(e.target.value)}
              className="rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
            >
              <option value="">Todos os barbeiros</option>
              {profissionaisTodos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                  {!p.ativo ? ' (Inativo)' : ''}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dataInicioLista}
                onChange={(e) => setDataInicioLista(e.target.value)}
                title="Data inicial"
                className="tabular-nums-mono w-1/2 rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-2 py-2 text-xs outline-none focus:border-[#B47D00]"
              />
              <input
                type="date"
                value={dataFimLista}
                onChange={(e) => setDataFimLista(e.target.value)}
                title="Data final"
                className="tabular-nums-mono w-1/2 rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-2 py-2 text-xs outline-none focus:border-[#B47D00]"
              />
            </div>
          </div>

          <div className="atelier-card overflow-hidden rounded-2xl border border-[#D8CFC0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#DDD6BC] bg-[#F8F5E3] text-[11px] font-bold uppercase tracking-wider text-[#605C4E]">
                  <tr>
                    <th className="px-4 py-3">Data / Horário</th>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">Barbeiro</th>
                    <th className="px-4 py-3">Serviço</th>
                    <th className="px-4 py-3 text-right">Valor</th>
                    <th className="px-4 py-3">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE6CE]">
                  {carregando ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#605C4E]">
                        Carregando agendamentos...
                      </td>
                    </tr>
                  ) : agendamentosLista.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center">
                        <CalendarClock className="mx-auto h-8 w-8 text-[#B8AA99]" />
                        <p className="mt-2 text-sm font-medium text-[#3E3929]">
                          Nenhum agendamento encontrado com os filtros atuais.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    agendamentosLista.map((ag) => {
                      const pIni = obterPartesBrasil(ag.inicio);
                      const pFim = obterPartesBrasil(ag.fim);
                      return (
                        <tr
                          key={ag.id}
                          onClick={() => setAgendamentoDetalhe(ag)}
                          className="cursor-pointer transition hover:bg-[#FEF6DC]/70"
                        >
                          <td className="whitespace-nowrap px-4 py-3">
                            <p className="tabular-nums-mono font-semibold text-[#211C0D]">
                              {formatarDataCurta(ag.inicio)}
                            </p>
                            <p className="tabular-nums-mono text-xs text-[#605C4E]">
                              {pIni.horaStr}–{pFim.horaStr} ({ag.duracaoTotalMinutos} min)
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#211C0D]">
                              {formatarNomeCliente(ag.cliente)}
                            </p>
                            <p className="tabular-nums-mono text-xs text-[#605C4E]">
                              {formatarTelefone(ag.cliente.telefone)}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[#3B342E]">
                            {ag.profissional.nome}
                            {!ag.profissional.ativo ? (
                              <span className="ml-1.5 text-[11px] text-[#605C4E]">(Inativo)</span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#3E3929]">
                            {ag.servicos.map((s) => s.servico.nome).join(' + ')}
                          </td>
                          <td className="tabular-nums-mono px-4 py-3 text-right font-semibold text-[#211C0D]">
                            {formatarMoeda(ag.valorTotal)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <StatusBadge status={ag.status} atrasado={ag.atrasado} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* ABA SEPARADA DE PENDÊNCIAS URGENTES */}
      {modoAgenda === 'pendencias' ? (
        dashboard && dashboard.atrasados.length > 0 ? (
          <section className="atelier-card rounded-2xl border border-[#E5B84B] border-l-4 border-l-[#F1B014] bg-gradient-to-r from-[#FEF6DC] to-[#FDF0C4] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E0AD37] bg-[#211C0D] text-[#F1B014]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#211C0D]">
                    Pendências urgentes aguardando finalização ({dashboard.atrasados.length})
                  </h2>
                  <p className="text-xs text-[#605C4E]">
                    Atendimentos com horário já encerrado ainda em aberto ·{' '}
                    <strong className="tabular-nums-mono text-[#211C0D]">
                      {formatarMoeda(
                        dashboard.atrasados.reduce((acc, item) => acc + item.valorTotal, 0),
                      )}
                    </strong>{' '}
                    pendente de baixa.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {dashboard.atrasados.map((ag) => {
                const pIni = obterPartesBrasil(ag.inicio);
                const pFim = obterPartesBrasil(ag.fim);
                return (
                  <div
                    key={ag.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EED0A2] bg-white px-4 py-3 shadow-2xs"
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
                      </div>
                      <p className="mt-1 text-xs text-[#605C4E]">
                        <span className="tabular-nums-mono font-semibold text-[#9A4208]">
                          {formatarDataCurta(ag.inicio)} · {pIni.horaStr}–{pFim.horaStr}
                        </span>{' '}
                        · {ag.profissional.nome} ·{' '}
                        <span className="tabular-nums-mono font-semibold text-[#211C0D]">
                          {formatarMoeda(ag.valorTotal)}
                        </span>
                      </p>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPendenciaEmAcao({ agendamento: ag, novoStatus: 'CONCLUIDO' })
                        }
                        className="inline-flex items-center gap-1 rounded-md bg-[#1E5B3A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#16462B]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Concluir
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendenciaEmAcao({ agendamento: ag, novoStatus: 'FALTOU' })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#EAB8B0] bg-[#FDF0EE] px-2.5 py-1.5 text-xs font-semibold text-[#9B2C2C] hover:bg-[#FAE2E2]"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Faltou
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendenciaEmAcao({ agendamento: ag, novoStatus: 'CANCELADO' })
                        }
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
          </section>
        ) : (
          <div className="atelier-card rounded-2xl border border-dashed border-[#B6DAC6] bg-[#F2FAF5] px-6 py-12 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-[#1E5B3A]" />
            <h2 className="mt-3 text-base font-bold text-[#16462B]">
              Nenhuma pendência em atraso no momento
            </h2>
            <p className="mt-1 text-xs text-[#2B6B46]">
              Todos os agendamentos com horário encerrado já foram finalizados nesta unidade.
            </p>
          </div>
        )
      ) : null}

      {/* 2. VISÃO GERAL AGORA ABAIXO DO CALENDÁRIO (troca solicitada) */}
      {modoAgenda !== 'pendencias' ? (
        <VisaoGeralDisponibilidade
          empresa={empresa}
          dataStr={dataSelecionada}
          disponibilidade={disponibilidadeDia}
          agendamentosDia={dashboard?.agendamentosDia ?? []}
          carregando={carregando}
          onChangeData={irParaData}
          onAgendarSlot={abrirSlotParaAgendar}
          onSelectAgendamento={(ag) => setAgendamentoDetalhe(ag)}
          onAbrirImprevisto={(profId) => {
            setProfissionalImprevistoId(profId);
            setImprevistoAberto(true);
          }}
          onRemoverImprevisto={(bloqueioId) => void handleRemoverImprevisto(bloqueioId)}
        />
      ) : null}

      <AgendamentoFormDrawer
        open={formAberto}
        onClose={() => setFormAberto(false)}
        empresa={empresa}
        agendamentoEdicao={agendamentoEdicao}
        slotInicial={slotInicial}
        dataPadrao={dataFormulario ?? dataSelecionada}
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

      <ImprevistoModal
        open={imprevistoAberto}
        onClose={() => setImprevistoAberto(false)}
        empresa={empresa}
        profissionais={dashboard?.profissionaisAtivos ?? profissionaisTodos}
        profissionalInicialId={profissionalImprevistoId}
        dataPadrao={dataSelecionada}
        onUpdated={() => {
          void carregarDados();
        }}
      />

      <ConfirmModal
        open={Boolean(pendenciaEmAcao)}
        title={
          pendenciaEmAcao?.novoStatus === 'CONCLUIDO'
            ? 'Confirmar conclusão de pendência'
            : pendenciaEmAcao?.novoStatus === 'FALTOU'
              ? 'Registrar falta em agendamento pendente'
              : 'Cancelar agendamento pendente'
        }
        tone={pendenciaEmAcao?.novoStatus === 'CONCLUIDO' ? 'primary' : 'danger'}
        confirmLabel={
          pendenciaEmAcao?.novoStatus === 'CONCLUIDO'
            ? 'Confirmar Conclusão'
            : pendenciaEmAcao?.novoStatus === 'FALTOU'
              ? 'Confirmar Falta'
              : 'Confirmar Cancelamento'
        }
        loading={salvandoPendencia}
        description={
          pendenciaEmAcao ? (
            <>
              Confirmar alteração de{' '}
              <strong>{formatarNomeCliente(pendenciaEmAcao.agendamento.cliente)}</strong> (
              {formatarDataCurta(pendenciaEmAcao.agendamento.inicio)} às{' '}
              <strong className="tabular-nums-mono">
                {obterPartesBrasil(pendenciaEmAcao.agendamento.inicio).horaStr}
              </strong>
              ) como{' '}
              <strong>
                {pendenciaEmAcao.novoStatus === 'CONCLUIDO'
                  ? 'Concluído'
                  : pendenciaEmAcao.novoStatus === 'FALTOU'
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
        onCancel={() => setPendenciaEmAcao(null)}
      />
    </div>
  );
}
