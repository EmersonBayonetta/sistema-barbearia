import type { StatusAgendamento } from '../../types/api';

const MAPA_ESTILOS: Record<
  StatusAgendamento,
  { label: string; classes: string; dot: string }
> = {
  AGENDADO: {
    label: 'Agendado',
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  CONCLUIDO: {
    label: 'Concluído',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-600',
  },
  CANCELADO: {
    label: 'Cancelado',
    classes: 'border-[#E5E7EB] bg-[#F3F4F6] text-[#6B7280]',
    dot: 'bg-[#6B7280]',
  },
  FALTOU: {
    label: 'Faltou',
    classes: 'border-rose-200 bg-rose-50 text-rose-700',
    dot: 'bg-rose-600',
  },
};

export function StatusBadge({
  status,
  atrasado = false,
}: {
  status: StatusAgendamento;
  atrasado?: boolean;
}) {
  if (atrasado && status === 'AGENDADO') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
        Pendente atrasado
      </span>
    );
  }

  const info = MAPA_ESTILOS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${info.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
      {info.label}
    </span>
  );
}
