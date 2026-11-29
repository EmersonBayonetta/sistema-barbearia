export function BrandLogo({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <img
      src="/logo-rpv.png"
      alt="RPV Barbearia Shop — Since 2026"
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
  const lineColor = tone === 'dark' ? 'bg-[#605C4E]' : 'bg-[#C8C0A2]';
  const tipColor = tone === 'dark' ? 'bg-[#F1B014]' : 'bg-[#605C4E]';
  const textColor = tone === 'dark' ? 'text-[#F8F5E3]/80' : 'text-[#605C4E]';

  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <div className="flex flex-1 items-center">
        <span className={`h-2 w-[2px] ${tipColor}`} />
        <span className={`h-[1.5px] flex-1 ${lineColor}`} />
      </div>
      <span className={`text-[10px] font-bold uppercase tracking-[0.28em] ${textColor}`}>
        {label}
      </span>
      <div className="flex flex-1 items-center">
        <span className={`h-[1.5px] flex-1 ${lineColor}`} />
        <span className={`h-2 w-[2px] ${tipColor}`} />
      </div>
    </div>
  );
}

export function AtelierRule({ className = '' }: { className?: string }) {
  return (
    <div className={`flex h-[3px] w-full overflow-hidden ${className}`} aria-hidden="true">
      <div className="flex-1 bg-[#211C0D]" />
      <div className="w-28 bg-[#F1B014]" />
      <div className="w-14 bg-[#605C4E]" />
      <div className="flex-1 bg-[#2E2714]" />
    </div>
  );
}
