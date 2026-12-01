export function BrandLogo({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <img
      src="/logo-rpv.svg"
      alt="RPV Barbearia Shop"
      className={`object-contain select-none ${className}`}
    />
  );
}

export function BrandDivider({
  label = 'BARBER SHOP',
  tone = 'light',
}: {
  label?: string;
  tone?: 'light' | 'dark';
}) {
  const lineColor = tone === 'dark' ? 'bg-[#1E252E]' : 'bg-[#E5E7EB]';
  const textColor = tone === 'dark' ? 'text-[#8B95A5]' : 'text-[#6B7280]';

  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <span className={`h-px flex-1 ${lineColor}`} />
      <span className={`text-[10px] font-medium uppercase tracking-[0.2em] ${textColor}`}>
        {label}
      </span>
      <span className={`h-px flex-1 ${lineColor}`} />
    </div>
  );
}

export function AtelierRule({ className = '' }: { className?: string }) {
  return (
    <div className={`h-px w-full bg-[#E5E7EB]/60 ${className}`} aria-hidden="true" />
  );
}
