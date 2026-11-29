const OFFSET_BRASIL_MS = 3 * 60 * 60 * 1000;

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

export function formatarTelefone(telefone?: string | null): string {
  if (!telefone) return '—';
  const digitos = telefone.replace(/\D/g, '');
  if (digitos.length === 11) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
  }
  if (digitos.length === 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return telefone;
}

export function formatarCnpj(cnpj: string): string {
  const limpo = cnpj.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (limpo.length !== 14) return cnpj;
  return `${limpo.slice(0, 2)}.${limpo.slice(2, 5)}.${limpo.slice(5, 8)}/${limpo.slice(8, 12)}-${limpo.slice(12)}`;
}

export function obterPartesBrasil(isoOuDate: string | Date) {
  const d = typeof isoOuDate === 'string' ? new Date(isoOuDate) : isoOuDate;
  const ajustada = new Date(d.getTime() - OFFSET_BRASIL_MS);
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

export function obterHojeBrasilStr(): string {
  return obterPartesBrasil(new Date()).dataStr;
}

export function somarDiasStr(dataStr: string, dias: number): string {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const dt = new Date(Date.UTC(ano, mes - 1, dia + dias));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function construirIsoBrasil(dataStr: string, horaStr: string): string {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const [hora, minuto] = horaStr.split(':').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia, hora + 3, minuto, 0, 0)).toISOString();
}

export function parseHorarioParaMinutos(horario: string): number {
  const [h, m] = horario.split(':').map(Number);
  return h * 60 + m;
}

export function formatarMinutosParaHorario(minutosTotais: number): string {
  const h = Math.floor(minutosTotais / 60);
  const m = minutosTotais % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatarDataExtenso(dataStr: string): string {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const dt = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0));
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatarDataCurta(isoOuDate: string | Date): string {
  const d = typeof isoOuDate === 'string' ? new Date(isoOuDate) : isoOuDate;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatarDataHoraCurta(isoOuDate: string | Date): string {
  const d = typeof isoOuDate === 'string' ? new Date(isoOuDate) : isoOuDate;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function obterDiasDaSemana(dataStr: string): string[] {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const base = new Date(Date.UTC(ano, mes - 1, dia));
  const diaSemana = base.getUTCDay();
  // Começa na segunda-feira (ou domingo se preferir; segunda a sábado é padrão barbearia)
  const diffSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
  const segunda = somarDiasStr(dataStr, diffSegunda);
  return Array.from({ length: 6 }, (_, i) => somarDiasStr(segunda, i));
}

export function obterMesStr(dataStr: string): string {
  return dataStr.slice(0, 7);
}

export function somarMesesStr(mesStr: string, meses: number): string {
  const [ano, mes] = mesStr.split('-').map(Number);
  const dt = new Date(Date.UTC(ano, mes - 1 + meses, 1));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatarMesAnoExtenso(mesStr: string): string {
  const [ano, mes] = mesStr.split('-').map(Number);
  const dt = new Date(Date.UTC(ano, mes - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatarDuracaoLegivel(minutos: number): string {
  if (minutos <= 0) return '0 min';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  if (resto === 0) return `${horas}h`;
  return `${horas}h ${String(resto).padStart(2, '0')}m`;
}

export interface DiaCalendario {
  dataStr: string;
  diaMes: number;
  diaSemana: number;
  pertenceAoMes: boolean;
}

export function gerarGradeCalendarioMes(mesStr: string): {
  dias: DiaCalendario[];
  inicioGradeStr: string;
  fimGradeStr: string;
} {
  const [ano, mes] = mesStr.split('-').map(Number);
  const primeiroDia = new Date(Date.UTC(ano, mes - 1, 1));
  const ultimoDia = new Date(Date.UTC(ano, mes, 0));

  const diaSemanaInicio = primeiroDia.getUTCDay(); // 0 (Dom) .. 6 (Sáb)
  const totalDiasMes = ultimoDia.getUTCDate();
  const totalCelulas = Math.ceil((diaSemanaInicio + totalDiasMes) / 7) * 7;

  const primeiroStr = `${ano}-${String(mes).padStart(2, '0')}-01`;
  const inicioGradeStr = somarDiasStr(primeiroStr, -diaSemanaInicio);

  const dias: DiaCalendario[] = Array.from({ length: totalCelulas }, (_, idx) => {
    const dataStr = somarDiasStr(inicioGradeStr, idx);
    const [y, m, d] = dataStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return {
      dataStr,
      diaMes: d,
      diaSemana: dt.getUTCDay(),
      pertenceAoMes: y === ano && m === mes,
    };
  });

  return {
    dias,
    inicioGradeStr,
    fimGradeStr: dias[dias.length - 1].dataStr,
  };
}

export const NOMES_DIAS_SEMANA: Record<number, string> = {
  0: 'Dom',
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
};

export function formatarNomeUnidade(empresa: {
  nome: string;
  apelidoUnidade?: string | null;
}): string {
  return empresa.apelidoUnidade
    ? `${empresa.nome} — ${empresa.apelidoUnidade}`
    : empresa.nome;
}

export function formatarNomeCliente(cliente: {
  nome: string;
  sobrenome?: string | null;
}): string {
  return [cliente.nome, cliente.sobrenome].filter(Boolean).join(' ').trim();
}

export function formatarRotuloTurno(
  turno?: 'PRIMEIRO_TURNO' | 'SEGUNDO_TURNO' | 'INTEGRAL',
): string {
  if (turno === 'SEGUNDO_TURNO') return '2º Turno (14:00–20:00)';
  if (turno === 'INTEGRAL') return 'Integral (08:00–20:00)';
  return '1º Turno (08:00–14:00)';
}
