export const TIMEZONE_BARBEARIA = 'America/Sao_Paulo';
// O Brasil (America/Sao_Paulo) opera de forma estável em UTC-3.
const OFFSET_BRASIL_MS = 3 * 60 * 60 * 1000;

export function somarMinutos(data: Date, minutos: number): Date {
  return new Date(data.getTime() + minutos * 60_000);
}

export function parseHorarioParaMinutos(horario: string): number {
  const [horas, minutos] = horario.split(':').map(Number);
  return horas * 60 + minutos;
}

export function formatarMinutosParaHorario(minutosTotais: number): string {
  const horas = Math.floor(minutosTotais / 60);
  const minutos = minutosTotais % 60;
  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

export function obterPartesBrasil(data: Date): {
  dataStr: string;
  horaStr: string;
  minutosDoDia: number;
  diaSemana: number;
} {
  const ajustada = new Date(data.getTime() - OFFSET_BRASIL_MS);
  const ano = ajustada.getUTCFullYear();
  const mes = String(ajustada.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(ajustada.getUTCDate()).padStart(2, '0');
  const hora = ajustada.getUTCHours();
  const minuto = ajustada.getUTCMinutes();

  return {
    dataStr: `${ano}-${mes}-${dia}`,
    horaStr: `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`,
    minutosDoDia: hora * 60 + minuto,
    diaSemana: ajustada.getUTCDay(),
  };
}

export function obterIntervaloDiaBrasil(dataStr: string): { inicioUtc: Date; fimUtc: Date } {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const inicioUtc = new Date(Date.UTC(ano, mes - 1, dia, 3, 0, 0, 0));
  const fimUtc = new Date(inicioUtc.getTime() + 24 * 60 * 60 * 1000 - 1);
  return { inicioUtc, fimUtc };
}

export function construirDataBrasil(dataStr: string, minutosDoDia: number): Date {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const horas = Math.floor(minutosDoDia / 60);
  const minutos = minutosDoDia % 60;
  return new Date(Date.UTC(ano, mes - 1, dia, horas + 3, minutos, 0, 0));
}

export function obterDataAtualBrasilStr(): string {
  return obterPartesBrasil(new Date()).dataStr;
}

export const MARCO_TROCA_TURNO_MINUTOS = 14 * 60;

export function obterJanelaTurnoMinutos(
  empresa: { horarioAbertura: string; horarioFechamento: string },
  turno: 'PRIMEIRO_TURNO' | 'SEGUNDO_TURNO' | 'INTEGRAL' = 'INTEGRAL',
): { turnoInicioMin: number; turnoFimMin: number } {
  const aberturaMin = parseHorarioParaMinutos(empresa.horarioAbertura);
  const fechamentoMin = parseHorarioParaMinutos(empresa.horarioFechamento);

  if (turno === 'PRIMEIRO_TURNO') {
    const fimTurno =
      aberturaMin < MARCO_TROCA_TURNO_MINUTOS
        ? Math.min(MARCO_TROCA_TURNO_MINUTOS, fechamentoMin)
        : fechamentoMin;
    return { turnoInicioMin: aberturaMin, turnoFimMin: fimTurno };
  }

  if (turno === 'SEGUNDO_TURNO') {
    const iniTurno =
      fechamentoMin > MARCO_TROCA_TURNO_MINUTOS
        ? Math.max(MARCO_TROCA_TURNO_MINUTOS, aberturaMin)
        : aberturaMin;
    return { turnoInicioMin: iniTurno, turnoFimMin: fechamentoMin };
  }

  return { turnoInicioMin: aberturaMin, turnoFimMin: fechamentoMin };
}

export function obterRotuloTurno(
  turno: 'PRIMEIRO_TURNO' | 'SEGUNDO_TURNO' | 'INTEGRAL',
): string {
  if (turno === 'PRIMEIRO_TURNO') return '1º Turno';
  if (turno === 'SEGUNDO_TURNO') return '2º Turno';
  return 'expediente integral';
}
