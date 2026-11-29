import { useMemo } from 'react';
import {
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import {
  formatarDataExtenso,
  formatarMesAnoExtenso,
  formatarMoeda,
  formatarNomeCliente,
  gerarGradeCalendarioMes,
  obterHojeBrasilStr,
  obterMesStr,
  obterPartesBrasil,
  somarMesesStr,
} from '../../lib/formatters';
import type { Agendamento, Empresa } from '../../types/api';
import { StatusBadge } from '../ui/StatusBadge';

interface CalendarioAgendamentosGridProps {
  empresa: Empresa;
  mesStr: string;
  dataSelecionada: string;
  agendamentos: Agendamento[];
  carregando: boolean;
  onChangeMes: (novoMesStr: string) => void;
  onSelectDia: (dataStr: string) => void;
  onAgendarDia: (dataStr: string) => void;
  onVerDisponibilidadeDia: (dataStr: string) => void;
  onSelectAgendamento: (agendamento: Agendamento) => void;
}

const CABECALHOS_SEMANA = [
  { diaSemana: 0, rotulo: 'Dom' },
  { diaSemana: 1, rotulo: 'Seg' },
  { diaSemana: 2, rotulo: 'Ter' },
  { diaSemana: 3, rotulo: 'Qua' },
  { diaSemana: 4, rotulo: 'Qui' },
  { diaSemana: 5, rotulo: 'Sex' },
  { diaSemana: 6, rotulo: 'Sáb' },
];

export function CalendarioAgendamentosGrid({
  empresa,
  mesStr,
  dataSelecionada,
  agendamentos,
  carregando,
  onChangeMes,
  onSelectDia,
  onAgendarDia,
  onVerDisponibilidadeDia,
  onSelectAgendamento,
}: CalendarioAgendamentosGridProps) {
  const hojeStr = obterHojeBrasilStr();
  const mesAtualStr = obterMesStr(hojeStr);

  const diasAbertosSet = useMemo(
    () => new Set(empresa.diasFuncionamento.split(',').map(Number)),
    [empresa.diasFuncionamento],
  );

  const { dias } = useMemo(() => gerarGradeCalendarioMes(mesStr), [mesStr]);

  const agendamentosPorDia = useMemo(() => {
    const mapa = new Map<string, Agendamento[]>();
    for (const ag of agendamentos) {
      const dataAg = obterPartesBrasil(ag.inicio).dataStr;
      const lista = mapa.get(dataAg);
      if (lista) {
        lista.push(ag);
      } else {
        mapa.set(dataAg, [ag]);
      }
    }
    return mapa;
  }, [agendamentos]);

  const agendamentosDiaSelecionado = useMemo(
    () => agendamentosPorDia.get(dataSelecionada) ?? [],
    [agendamentosPorDia, dataSelecionada],
  );

  const diaSelecionadoSemana = useMemo(() => {
    const [ano, mes, dia] = dataSelecionada.split('-').map(Number);
    return new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0)).getUTCDay();
  }, [dataSelecionada]);

  const diaSelecionadoAberto = diasAbertosSet.has(diaSelecionadoSemana);
  const podeAgendarNoDiaSelecionado =
    empresa.ativa && diaSelecionadoAberto && dataSelecionada >= hojeStr;

  const resumoDiaSelecionado = useMemo(() => {
    let pendentes = 0;
    let concluidos = 0;
    let valorAtivo = 0;
    for (const ag of agendamentosDiaSelecionado) {
      if (ag.status === 'AGENDADO') {
        pendentes += 1;
        valorAtivo += ag.valorTotal;
      } else if (ag.status === 'CONCLUIDO') {
        concluidos += 1;
        valorAtivo += ag.valorTotal;
      }
    }
    return { pendentes, concluidos, valorAtivo };
  }, [agendamentosDiaSelecionado]);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_350px] xl:items-start">
      {/* Calendário Mensal */}
      <section className="atelier-card overflow-hidden rounded-2xl border border-[#D4CCB0] bg-[#FFFDF7]">
        {/* Barra do Mês + Legenda */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD6BC] bg-[#F4F0DC] px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] p-0.5">
              <button
                type="button"
                onClick={() => onChangeMes(somarMesesStr(mesStr, -1))}
                className="rounded-md p-1.5 text-[#211C0D] transition hover:bg-white"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeMes(mesAtualStr);
                  onSelectDia(hojeStr);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  mesStr === mesAtualStr && dataSelecionada === hojeStr
                    ? 'bg-[#211C0D] text-[#F1B014]'
                    : 'text-[#605C4E] hover:bg-white hover:text-[#211C0D]'
                }`}
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => onChangeMes(somarMesesStr(mesStr, 1))}
                className="rounded-md p-1.5 text-[#211C0D] transition hover:bg-white"
                aria-label="Próximo mês"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <h2 className="font-editorial text-2xl uppercase tracking-wide text-[#211C0D]">
              {formatarMesAnoExtenso(mesStr)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#605C4E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#F1B014]" />
              Agendado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#D97706]" />
              Atrasado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#1E5B3A]" />
              Concluído
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#9B2C2C]" />
              Faltou
            </span>
          </div>
        </div>

        {/* Grade de Dias da Semana + Células */}
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-7 border-b border-[#DDD6BC] bg-[#FAF7E8]">
              {CABECALHOS_SEMANA.map((item) => {
                const unidadeAbre = diasAbertosSet.has(item.diaSemana);
                return (
                  <div
                    key={item.diaSemana}
                    className={`border-r border-[#E6DFC5] px-2.5 py-2 text-center text-[11px] font-bold uppercase tracking-[0.14em] last:border-r-0 ${
                      unidadeAbre ? 'text-[#211C0D]' : 'text-[#8C8571]'
                    }`}
                  >
                    {item.rotulo}
                    {!unidadeAbre ? ' · folga' : ''}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-[#E6DFC5]">
              {dias.map((celula) => {
                const eventosDia = agendamentosPorDia.get(celula.dataStr) ?? [];
                const ehHoje = celula.dataStr === hojeStr;
                const ehSelecionado = celula.dataStr === dataSelecionada;
                const unidadeAbertaDia = diasAbertosSet.has(celula.diaSemana);
                const ehPassado = celula.dataStr < hojeStr;
                const visiveis = eventosDia.slice(0, 3);
                const ocultos = Math.max(0, eventosDia.length - visiveis.length);

                return (
                  <div
                    key={celula.dataStr}
                    onClick={() => onSelectDia(celula.dataStr)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectDia(celula.dataStr);
                      }
                    }}
                    className={`group relative flex min-h-[126px] flex-col p-2 text-left transition ${
                      !unidadeAbertaDia
                        ? 'bg-past-slot'
                        : ehSelecionado
                          ? 'bg-[#FEF6DC]/80 ring-2 ring-inset ring-[#211C0D]'
                          : ehHoje
                            ? 'bg-[#FFF9E6]'
                            : 'bg-white hover:bg-[#FCF9EC]'
                    } ${!celula.pertenceAoMes ? 'opacity-55' : ''}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-1">
                      <span
                        className={`tabular-nums-mono inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-xs font-bold ${
                          ehHoje
                            ? 'bg-[#F1B014] text-[#211C0D] shadow-2xs'
                            : ehSelecionado
                              ? 'bg-[#211C0D] text-[#F8F5E3]'
                              : 'text-[#211C0D]'
                        }`}
                      >
                        {celula.diaMes}
                      </span>

                      <div className="flex items-center gap-1">
                        {!unidadeAbertaDia ? (
                          <span className="rounded bg-[#ECE6CE] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#605C4E]">
                            Fechado
                          </span>
                        ) : eventosDia.length > 0 ? (
                          <span className="tabular-nums-mono rounded-full border border-[#DDD6BC] bg-[#F8F5E3] px-1.5 py-0.5 text-[10px] font-bold text-[#211C0D]">
                            {eventosDia.length}
                          </span>
                        ) : null}

                        {empresa.ativa && unidadeAbertaDia && !ehPassado ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectDia(celula.dataStr);
                              onAgendarDia(celula.dataStr);
                            }}
                            className="hidden h-5 w-5 items-center justify-center rounded bg-[#211C0D] text-[#F1B014] transition group-hover:inline-flex hover:bg-[#3A3217]"
                            title={`Novo agendamento em ${celula.dataStr.split('-').reverse().join('/')}`}
                            aria-label={`Agendar em ${celula.dataStr}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex-1 space-y-1">
                      {carregando && eventosDia.length === 0 ? (
                        <div className="h-4 animate-pulse rounded bg-[#F2ECDA]" />
                      ) : (
                        visiveis.map((ag) => {
                          const hora = obterPartesBrasil(ag.inicio).horaStr;
                          const nomeExibicao = formatarNomeCliente(ag.cliente);
                          const corEvento =
                            ag.status === 'CONCLUIDO'
                              ? 'border-l-[#1E5B3A] bg-[#EFF7F1] text-[#1E5B3A] hover:bg-[#E2F1E6]'
                              : ag.status === 'FALTOU'
                                ? 'border-l-[#9B2C2C] bg-[#FDF0EE] text-[#8E2424] hover:bg-[#FADFD9]'
                                : ag.status === 'CANCELADO'
                                  ? 'border-l-[#605C4E] bg-[#F2EDE0] text-[#605C4E] opacity-75 line-through'
                                  : ag.atrasado
                                    ? 'border-l-[#D97706] bg-[#FEF2C7] text-[#784300] hover:bg-[#FDE69F]'
                                    : 'border-l-[#F1B014] bg-[#FAF6E4] text-[#211C0D] hover:bg-[#F6ECC4]';

                          return (
                            <button
                              key={ag.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectAgendamento(ag);
                              }}
                              className={`flex w-full items-center gap-1 rounded border border-[#E5DEC3] border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight transition ${corEvento}`}
                              title={`${hora} · ${nomeExibicao} (${ag.profissional.nome})`}
                            >
                              <span className="tabular-nums-mono shrink-0 font-bold">{hora}</span>
                              <span className="truncate font-medium">{ag.cliente.nome}</span>
                            </button>
                          );
                        })
                      )}

                      {ocultos > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDia(celula.dataStr);
                          }}
                          className="w-full rounded px-1 py-0.5 text-left text-[10px] font-bold text-[#8A5E00] hover:bg-[#FEF6DC]"
                        >
                          +{ocultos} mais no dia
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Painel Lateral Sincronizado do Dia Selecionado */}
      <aside className="atelier-card flex flex-col overflow-hidden rounded-2xl border border-[#D4CCB0] bg-[#FFFDF7]">
        <div className="border-b border-[#DDD6BC] bg-[#211C0D] p-4 text-[#F8F5E3]">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded bg-[#F1B014] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#211C0D]">
              {dataSelecionada === hojeStr ? 'Dia de hoje' : 'Dia selecionado'}
            </span>
            <span
              className={`text-[11px] font-semibold ${
                diaSelecionadoAberto ? 'text-[#D6D0BA]' : 'text-[#F5B0A8]'
              }`}
            >
              {diaSelecionadoAberto
                ? `${empresa.horarioAbertura}–${empresa.horarioFechamento}`
                : 'Unidade fechada'}
            </span>
          </div>

          <h3 className="font-editorial mt-2 text-2xl uppercase tracking-wide text-[#F8F5E3] leading-tight">
            {formatarDataExtenso(dataSelecionada)}
          </h3>

          <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#3B3318] bg-[#181409] p-2.5 text-xs">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#B7B099]">Agendamentos</p>
              <p className="tabular-nums-mono mt-0.5 font-bold text-[#F8F5E3]">
                {agendamentosDiaSelecionado.length} no dia{' '}
                <span className="text-[#F1B014]">({resumoDiaSelecionado.pendentes} pend.)</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#B7B099]">Valor do dia</p>
              <p className="tabular-nums-mono mt-0.5 font-bold text-[#F1B014]">
                {formatarMoeda(resumoDiaSelecionado.valorAtivo)}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <button
              type="button"
              disabled={!podeAgendarNoDiaSelecionado}
              onClick={() => onAgendarDia(dataSelecionada)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#F1B014] px-3 py-2 text-xs font-bold text-[#211C0D] transition hover:bg-[#F5BE38] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              Agendar neste dia
            </button>

            <button
              type="button"
              onClick={() => onVerDisponibilidadeDia(dataSelecionada)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#3B3318] bg-[#181409] px-3 py-1.5 text-[11px] font-medium text-[#D6D0BA] transition hover:border-[#F1B014]/50 hover:text-[#F1B014]"
            >
              <BarChart3 className="h-3.5 w-3.5 text-[#F1B014]" />
              Ver gráfico de horários disponíveis
            </button>
          </div>
        </div>

        <div className="max-h-[520px] flex-1 space-y-2.5 overflow-y-auto p-3.5">
          {!diaSelecionadoAberto ? (
            <div className="rounded-xl border border-dashed border-[#D4CCB0] bg-[#F8F5E3]/60 px-4 py-8 text-center text-xs text-[#605C4E]">
              A unidade não funciona neste dia da semana.
            </div>
          ) : agendamentosDiaSelecionado.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4CCB0] bg-[#F8F5E3]/60 px-4 py-10 text-center">
              <CalendarClock className="mx-auto h-7 w-7 text-[#9C8F70]" />
              <p className="mt-2 text-xs font-semibold text-[#211C0D]">
                Nenhum agendamento para esta data
              </p>
              <p className="mt-1 text-[11px] text-[#605C4E]">
                {podeAgendarNoDiaSelecionado
                  ? 'Clique em "Agendar neste dia" ou escolha um horário livre na Visão Geral acima.'
                  : 'Não há horários registrados neste dia.'}
              </p>
            </div>
          ) : (
            agendamentosDiaSelecionado.map((ag) => {
              const pIni = obterPartesBrasil(ag.inicio);
              const pFim = obterPartesBrasil(ag.fim);
              return (
                <button
                  key={ag.id}
                  type="button"
                  onClick={() => onSelectAgendamento(ag)}
                  className="w-full rounded-xl border border-[#DDD6BC] bg-white p-3 text-left transition hover:border-[#F1B014] hover:bg-[#FEF6DC]/55"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums-mono inline-flex items-center gap-1 text-xs font-bold text-[#8A5E00]">
                      <Clock className="h-3.5 w-3.5" />
                      {pIni.horaStr}–{pFim.horaStr}
                    </span>
                    <StatusBadge status={ag.status} atrasado={ag.atrasado} />
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[#211C0D]">
                    {formatarNomeCliente(ag.cliente)}
                  </p>
                  <p className="text-xs text-[#605C4E]">Barbeiro: {ag.profissional.nome}</p>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#F0EAD4] pt-1.5 text-[11px]">
                    <span className="truncate text-[#605C4E]">
                      {ag.servicos.map((s) => s.servico.nome).join(' · ')}
                    </span>
                    <span className="tabular-nums-mono shrink-0 font-bold text-[#211C0D]">
                      {formatarMoeda(ag.valorTotal)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
