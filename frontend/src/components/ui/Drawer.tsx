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
    <div className="fixed inset-0 z-40 flex justify-end bg-[#211C0D]/60 backdrop-blur-[1.5px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        className={`relative z-10 flex h-full w-full ${widthClass} flex-col border-l border-[#C8C0A2] bg-[#F8F5E3] shadow-2xl`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#DDD6BC] bg-[#211C0D] px-6 py-4 text-[#F8F5E3]">
          <div className="min-w-0">
            <h2 className="font-editorial text-2xl uppercase tracking-wide text-[#F8F5E3] leading-tight">
              {title}
            </h2>
            {subtitle ? <p className="mt-1 text-xs text-[#F1B014]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#473E22] bg-[#2B240F] p-1.5 text-[#D6D0BA] transition hover:bg-[#382F14] hover:text-white"
            aria-label="Fechar painel"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? (
          <footer className="border-t border-[#DDD6BC] bg-[#FFFDF7] px-6 py-4">{footer}</footer>
        ) : null}
      </aside>
    </div>
  );
}
