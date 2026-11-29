import { RefreshCw, WifiOff } from 'lucide-react';

export function ApiErrorBanner({
  message,
  onRetry,
  retrying = false,
}: {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAB8B0] bg-[#FDF0EE] px-4 py-3 text-sm text-[#7F2222]">
      <div className="flex items-center gap-2.5">
        <WifiOff className="h-4.5 w-4.5 shrink-0 text-[#9B2C2C]" />
        <div>
          <p className="font-semibold">Não foi possível conectar ao servidor</p>
          <p className="text-xs text-[#9B2C2C]/90">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2A5A5] bg-white px-3 py-1.5 text-xs font-semibold text-[#7F2222] transition hover:bg-[#FAF0F0] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
          {retrying ? 'Tentando...' : 'Tentar novamente'}
        </button>
      ) : null}
    </div>
  );
}
