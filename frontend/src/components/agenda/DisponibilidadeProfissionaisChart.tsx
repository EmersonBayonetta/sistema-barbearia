import { useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Clock, Scissors, Sparkles } from 'lucide-react';
import {
  construirIsoBrasil,
  formatarDuracaoLegivel,
  formatarMinutosParaHorario,
  formatarNomeCliente,
  formatarRotuloTurno,
  obterHojeBrasilStr,
  parseHorarioParaMinutos,
} from '../../lib/formatters';
import type {
  Agendamento,
  DisponibilidadeResponse,
  Empresa,
  Servico,
} from '../../types/api';

interface DisponibilidadeProfissionaisChartProps {
  empresa: Empresa;
  dataStr: string;
  disponibilidade: DisponibilidadeResponse | null;
  agendamentosDia: Agendamento[];
  servicos: Servico[];
  servicoReferenciaId: number | 'padrao';
  carregando: boolean;
  onChangeServicoReferencia: (novo: number | 'padrao') => void;
  onAgendarHorario: (profissionalId: number, inicioIso: string) => void;
}

type EstadoSlot = 'disponivel' | 'ocupado' | 'imprevisto' | 'passado' | 'fora_turno';

interface SlotAnalisado {
  minutoInicio: number;
  horario: string;
  inicioIso: string;
  estado: EstadoSlot;
  clienteNome?: string;
  motivoImprevisto?: string;
}

interface MetricaProfissional {
  profissionalId: number;
  nome: string;
  especialidade: string | null;
  turnoRotulo: string;
  turnoCurto: string;
  totalJanelasTurno: number;
  disponiveisCount: number;
  ocupadosCount: number;
  imprevistosCount: number;
  encerradosCount: number;
  minutosDisponiveisReais: number;
  percentualTotalLivre: number;
  proximoHorario: { horario: string; inicioIso: string } | null;
  slotsLinhaGlobal: SlotAnalisado[];
}

