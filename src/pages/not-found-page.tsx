import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

import { BrandMark } from '@/components/brand';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  useEffect(() => {
    document.title = 'Page not found · AnyOAuth Starter';
  }, []);

  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center gap-6 overflow-hidden bg-background px-6 text-center">
      <div className="anyoauth-bg" aria-hidden="true" />
      <div className="relative z-10 flex flex-col items-center gap-6">
        <Link to="/" aria-label="AnyOAuth Starter home">
          <BrandMark className="size-11" />
        </Link>
        <div className="space-y-2">
          <p className="font-mono text-sm font-medium tracking-[0.2em] text-muted-foreground">404</p>
          <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
            The page you are looking for does not exist or has moved. Head back to the dashboard to keep
            working.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button asChild>
            <Link to="/dashboard">
              <Compass />
              Go to dashboard
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/">
              <ArrowLeft />
              Home
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <a href="https://anyoauth.com" target="_blank" rel="noreferrer">
              AnyOAuth
            </a>
          </Button>
          <Button asChild>
            <a href="https://anyoauth.com/docs/" target="_blank" rel="noreferrer">
              AnyOAuth Docs
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
