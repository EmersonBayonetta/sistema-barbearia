import type { ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string | ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Voltar',
  tone = 'warning',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  const confirmStyle =
    tone === 'danger'
      ? 'bg-[#9B2C2C] text-white hover:bg-[#7F2222]'
      : tone === 'warning'
        ? 'bg-[#F1B014] text-[#211C0D] font-bold hover:bg-[#F5BE38]'
        : 'bg-[#211C0D] text-[#F8F5E3] hover:bg-[#332C15]';

  const iconStyle =
    tone === 'danger'
      ? 'bg-[#FDF0EE] text-[#9B2C2C] border-[#EAB8B0]'
      : tone === 'warning'
        ? 'bg-[#FEF6DC] text-[#8A5E00] border-[#E6C775]'
        : 'bg-[#F8F5E3] text-[#211C0D] border-[#D4CCB0]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C0D]/65 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-xl border border-[#C8C0A2] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#EAE4CE] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconStyle}`}>
              <AlertTriangle className="h-4.5 w-4.5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#211C0D]">{title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-md p-1 text-[#605C4E] hover:bg-[#F8F5E3] hover:text-[#211C0D]"
            aria-label="Fechar confirmação"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4 text-sm leading-relaxed text-[#464134]">{description}</div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#EAE4CE] bg-[#FAF8EC] px-5 py-3.5 rounded-b-xl">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-[#C8C0A2] bg-white px-4 py-2 text-sm font-medium text-[#605C4E] transition hover:bg-[#F8F5E3] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${confirmStyle}`}
          >
            {loading ? 'Processando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
