import type { StatusAgendamento } from '../../types/api';

const MAPA_ESTILOS: Record<
  StatusAgendamento,
  { label: string; classes: string; dot: string }
> = {
  AGENDADO: {
    label: 'Agendado',
    classes: 'border-[#E6C775] bg-[#FEF6DC] text-[#6E4A00]',
    dot: 'bg-[#F1B014]',
  },
  CONCLUIDO: {
    label: 'Concluído',
    classes: 'border-[#B3D5C0] bg-[#ECF5EE] text-[#1E5B3A]',
    dot: 'bg-[#1E5B3A]',
  },
  CANCELADO: {
    label: 'Cancelado',
    classes: 'border-[#D4CCB0] bg-[#F4F0DC] text-[#605C4E]',
    dot: 'bg-[#605C4E]',
  },
  FALTOU: {
    label: 'Faltou',
    classes: 'border-[#EAB8B0] bg-[#FDF0EE] text-[#9B2C2C]',
    dot: 'bg-[#9B2C2C]',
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
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B84B] bg-[#FEF2C7] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#7C4700]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
        Pendente atrasado
      </span>
    );
  }

  const info = MAPA_ESTILOS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${info.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
      {info.label}
    </span>
  );
}
