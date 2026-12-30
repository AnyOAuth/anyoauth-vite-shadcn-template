import { cn } from '@/lib/utils';

/** The app mark: a simple kite/diamond drawn with currentColor so it inherits the theme. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-[58%]">
        <path d="M12 3.2 19.6 11 12 20.8 4.4 11 12 3.2Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M4.4 11h15.2M12 3.2v17.6" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
        <circle cx="19" cy="5" r="2.4" fill="currentColor" />
      </svg>
    </span>
  );
}

export function BrandLockup({ className, subtitle = 'Starter' }: { className?: string; subtitle?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <BrandMark />
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold tracking-tight">AnyOAuth</span>
        <span className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">{subtitle}</span>
      </span>
    </span>
  );
}