export function DisponibilidadeProfissionaisChart({
  empresa,
  dataStr,
  disponibilidade,
  agendamentosDia,
  servicos,
  servicoReferenciaId,
  carregando,
  onChangeServicoReferencia,
  onAgendarHorario,
}: DisponibilidadeProfissionaisChartProps) {
  const [profissionalHoverId, setProfissionalHoverId] = useState<number | null>(null);

  const analise = useMemo(() => {
    if (!disponibilidade || disponibilidade.fechado) {
      return null;
    }

    const aberturaMin = parseHorarioParaMinutos(
      disponibilidade.horarioAbertura || empresa.horarioAbertura,
    );
    const fechamentoMin = parseHorarioParaMinutos(
      disponibilidade.horarioFechamento || empresa.horarioFechamento,
    );
    const passo = disponibilidade.intervaloMinutos || empresa.intervaloMinutos || 60;
    const duracaoJanela = disponibilidade.duracaoTotalMinutos || 60;
    const limitePassadoMs = Date.now() - 15 * 60_000;

    // Eixo global completo do expediente da unidade (ex: 08:00 às 19:00)
    const minutosGlobais: number[] = [];
    for (let m = aberturaMin; m + duracaoJanela <= fechamentoMin; m += passo) {
      minutosGlobais.push(m);
    }

    const metricas: MetricaProfissional[] = disponibilidade.profissionais.map((prof) => {
      const turnoIniMin = parseHorarioParaMinutos(prof.turnoInicio);
      const turnoFimMin = parseHorarioParaMinutos(prof.turnoFim);
      const livresSet = new Set(prof.horariosLivres.map((h) => h.inicioIso));
      const agsBloqueantes = agendamentosDia.filter(
        (ag) =>
          ag.profissionalId === prof.profissionalId &&
          (ag.status === 'AGENDADO' || ag.status === 'CONCLUIDO'),
      );

      const slotsLinhaGlobal: SlotAnalisado[] = minutosGlobais.map((min) => {
        const horario = formatarMinutosParaHorario(min);
        const inicioIso = construirIsoBrasil(dataStr, horario);

        if (min < turnoIniMin || min + duracaoJanela > turnoFimMin) {
          return {
            minutoInicio: min,
            horario,
            inicioIso,
            estado: 'fora_turno',
          };
        }

        const inicioMs = new Date(inicioIso).getTime();
        const fimMs = inicioMs + duracaoJanela * 60_000;

        if (livresSet.has(inicioIso)) {
          return {
            minutoInicio: min,
            horario,
            inicioIso,
            estado: 'disponivel',
          };
        }

        const bloqueio = prof.bloqueios.find(
          (b) => new Date(b.inicio).getTime() < fimMs && new Date(b.fim).getTime() > inicioMs,
        );
        if (bloqueio) {
          return {
            minutoInicio: min,
            horario,
            inicioIso,
            estado: 'imprevisto',
            motivoImprevisto: bloqueio.motivo,
          };
        }

        const ocupante = agsBloqueantes.find(
          (ag) => new Date(ag.inicio).getTime() < fimMs && new Date(ag.fim).getTime() > inicioMs,
        );
        if (ocupante) {
          return {
            minutoInicio: min,
            horario,
            inicioIso,
            estado: 'ocupado',
            clienteNome: formatarNomeCliente(ocupante.cliente),
          };
        }

        return {
          minutoInicio: min,
          horario,
          inicioIso,
          estado: inicioMs < limitePassadoMs ? 'passado' : 'ocupado',
        };
      });

      const slotsNoTurno = slotsLinhaGlobal.filter((s) => s.estado !== 'fora_turno');
      const disponiveisCount = prof.horariosLivres.length;
      const ocupadosCount = slotsNoTurno.filter((s) => s.estado === 'ocupado').length;
      const imprevistosCount = slotsNoTurno.filter((s) => s.estado === 'imprevisto').length;
      const encerradosCount = slotsNoTurno.filter((s) => s.estado === 'passado').length;
      const totalJanelasTurno = Math.max(slotsNoTurno.length, 1);

      // Blocos atômicos livres reais dentro do turno do profissional
      let blocosAtomicosLivres = 0;
      for (let m = turnoIniMin; m + passo <= turnoFimMin; m += passo) {
        const hor = formatarMinutosParaHorario(m);
        const iniMs = new Date(construirIsoBrasil(dataStr, hor)).getTime();
        if (iniMs < limitePassadoMs) continue;
        const fimMs = iniMs + passo * 60_000;
        const temAg = agsBloqueantes.some(
          (ag) => new Date(ag.inicio).getTime() < fimMs && new Date(ag.fim).getTime() > iniMs,
        );
        const temBl = prof.bloqueios.some(
          (b) => new Date(b.inicio).getTime() < fimMs && new Date(b.fim).getTime() > iniMs,
        );
        if (!temAg && !temBl) blocosAtomicosLivres += 1;
      }

      return {
        profissionalId: prof.profissionalId,
        nome: prof.nome,
        especialidade: prof.especialidade,
        turnoRotulo: formatarRotuloTurno(prof.turno),
        turnoCurto:
          prof.turno === 'SEGUNDO_TURNO'
            ? '2º Turno (14h–20h)'
            : prof.turno === 'INTEGRAL'
              ? 'Integral'
              : '1º Turno (08h–14h)',
        totalJanelasTurno: slotsNoTurno.length,
        disponiveisCount,
        ocupadosCount,
        imprevistosCount,
        encerradosCount,
        minutosDisponiveisReais: blocosAtomicosLivres * passo,
        percentualTotalLivre: Math.round((disponiveisCount / totalJanelasTurno) * 100),
        proximoHorario: prof.horariosLivres[0]
          ? {
              horario: prof.horariosLivres[0].horario,
              inicioIso: prof.horariosLivres[0].inicioIso,
            }
          : null,
        slotsLinhaGlobal,
      };
    });

    const maxValorGrafico = Math.max(
      ...metricas.map((m) =>
        Math.max(m.disponiveisCount, m.ocupadosCount + m.imprevistosCount),
      ),
      4,
    );
    const passoEixoY = maxValorGrafico <= 8 ? 2 : maxValorGrafico <= 16 ? 3 : 5;
    const topoEixoY = Math.ceil(maxValorGrafico / passoEixoY) * passoEixoY;
    const ticksEixoY: number[] = [];
    for (let v = 0; v <= topoEixoY; v += passoEixoY) {
      ticksEixoY.push(v);
    }

    return {
      duracaoJanela,
      minutosGlobais,
      metricas,
      topoEixoY,
      ticksEixoY,
    };
  }, [disponibilidade, agendamentosDia, empresa, dataStr]);

  const hojeStr = obterHojeBrasilStr();
  const ehHoje = dataStr === hojeStr;

  return (
    <section className="atelier-card overflow-hidden rounded-2xl border border-[#D4CCB0] bg-[#FFFDF7]">
      {/* Cabeçalho do Gráfico Metrificado */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DDD6BC] bg-[#211C0D] px-5 py-4 text-[#F8F5E3]">
        <div>
          <span className="tabular-nums-mono text-xs font-semibold text-[#F1B014]">
            Expediente {empresa.horarioAbertura}–{empresa.horarioFechamento} · 1º Turno 08h–14h · 2º
            Turno 14h–20h
          </span>
          <h2 className="font-editorial mt-1 text-2xl uppercase tracking-wide text-[#F8F5E3]">
            Gráfico Metrificado de Horários Disponíveis por Funcionário
          </h2>
          <p className="mt-0.5 text-xs text-[#C8C1AA]">
            Métricas reais respeitando turnos e imprevistos de saída · clique em qualquer bloco
            verde para agendar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="filtro-servico-disp"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D6D0BA]"
          >
            <Scissors className="h-3.5 w-3.5 text-[#F1B014]" />
            Serviço de referência:
          </label>
          <select
            id="filtro-servico-disp"
            value={servicoReferenciaId}
            onChange={(e) =>
              onChangeServicoReferencia(
                e.target.value === 'padrao' ? 'padrao' : Number(e.target.value),
              )
            }
            className="rounded-lg border border-[#493F20] bg-[#181409] px-3 py-2 text-xs font-semibold text-[#F8F5E3] outline-none focus:border-[#F1B014]"
          >
            <option value="padrao">Atendimento padrão (60 min)</option>
            {servicos.map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.nome} ({srv.duracaoMinutos} min)
              </option>
            ))}
          </select>
        </div>
      </div>

      {carregando && !disponibilidade ? (
        <div className="p-6">
          <div className="h-72 animate-pulse rounded-xl bg-[#F4F0DC]" />
        </div>
      ) : !disponibilidade ? (
        <div className="p-8 text-center text-sm text-[#605C4E]">
          Não foi possível carregar os dados de disponibilidade para esta data.
        </div>
      ) : disponibilidade.fechado ? (
        <div className="m-5 rounded-xl border border-dashed border-[#D4CCB0] bg-[#FEF6DC]/70 p-8 text-center">
          <Clock className="mx-auto h-8 w-8 text-[#B47D00]" />
          <p className="mt-2 text-sm font-bold text-[#211C0D]">
            {disponibilidade.mensagem || 'A barbearia não funciona nesta data.'}
          </p>
          <p className="mt-1 text-xs text-[#605C4E]">
            Selecione outro dia na barra acima para visualizar os horários disponíveis da equipe.
          </p>
        </div>
      ) : !analise || analise.metricas.length === 0 ? (
        <div className="m-5 rounded-xl border border-dashed border-[#D4CCB0] bg-[#F8F5E3]/60 p-8 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-[#B47D00]" />
          <p className="mt-2 text-sm font-semibold text-[#211C0D]">
            Nenhum profissional ativo encontrado nesta unidade
          </p>
        </div>
      ) : (
        <div className="space-y-6 p-5 sm:p-6">
          {/* Legenda Global do Gráfico */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E6DFC5] bg-[#FAF8EC] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-4 font-medium text-[#211C0D]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs bg-[#1E5B3A]" />
                Disponível para atendimento
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs bg-[#211C0D]" />
                Ocupado (agendado / concluído)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs bg-[#9B2C2C]" />
                Imprevisto / Ausência
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs border border-[#CFC7AB] bg-[#E3DCC3]" />
                Horário encerrado
              </span>
            </div>
            {ehHoje ? (
              <span className="text-[11px] font-medium text-[#605C4E]">
                * Horários anteriores ao momento atual aparecem como encerrados.
              </span>
            ) : null}
          </div>

          {/* GRID 1: Gráfico SVG Metrificado (Colunas Agrupadas por Funcionário) + Régua 0%-100% */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-[#DDD6BC] bg-white p-4 lg:col-span-5">
              <div className="mb-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#211C0D]">
                  Comparativo por Funcionário (Horários no Turno)
                </h3>
                <p className="text-[11px] text-[#605C4E]">
                  Eixo vertical em quantidade de horários ({analise.duracaoJanela} min cada)
                </p>
              </div>

              {(() => {
                const svgW = Math.max(360, analise.metricas.length * 86 + 68);
                const svgH = 278;
                const padLeft = 42;
                const padRight = 16;
                const padTop = 28;
                const padBottom = 60;
                const areaW = svgW - padLeft - padRight;
                const areaH = svgH - padTop - padBottom;
                const colSlotW = areaW / analise.metricas.length;
                const singleBarW = Math.min(22, Math.max(12, colSlotW * 0.28));
                const gapBars = 4;

                return (
                  <div className="overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="h-auto w-full min-w-[330px]"
                      role="img"
                      aria-label="Gráfico de colunas metrificado comparando horários disponíveis e ocupados por funcionário"
                    >
                      {analise.ticksEixoY.map((tick) => {
                        const y = padTop + areaH - (tick / analise.topoEixoY) * areaH;
                        return (
                          <g key={tick}>
                            <line
                              x1={padLeft}
                              y1={y}
                              x2={svgW - padRight}
                              y2={y}
                              stroke={tick === 0 ? '#211C0D' : '#E7E0C8'}
                              strokeWidth={tick === 0 ? 1.4 : 1}
                              strokeDasharray={tick === 0 ? undefined : '4 3'}
                            />
                            <text
                              x={padLeft - 8}
                              y={y + 4}
                              textAnchor="end"
                              fill="#605C4E"
                              fontSize="10.5"
                              fontFamily="JetBrains Mono, monospace"
                              fontWeight={600}
                            >
                              {tick}
                            </text>
                          </g>
                        );
                      })}

                      <line
                        x1={padLeft}
                        y1={padTop}
                        x2={padLeft}
                        y2={padTop + areaH}
                        stroke="#C8C0A2"
                        strokeWidth={1}
                      />

                      {analise.metricas.map((m, idx) => {
                        const cx = padLeft + colSlotW * idx + colSlotW / 2;
                        const xDisp = cx - singleBarW - gapBars / 2;
                        const xIndisp = cx + gapBars / 2;
                        const totalIndisp = m.ocupadosCount + m.imprevistosCount;

                        const hDisp = (m.disponiveisCount / analise.topoEixoY) * areaH;
                        const hIndisp = (totalIndisp / analise.topoEixoY) * areaH;

                        const yDisp = padTop + areaH - hDisp;
                        const yIndisp = padTop + areaH - hIndisp;

                        const primeiroNome = m.nome.split(' ')[0];
                        const ativoHover = profissionalHoverId === m.profissionalId;

                        return (
                          <g
                            key={m.profissionalId}
                            onMouseEnter={() => setProfissionalHoverId(m.profissionalId)}
                            onMouseLeave={() => setProfissionalHoverId(null)}
                            className="cursor-default"
                          >
                            {ativoHover ? (
                              <rect
                                x={cx - colSlotW * 0.43}
                                y={padTop}
                                width={colSlotW * 0.86}
                                height={areaH}
                                rx={6}
                                fill="#FEF6DC"
                                opacity={0.75}
                              />
                            ) : null}

                            <rect
                              x={xDisp}
                              y={m.disponiveisCount > 0 ? yDisp : padTop + areaH - 2}
                              width={singleBarW}
                              height={m.disponiveisCount > 0 ? Math.max(hDisp, 3) : 2}
                              fill="#1E5B3A"
                              rx={3}
                            />
                            <text
                              x={xDisp + singleBarW / 2}
                              y={Math.max(14, yDisp - 6)}
                              textAnchor="middle"
                              fill="#1E5B3A"
                              fontSize="10.5"
                              fontFamily="JetBrains Mono, monospace"
                              fontWeight={700}
                            >
                              {m.disponiveisCount}
                            </text>

                            <rect
                              x={xIndisp}
                              y={totalIndisp > 0 ? yIndisp : padTop + areaH - 2}
                              width={singleBarW}
                              height={totalIndisp > 0 ? Math.max(hIndisp, 3) : 2}
                              fill={
                                m.imprevistosCount > 0 && m.ocupadosCount === 0
                                  ? '#9B2C2C'
                                  : totalIndisp > 0
                                    ? '#211C0D'
                                    : '#D4CCB0'
                              }
                              rx={3}
                            />
                            <text
                              x={xIndisp + singleBarW / 2}
                              y={Math.max(14, yIndisp - 6)}
                              textAnchor="middle"
                              fill="#605C4E"
                              fontSize="10"
                              fontFamily="JetBrains Mono, monospace"
                              fontWeight={600}
                            >
                              {totalIndisp}
                            </text>

                            <text
                              x={cx}
                              y={padTop + areaH + 17}
                              textAnchor="middle"
                              fill="#211C0D"
                              fontSize="11"
                              fontWeight={700}
                            >
                              {primeiroNome}
                            </text>
                            <text
                              x={cx}
                              y={padTop + areaH + 31}
                              textAnchor="middle"
                              fill="#1E5B3A"
                              fontSize="10"
                              fontFamily="JetBrains Mono, monospace"
                              fontWeight={600}
                            >
                              {m.percentualTotalLivre}% disp.
                            </text>
                            <text
                              x={cx}
                              y={padTop + areaH + 45}
                              textAnchor="middle"
                              fill="#7A7462"
                              fontSize="9"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {m.turnoCurto.split(' ')[0]} {m.turnoCurto.split(' ')[1]}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                );
              })()}
            </div>

            {/* Barras Horizontais Metrificadas com Régua 0% - 100% do Turno */}
            <div className="rounded-xl border border-[#DDD6BC] bg-white p-4 lg:col-span-7">
              <div className="mb-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#211C0D]">
                  Régua Percentual de Disponibilidade no Turno
                </h3>
                <p className="text-[11px] text-[#605C4E]">
                  Distribuição exata das 6h do turno de cada barbeiro (livres, ocupados, imprevistos e
                  encerrados)
                </p>
              </div>

              <div className="mb-2 hidden sm:grid sm:grid-cols-[205px_1fr_92px] sm:items-center sm:gap-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#605C4E]">
                  Funcionário / Turno
                </span>
                <div className="relative flex justify-between text-[10px] font-semibold text-[#605C4E] tabular-nums-mono">
                  <span>0%</span>
                  <span>25%</span>
                  <span>50%</span>
                  <span>75%</span>
                  <span>100%</span>
                </div>
                <span className="text-right text-[10px] font-bold uppercase tracking-wider text-[#605C4E]">
                  Ação
                </span>
              </div>

              <div className="space-y-3">
                {analise.metricas.map((m) => {
                  const total = Math.max(m.totalJanelasTurno, 1);
                  const pctDisp = (m.disponiveisCount / total) * 100;
                  const pctOcup = (m.ocupadosCount / total) * 100;
                  const pctImprev = (m.imprevistosCount / total) * 100;
                  const pctEnc = (m.encerradosCount / total) * 100;

                  return (
                    <div
                      key={m.profissionalId}
                      onMouseEnter={() => setProfissionalHoverId(m.profissionalId)}
                      onMouseLeave={() => setProfissionalHoverId(null)}
                      className={`rounded-xl border p-3 transition ${
                        profissionalHoverId === m.profissionalId
                          ? 'border-[#F1B014] bg-[#FEF6DC]/45'
                          : 'border-[#ECE6CE] bg-[#FCFBF6]'
                      }`}
                    >
                      <div className="grid gap-3 sm:grid-cols-[205px_1fr_92px] sm:items-center">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#211C0D]">{m.nome}</p>
                          <p className="truncate text-[11px] font-medium text-[#8A5E00]">
                            {m.turnoRotulo}
                          </p>
                          <p className="tabular-nums-mono mt-0.5 text-[11px] font-semibold text-[#1E5B3A]">
                            {m.disponiveisCount}/{m.totalJanelasTurno} livres ·{' '}
                            {formatarDuracaoLegivel(m.minutosDisponiveisReais)}
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <div className="relative h-7 w-full overflow-hidden rounded-lg border border-[#D4CCB0] bg-[#EFEAD6]">
                            <span className="pointer-events-none absolute inset-y-0 left-1/4 z-10 w-px bg-black/10" />
                            <span className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-px bg-black/15" />
                            <span className="pointer-events-none absolute inset-y-0 left-3/4 z-10 w-px bg-black/10" />

                            <div className="flex h-full w-full">
                              {pctDisp > 0 ? (
                                <div
                                  style={{ width: `${pctDisp}%` }}
                                  className="flex h-full items-center justify-center bg-[#1E5B3A] px-1 text-[11px] font-bold text-white tabular-nums-mono transition-all"
                                  title={`${m.disponiveisCount} disponíveis (${Math.round(pctDisp)}%)`}
                                >
                                  {pctDisp >= 12 ? `${Math.round(pctDisp)}%` : ''}
                                </div>
                              ) : null}

                              {pctOcup > 0 ? (
                                <div
                                  style={{ width: `${pctOcup}%` }}
                                  className="flex h-full items-center justify-center bg-[#211C0D] px-1 text-[11px] font-bold text-[#F1B014] tabular-nums-mono transition-all"
                                  title={`${m.ocupadosCount} ocupados`}
                                >
                                  {pctOcup >= 12 ? `${m.ocupadosCount}` : ''}
                                </div>
                              ) : null}

                              {pctImprev > 0 ? (
                                <div
                                  style={{ width: `${pctImprev}%` }}
                                  className="flex h-full items-center justify-center bg-[#9B2C2C] px-1 text-[10px] font-bold text-white tabular-nums-mono transition-all"
                                  title={`${m.imprevistosCount} bloqueado(s) por imprevisto`}
                                >
                                  {pctImprev >= 14 ? `${m.imprevistosCount}` : ''}
                                </div>
                              ) : null}

                              {pctEnc > 0 ? (
                                <div
                                  style={{ width: `${pctEnc}%` }}
                                  className="flex h-full items-center justify-center bg-[#E3DCC3] px-1 text-[10px] font-semibold text-[#605C4E] tabular-nums-mono transition-all"
                                  title={`${m.encerradosCount} já encerrados`}
                                />
                              ) : null}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#605C4E]">
                            <span className="tabular-nums-mono">
                              <strong className="text-[#1E5B3A]">{m.disponiveisCount}</strong> disp.
                              · <strong className="text-[#211C0D]">{m.ocupadosCount}</strong> ocup.
                              {m.imprevistosCount > 0 ? (
                                <>
                                  {' '}
                                  · <strong className="text-[#9B2C2C]">{m.imprevistosCount}</strong>{' '}
                                  imprev.
                                </>
                              ) : null}
                            </span>

                            <span className="tabular-nums-mono font-semibold text-[#8A5E00]">
                              {m.proximoHorario
                                ? `Próx. livre: ${m.proximoHorario.horario}`
                                : 'Sem horário livre'}
                            </span>
                          </div>
                        </div>

                        <div className="flex justify-end">
                          {m.proximoHorario && empresa.ativa ? (
                            <button
                              type="button"
                              onClick={() =>
                                onAgendarHorario(m.profissionalId, m.proximoHorario!.inicioIso)
                              }
                              className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#211C0D] px-2.5 py-2 text-[11px] font-bold text-[#F1B014] transition hover:bg-[#352E15] sm:w-auto"
                              title={`Agendar às ${m.proximoHorario.horario} com ${m.nome}`}
                            >
                              <CalendarPlus className="h-3.5 w-3.5" />
                              {m.proximoHorario.horario}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#DDD6BC] bg-[#F8F5E3] px-2.5 py-2 text-[10px] font-semibold text-[#605C4E]">
                              <CheckCircle2 className="h-3 w-3" />
                              Cheio
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* GRID 2: Mapa Metrificado Hora a Hora (08:00 às 19:00) */}
          <div className="rounded-xl border border-[#DDD6BC] bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#211C0D]">
                  Mapa Metrificado Hora a Hora (08:00 às 20:00)
                </h3>
                <p className="text-[11px] text-[#605C4E]">
                  Cada coluna mostra um horário de {analise.duracaoJanela} min dentro do respectivo
                  turno. Clique em qualquer horário <strong className="text-[#1E5B3A]">verde</strong>{' '}
                  para agendar.
                </p>
              </div>
              <span className="tabular-nums-mono rounded-full border border-[#DDD6BC] bg-[#F8F5E3] px-2.5 py-1 text-[11px] font-semibold text-[#211C0D]">
                {analise.minutosGlobais.length} horários no expediente
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <div
                style={{
                  minWidth: `${Math.max(760, 200 + analise.minutosGlobais.length * 46)}px`,
                }}
                className="space-y-2"
              >
                <div
                  className="grid items-center gap-1 border-b border-[#DDD6BC] pb-2"
                  style={{
                    gridTemplateColumns: `195px repeat(${analise.minutosGlobais.length}, minmax(40px, 1fr))`,
                  }}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#605C4E]">
                    Profissional
                  </span>
                  {analise.minutosGlobais.map((min) => (
                    <span
                      key={min}
                      className="tabular-nums-mono text-center text-[10px] font-bold text-[#211C0D]"
                    >
                      {formatarMinutosParaHorario(min)}
                    </span>
                  ))}
                </div>

                {analise.metricas.map((m) => (
                  <div
                    key={m.profissionalId}
                    className="grid items-center gap-1"
                    style={{
                      gridTemplateColumns: `195px repeat(${m.slotsLinhaGlobal.length}, minmax(40px, 1fr))`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pr-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#211C0D]">{m.nome}</p>
                        <p className="text-[10px] text-[#605C4E]">{m.turnoCurto}</p>
                      </div>
                      <span className="tabular-nums-mono shrink-0 rounded bg-[#EFF7F1] px-1.5 py-0.5 text-[10px] font-bold text-[#1E5B3A]">
                        {m.disponiveisCount}
                      </span>
                    </div>

                    {m.slotsLinhaGlobal.map((slot) => {
                      if (slot.estado === 'fora_turno') {
                        return (
                          <div
                            key={slot.horario}
                            title={`Fora do turno de ${m.nome} (${m.turnoRotulo})`}
                            className="flex h-8 items-center justify-center rounded border border-dashed border-[#ECE6CE] bg-[#FAF8EC]/60 text-[10px] text-[#C8C0A2]"
                          >
                            ·
                          </div>
                        );
                      }

                      if (slot.estado === 'disponivel') {
                        return (
                          <button
                            key={slot.horario}
                            type="button"
                            disabled={!empresa.ativa}
                            onClick={() => onAgendarHorario(m.profissionalId, slot.inicioIso)}
                            title={`Disponível: ${slot.horario} com ${m.nome} — clique para agendar`}
                            className="tabular-nums-mono flex h-8 items-center justify-center rounded border border-[#96C7A8] bg-[#1E5B3A] text-[10px] font-bold text-white transition hover:border-[#211C0D] hover:bg-[#F1B014] hover:text-[#211C0D] disabled:opacity-50"
                          >
                            {slot.horario.slice(0, 5)}
                          </button>
                        );
                      }

                      if (slot.estado === 'imprevisto') {
                        return (
                          <div
                            key={slot.horario}
                            title={`Imprevisto às ${slot.horario}: ${slot.motivoImprevisto}`}
                            className="flex h-8 items-center justify-center rounded border border-[#EAB8B0] bg-[#9B2C2C] text-[10px] font-bold text-white"
                          >
                            Imp.
                          </div>
                        );
                      }

                      if (slot.estado === 'ocupado') {
                        return (
                          <div
                            key={slot.horario}
                            title={`Ocupado às ${slot.horario}${slot.clienteNome ? ` (${slot.clienteNome})` : ''}`}
                            className="tabular-nums-mono flex h-8 items-center justify-center rounded border border-[#211C0D] bg-[#211C0D] text-[10px] font-semibold text-[#F1B014]/90"
                          >
                            Ocup.
                          </div>
                        );
                      }

                      return (
                        <div
                          key={slot.horario}
                          title={`Horário ${slot.horario} já encerrado`}
                          className="tabular-nums-mono flex h-8 items-center justify-center rounded border border-[#DDD6BC] bg-[#EDE8D2] text-[10px] text-[#8A836E]"
                        >
                          —
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
