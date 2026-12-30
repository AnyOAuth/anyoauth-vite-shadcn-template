import { LoaderCircle } from 'lucide-react';

import { BrandMark } from '@/components/brand';

export function FullPageLoader({ label = 'Loading your workspace…' }: { label?: string }) {
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center gap-5 overflow-hidden bg-background">
      <div className="anyoauth-bg" aria-hidden="true" />
      <div className="relative z-10 flex flex-col items-center gap-5">
        <BrandMark className="size-11 animate-pulse" />
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle className="size-4 animate-spin" />
          {label}
        </p>
      </div>
    </div>
  );
}
