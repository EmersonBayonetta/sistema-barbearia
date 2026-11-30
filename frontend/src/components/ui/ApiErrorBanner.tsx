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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
      <div className="flex items-center gap-2.5">
        <WifiOff className="h-4 w-4 shrink-0 text-rose-600" />
        <div>
          <p className="font-semibold">Não foi possível conectar ao servidor</p>
          <p className="text-xs text-rose-700">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 transition hover:bg-rose-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
          {retrying ? 'Tentando...' : 'Tentar novamente'}
        </button>
      ) : null}
    </div>
  );
}
