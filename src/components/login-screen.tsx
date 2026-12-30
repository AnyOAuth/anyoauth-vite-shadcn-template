import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { startLogin } from '@anyoauth/client';
import { CircleAlert, ExternalLink, KeyRound, ShieldCheck, Users } from 'lucide-react';

import { useAuth } from '@/components/auth-provider';
import { BrandLockup, BrandMark } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { authErrorMessage } from '@/lib/format';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.11c-.22-.66-.35-1.36-.35-2.11s.13-1.45.35-2.11V7.05H2.18A10.96 10.96 0 0 0 1 12c0 1.78.43 3.45 1.18 4.95l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 2.87-.39c.97 0 1.95.13 2.87.39 2.18-1.49 3.14-1.18 3.14-1.18.63 1.59.24 2.76.12 3.05.73.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'AnyOAuth sign-in',
    body: 'Google and GitHub through one managed handler. Sessions are encrypted HttpOnly cookies, so there is no session store to run.',
  },
  {
    icon: Users,
    title: 'Users and projects on D1',
    body: 'Every login upserts a user keyed by profile.subject. Each account manages its own projects with server-side ownership checks.',
  },
  {
    icon: KeyRound,
    title: 'API keys shown once',
    body: 'Project keys look like ao_live_… but only a SHA-256 hash and a short prefix are stored. Copy the raw key once, revoke it any time.',
  },
];

export function LoginScreen() {
  const { loadError } = useAuth();
  const [searchParams] = useSearchParams();
  const [pending, setPending] = React.useState<'google' | 'github' | null>(null);

  const authError = authErrorMessage(searchParams.get('auth_error'));
  const error = authError ?? loadError;
  const callbackUrl = `${window.location.origin}/api/auth/callback`;

  React.useEffect(() => {
    document.title = 'Sign in · AnyOAuth Starter';
  }, []);

  function start(provider: 'google' | 'github') {
    setPending(provider);
    // Navigates to /api/auth/login/<provider>; the Worker redirects to AnyOAuth.
    startLogin(provider, '/api/auth');
  }

  return (
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-background">
      <div className="anyoauth-bg" aria-hidden="true" />

      <header className="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <a
          href="https://anyoauth.com"
          target="_blank"
          rel="noreferrer"
          className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <BrandLockup subtitle="Starter" />
        </a>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href="https://anyoauth.com" target="_blank" rel="noreferrer">
              AnyOAuth
              <ExternalLink />
            </a>
          </Button>
          <Button size="sm" asChild>
            <a href="https://anyoauth.com/docs/" target="_blank" rel="noreferrer">
              Docs
              <ExternalLink />
            </a>
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:py-14">
        <section>
          <div className="inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs backdrop-blur">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Vite + shadcn/ui · Hono · Cloudflare Workers + D1
          </div>
          <h1 className="mt-6 max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Sign-in, users, projects and API keys — ready on day one.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            A polished React starter with AnyOAuth login and a real backend. The managed handler owns
            login, callback, profile and logout, while the dashboard gives every signed-in user their
            own projects and API keys.
          </p>

          <ul className="mt-8 grid max-w-lg gap-3">
            {FEATURES.map((feature) => (
              <li
                key={feature.title}
                className="flex items-start gap-3.5 rounded-xl border bg-card/70 p-3.5 shadow-xs backdrop-blur"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/50 text-foreground">
                  <feature.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{feature.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{feature.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto w-full max-w-md" aria-label="Sign in">
          <Card className="gap-0 overflow-hidden p-0 shadow-xl shadow-foreground/[0.06]">
            <div className="border-b bg-muted/40 px-6 py-6">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Sign in</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Welcome back</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Use your Google or GitHub account. No passwords to remember or store.
              </p>
            </div>

            <div className="space-y-4 px-6 py-6">
              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 w-full justify-center gap-3 text-sm font-medium"
                onClick={() => start('google')}
                disabled={pending !== null}
              >
                <GoogleIcon />
                {pending === 'google' ? 'Redirecting to Google…' : 'Continue with Google'}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 w-full justify-center gap-3 text-sm font-medium"
                onClick={() => start('github')}
                disabled={pending !== null}
              >
                <GitHubIcon />
                {pending === 'github' ? 'Redirecting to GitHub…' : 'Continue with GitHub'}
              </Button>

              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                Continue with a provider to let this app read your basic profile: name, email and avatar.
              </p>
            </div>

            <div className="border-t bg-muted/30 px-6 py-3.5 text-xs leading-relaxed text-muted-foreground">
              Callback registered in AnyOAuth:{' '}
              <code className="font-mono text-[11px] break-all text-foreground">{callbackUrl}</code>
            </div>
          </Card>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <BrandMark className="size-4 rounded-[5px]" />
            <a href="https://anyoauth.com" target="_blank" rel="noreferrer" className="font-medium text-foreground underline-offset-4 hover:underline">
              Powered by AnyOAuth managed auth
            </a>
          </p>
        </section>
      </main>

      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-6 pt-4 pb-8 text-xs text-muted-foreground">
        <span>AnyOAuth Vite + shadcn/ui template.</span>
        <span aria-hidden="true">·</span>
        <span>Worker API on Hono, data on Cloudflare D1.</span>
        <span aria-hidden="true">·</span>
        <a href="https://anyoauth.com" target="_blank" rel="noreferrer" className="font-medium text-foreground underline-offset-4 hover:underline">
          anyoauth.com
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://anyoauth.com/docs/" target="_blank" rel="noreferrer" className="font-medium text-foreground underline-offset-4 hover:underline">
          AnyOAuth docs
        </a>
      </footer>
    </div>
  );
}
