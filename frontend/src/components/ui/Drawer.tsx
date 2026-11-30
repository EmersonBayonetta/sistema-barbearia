import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  widthClass = 'max-w-xl',
  children,
  footer,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[1.5px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        className={`relative z-10 flex h-full w-full ${widthClass} flex-col border-l border-[#E5E7EB] bg-[#F8FAFC] shadow-2xl`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#1E242C] bg-[#0F1318] px-6 py-4 text-white">
          <div className="min-w-0">
            <h2 className="font-editorial text-lg font-semibold text-white leading-tight">
              {title}
            </h2>
            {subtitle ? <p className="mt-1 text-xs text-[#9CA3AF]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#28303B] bg-[#161B22] p-1.5 text-[#9CA3AF] transition hover:bg-[#1E252E] hover:text-white"
            aria-label="Fechar painel"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? (
          <footer className="border-t border-[#E5E7EB] bg-white px-6 py-4">{footer}</footer>
        ) : null}
      </aside>
    </div>
  );
}
