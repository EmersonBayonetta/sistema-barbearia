import { useMemo } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sun,
  Sunset,
  Trash2,
} from 'lucide-react';
import {
  construirIsoBrasil,
  formatarDataExtenso,
  formatarMinutosParaHorario,
  formatarNomeCliente,
  obterHojeBrasilStr,
  obterPartesBrasil,
  parseHorarioParaMinutos,
  somarDiasStr,
} from '../../lib/formatters';
import type {
  Agendamento,
  DisponibilidadeResponse,
  Empresa,
  TurnoProfissional,
} from '../../types/api';

interface VisaoGeralDisponibilidadeProps {
  empresa: Empresa;
  dataStr: string;
  disponibilidade: DisponibilidadeResponse | null;
  agendamentosDia: Agendamento[];
  carregando: boolean;
  onChangeData: (novaDataStr: string) => void;
  onAgendarSlot: (profissionalId: number, inicioIso: string) => void;
  onSelectAgendamento: (agendamento: Agendamento) => void;
  onAbrirImprevisto: (profissionalId?: number) => void;
  onRemoverImprevisto: (bloqueioId: number) => void;
}

const TOLERANCIA_PASSADO_MS = 15 * 60_000;

interface SlotGrade {
  horario: string;
  inicioIso: string;
  estado: 'livre' | 'ocupado' | 'imprevisto' | 'passado';
  agendamento?: Agendamento;
  motivoImprevisto?: string;
}

