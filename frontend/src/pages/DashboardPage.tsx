import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { AgendamentoFormDrawer } from '../components/agenda/AgendamentoFormDrawer';
import { DisponibilidadeProfissionaisChart } from '../components/agenda/DisponibilidadeProfissionaisChart';
import { ApiErrorBanner } from '../components/ui/ApiErrorBanner';
import { useEmpresaAtiva } from '../context/EmpresaContext';
import { agendamentosApi, ApiError, servicosApi } from '../lib/api';
import {
  formatarDataExtenso,
  formatarMoeda,
  obterHojeBrasilStr,
  somarDiasStr,
} from '../lib/formatters';
import type {
  Agendamento,
  DashboardResponse,
  DisponibilidadeResponse,
  Servico,
} from '../types/api';

export function DashboardPage() {
  const { empresa } = useEmpresaAtiva();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const dataInicialParam = searchParams.get('data');
  const [dataSelecionada, setDataSelecionada] = useState<string>(() =>
    dataInicialParam && /^\d{4}-\d{2}-\d{2}$/.test(dataInicialParam)
      ? dataInicialParam
      : obterHojeBrasilStr(),
  );
  const [servicoReferenciaId, setServicoReferenciaId] = useState<number | 'padrao'>('padrao');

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
          : 'Erro ao carregar os indicadores e a disponibilidade da unidade.',
      );
    } finally {
      setCarregando(false);
    }
  }, [empresa.id, dataSelecionada, servicoReferenciaId]);

  useEffect(() => {
    void carregarDados();
  }, [carregarDados]);

  const abrirSlotParaAgendar = (profissionalId: number, inicioIso: string) => {
    setSlotInicial({ profissionalId, inicioIso });
    setFormAberto(true);
  };

  const agendamentosDia: Agendamento[] = dashboard?.agendamentosDia ?? [];

  return (
    <div className="space-y-5">
      {/* Cabeçalho Gerencial */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-editorial text-4xl uppercase text-[#211C0D] leading-none">
            Dashboard &amp; Disponibilidade
          </h1>
          <p className="mt-1.5 text-sm text-[#605C4E]">
            Acompanhe os resultados financeiros do dia e o gráfico metrificado dos horários
            disponíveis por profissional.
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
            Voltar para Agendamentos
          </button>

          <button
            type="button"
            disabled={!empresa.ativa}
            onClick={() => {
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

      {dashboard && dashboard.atrasados.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5B84B] border-l-4 border-l-[#F1B014] bg-[#FEF6DC] px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-[#211C0D]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B47D00]" />
            <span>
              Há <strong>{dashboard.atrasados.length}</strong> atendimento(s) com horário vencido
              aguardando baixa (
              <strong className="tabular-nums-mono">
                {formatarMoeda(dashboard.atrasados.reduce((acc, a) => acc + a.valorTotal, 0))}
              </strong>
              ).
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/empresa/${empresa.id}/agendamentos?visao=pendencias`)}
            className="rounded-lg bg-[#211C0D] px-3 py-1.5 text-xs font-bold text-[#F1B014] hover:bg-[#352D14]"
          >
            Resolver na aba Pendências
          </button>
        </div>
      ) : null}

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
          Atualizar métricas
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
        slotInicial={slotInicial}
        dataPadrao={dataSelecionada}
        onSaved={() => {
          void carregarDados();
        }}
      />
    </div>
  );
}