export function VisaoGeralDisponibilidade({
  empresa,
  dataStr,
  disponibilidade,
  agendamentosDia,
  carregando,
  onChangeData,
  onAgendarSlot,
  onSelectAgendamento,
  onAbrirImprevisto,
  onRemoverImprevisto,
}: VisaoGeralDisponibilidadeProps) {
  const hojeStr = obterHojeBrasilStr();
  const amanhaStr = useMemo(() => somarDiasStr(hojeStr, 1), [hojeStr]);

  const blocosPorTurno = useMemo(() => {
    if (!disponibilidade || disponibilidade.fechado) return null;

    const passo = disponibilidade.intervaloMinutos || empresa.intervaloMinutos || 60;
    const duracao = disponibilidade.duracaoTotalMinutos || 60;
    const limitePassadoMs = Date.now() - TOLERANCIA_PASSADO_MS;

    const montarCard = (prof: DisponibilidadeResponse['profissionais'][number]) => {
      const turnoIniMin = parseHorarioParaMinutos(prof.turnoInicio);
      const turnoFimMin = parseHorarioParaMinutos(prof.turnoFim);
      const livresSet = new Set(prof.horariosLivres.map((h) => h.inicioIso));

      const agsProf = agendamentosDia.filter(
        (ag) =>
          ag.profissionalId === prof.profissionalId &&
          (ag.status === 'AGENDADO' || ag.status === 'CONCLUIDO'),
      );

      const slots: SlotGrade[] = [];
      for (let min = turnoIniMin; min + duracao <= turnoFimMin; min += passo) {
        const horario = formatarMinutosParaHorario(min);
        const inicioIso = construirIsoBrasil(dataStr, horario);
        const iniMs = new Date(inicioIso).getTime();
        const fimMs = iniMs + duracao * 60_000;

        if (livresSet.has(inicioIso)) {
          slots.push({ horario, inicioIso, estado: 'livre' });
          continue;
        }

        const bloqueio = prof.bloqueios.find(
          (b) => new Date(b.inicio).getTime() < fimMs && new Date(b.fim).getTime() > iniMs,
        );
        if (bloqueio) {
          slots.push({
            horario,
            inicioIso,
            estado: 'imprevisto',
            motivoImprevisto: bloqueio.motivo,
          });
          continue;
        }

        const agOcupante = agsProf.find(
          (ag) => new Date(ag.inicio).getTime() < fimMs && new Date(ag.fim).getTime() > iniMs,
        );
        if (agOcupante) {
          slots.push({
            horario,
            inicioIso,
            estado: 'ocupado',
            agendamento: agOcupante,
          });
          continue;
        }

        slots.push({
          horario,
          inicioIso,
          estado: iniMs < limitePassadoMs ? 'passado' : 'ocupado',
        });
      }

      return {
        ...prof,
        slots,
      };
    };

    const cards = disponibilidade.profissionais.map(montarCard);
    const grupos: Array<{
      turno: TurnoProfissional;
      titulo: string;
      horario: string;
      itens: ReturnType<typeof montarCard>[];
    }> = [
      {
        turno: 'PRIMEIRO_TURNO',
        titulo: '1º Turno · Manhã / Início da Tarde',
        horario: '08:00 às 14:00',
        itens: cards.filter((c) => c.turno === 'PRIMEIRO_TURNO'),
      },
      {
        turno: 'SEGUNDO_TURNO',
        titulo: '2º Turno · Tarde / Noite',
        horario: '14:00 às 20:00',
        itens: cards.filter((c) => c.turno === 'SEGUNDO_TURNO'),
      },
      {
        turno: 'INTEGRAL',
        titulo: 'Expediente Integral',
        horario: `${empresa.horarioAbertura} às ${empresa.horarioFechamento}`,
        itens: cards.filter((c) => c.turno === 'INTEGRAL'),
      },
    ];

    return grupos.filter((g) => g.itens.length > 0);
  }, [disponibilidade, agendamentosDia, empresa, dataStr]);

  return (
    <section className="atelier-card overflow-hidden rounded-2xl border border-[#D4CCB0] bg-[#FFFDF7]">
      {/* Cabeçalho Escuro com Controles de Data Rápidos */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#383018] bg-[#211C0D] px-5 py-4 text-[#F8F5E3]">
        <div>
          <span className="rounded bg-[#F1B014] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#211C0D]">
            Visão Geral · {empresa.apelidoUnidade || empresa.nome}
          </span>
          <h2 className="font-editorial mt-1.5 text-2xl uppercase tracking-wide text-[#F8F5E3] leading-none">
            Horários Disponíveis por Profissional
          </h2>
          <p className="mt-1 text-xs text-[#C8C1AA]">
            Clique diretamente em qualquer horário{' '}
            <strong className="text-[#8CE0AC]">verde</strong> para agendar sem trocar de
            profissional ·{' '}
            <span className="capitalize text-[#F1B014]">{formatarDataExtenso(dataStr)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#493F20] bg-[#181409] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeData(somarDiasStr(dataStr, -1))}
              className="rounded-md p-1.5 text-[#D6D0BA] hover:bg-[#2E2712] hover:text-white"
              aria-label="Dia anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeData(hojeStr)}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                dataStr === hojeStr
                  ? 'bg-[#F1B014] text-[#211C0D]'
                  : 'text-[#D6D0BA] hover:text-white'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => onChangeData(amanhaStr)}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                dataStr === amanhaStr
                  ? 'bg-[#F1B014] text-[#211C0D]'
                  : 'text-[#D6D0BA] hover:text-white'
              }`}
            >
              Amanhã
            </button>
            <button
              type="button"
              onClick={() => onChangeData(somarDiasStr(dataStr, 1))}
              className="rounded-md p-1.5 text-[#D6D0BA] hover:bg-[#2E2712] hover:text-white"
              aria-label="Próximo dia"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <input
            type="date"
            value={dataStr}
            onChange={(e) => e.target.value && onChangeData(e.target.value)}
            className="tabular-nums-mono rounded-lg border border-[#493F20] bg-[#181409] px-2.5 py-1.5 text-xs font-semibold text-[#F8F5E3] outline-none focus:border-[#F1B014]"
          />

          <button
            type="button"
            disabled={!empresa.ativa}
            onClick={() => onAbrirImprevisto()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6C775]/50 bg-[#2C240E] px-3 py-1.5 text-xs font-semibold text-[#F5C85B] transition hover:bg-[#3A3013] disabled:opacity-50"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-[#F1B014]" />
            Imprevisto / Saída
          </button>
        </div>
      </div>

      {/* Corpo da Visão Geral */}
      {carregando && !disponibilidade ? (
        <div className="p-5">
          <div className="h-44 animate-pulse rounded-xl bg-[#F4F0DC]" />
        </div>
      ) : disponibilidade?.fechado ? (
        <div className="m-5 rounded-xl border border-dashed border-[#D4CCB0] bg-[#FEF6DC]/75 p-6 text-center">
          <Clock className="mx-auto h-7 w-7 text-[#B47D00]" />
          <p className="mt-2 text-sm font-bold text-[#211C0D]">
            {disponibilidade.mensagem || 'Unidade fechada nesta data.'}
          </p>
          <p className="mt-0.5 text-xs text-[#605C4E]">
            Escolha outra data acima ou selecione uma filial aberta neste dia.
          </p>
        </div>
      ) : !blocosPorTurno || blocosPorTurno.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#605C4E]">
          Nenhum profissional ativo nesta unidade.
        </div>
      ) : (
        <div className="space-y-5 p-4 sm:p-5">
          {/* Legenda rápida */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#605C4E]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#1E5B3A]" />
                Horário disponível (clique para agendar)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#211C0D]" />
                Ocupado (clique para ver detalhes)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#9B2C2C]" />
                Imprevisto / Ausência
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-[#CFC7AB] bg-[#E8E2CA]" />
                Já encerrado
              </span>
            </div>
            <span className="tabular-nums-mono">
              Atendimentos de {disponibilidade?.duracaoTotalMinutos ?? 60} min
            </span>
          </div>

          {blocosPorTurno.map((grupo) => (
            <div key={grupo.turno} className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#E7E1C9] pb-1.5">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#211C0D]">
                  {grupo.turno === 'PRIMEIRO_TURNO' ? (
                    <Sun className="h-3.5 w-3.5 text-[#D97706]" />
                  ) : (
                    <Sunset className="h-3.5 w-3.5 text-[#8A5E00]" />
                  )}
                  {grupo.titulo}
                </h3>
                <span className="tabular-nums-mono text-xs font-semibold text-[#605C4E]">
                  {grupo.horario} · {grupo.itens.length} barbeiro(s)
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {grupo.itens.map((prof) => {
                  const totalLivres = prof.horariosLivres.length;
                  const temBloqueio = prof.bloqueios.length > 0;

                  return (
                    <div
                      key={prof.profissionalId}
                      className={`rounded-xl border p-3.5 transition ${
                        temBloqueio
                          ? 'border-[#EAB8B0] bg-[#FFF9F8]'
                          : 'border-[#DDD6BC] bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-bold text-[#211C0D]">{prof.nome}</p>
                            <span
                              className={`tabular-nums-mono rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                totalLivres > 0
                                  ? 'bg-[#EFF7F1] text-[#1E5B3A]'
                                  : 'bg-[#F4F0DC] text-[#605C4E]'
                              }`}
                            >
                              {totalLivres} livre{totalLivres === 1 ? '' : 's'}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[#605C4E]">
                            {prof.especialidade || 'Barbeiro'}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={!empresa.ativa}
                          onClick={() => onAbrirImprevisto(prof.profissionalId)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#DDD6BC] bg-[#F8F5E3] px-2 py-1 text-[10px] font-semibold text-[#605C4E] transition hover:border-[#EAB8B0] hover:bg-[#FDF0EE] hover:text-[#9B2C2C] disabled:opacity-50"
                          title={`Registrar imprevisto para ${prof.nome}`}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Imprevisto
                        </button>
                      </div>

                      {/* Aviso dos bloqueios ativos do profissional nesta data */}
                      {temBloqueio ? (
                        <div className="mt-2 space-y-1">
                          {prof.bloqueios.map((bl) => (
                            <div
                              key={bl.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-[#EAB8B0] bg-[#FDF0EE] px-2.5 py-1 text-[11px] text-[#7F2222]"
                            >
                              <span className="truncate">
                                <strong className="tabular-nums-mono">
                                  {obterPartesBrasil(bl.inicio).horaStr}–
                                  {obterPartesBrasil(bl.fim).horaStr}
                                </strong>{' '}
                                · {bl.motivo}
                              </span>
                              <button
                                type="button"
                                onClick={() => onRemoverImprevisto(bl.id)}
                                className="inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold text-[#7F2222] hover:bg-white"
                                title="Liberar este imprevisto"
                              >
                                <Trash2 className="h-3 w-3" />
                                Liberar
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {/* Fileira de Horários do Turno */}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {prof.slots.map((slot) => {
                          if (slot.estado === 'livre') {
                            return (
                              <button
                                key={slot.horario}
                                type="button"
                                disabled={!empresa.ativa}
                                onClick={() => onAgendarSlot(prof.profissionalId, slot.inicioIso)}
                                title={`Disponível: agendar com ${prof.nome} às ${slot.horario}`}
                                className="tabular-nums-mono rounded-md border border-[#96C7A8] bg-[#1E5B3A] px-2.5 py-1.5 text-xs font-bold text-white transition hover:border-[#211C0D] hover:bg-[#F1B014] hover:text-[#211C0D] disabled:opacity-50"
                              >
                                {slot.horario}
                              </button>
                            );
                          }

                          if (slot.estado === 'imprevisto') {
                            return (
                              <span
                                key={slot.horario}
                                title={`Indisponível às ${slot.horario}: ${slot.motivoImprevisto}`}
                                className="tabular-nums-mono cursor-not-allowed rounded-md border border-[#EAB8B0] bg-[#FDF0EE] px-2.5 py-1.5 text-xs font-semibold text-[#9B2C2C] line-through"
                              >
                                {slot.horario}
                              </span>
                            );
                          }

                          if (slot.estado === 'ocupado' && slot.agendamento) {
                            const primeiroNome = formatarNomeCliente(slot.agendamento.cliente);
                            return (
                              <button
                                key={slot.horario}
                                type="button"
                                onClick={() => onSelectAgendamento(slot.agendamento!)}
                                title={`Ocupado (${slot.horario}): ${primeiroNome} — clique para abrir detalhes`}
                                className="tabular-nums-mono inline-flex items-center gap-1 rounded-md border border-[#211C0D] bg-[#211C0D] px-2 py-1.5 text-xs font-semibold text-[#F1B014] transition hover:bg-[#383016]"
                              >
                                <span>{slot.horario}</span>
                                <span className="max-w-[74px] truncate font-sans text-[10px] font-normal text-[#F8F5E3]">
                                  {slot.agendamento.cliente.nome}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <span
                              key={slot.horario}
                              title={`Horário ${slot.horario} já encerrado`}
                              className="tabular-nums-mono rounded-md border border-[#E5DEC3] bg-[#EFEAD6] px-2.5 py-1.5 text-xs text-[#8A836E]"
                            >
                              {slot.horario}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
