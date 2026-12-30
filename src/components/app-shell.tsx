import * as React from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

import { useAuth } from '@/components/auth-provider';
import { BrandLockup } from '@/components/brand';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserAvatar } from '@/components/user-avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { personName } from '@/lib/format';
import { cn } from '@/lib/utils';

const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/dashboard/users', label: 'Users', icon: Users, end: false },
      { to: '/dashboard/projects', label: 'Projects', icon: FolderKanban, end: false },
    ],
  },
  {
    label: 'Account',
    items: [{ to: '/dashboard/settings', label: 'Settings', icon: Settings, end: false }],
  },
];

function titleForPath(pathname: string): string {
  if (pathname === '/dashboard') return 'Overview';
  if (pathname.startsWith('/dashboard/users')) return 'Users';
  if (pathname.startsWith('/dashboard/projects/')) return 'Project';
  if (pathname.startsWith('/dashboard/projects')) return 'Projects';
  if (pathname.startsWith('/dashboard/settings')) return 'Settings';
  return 'Dashboard';
}

export function AppShell() {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const title = titleForPath(location.pathname);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    document.title = `${title} · AnyOAuth Starter`;
  }, [title]);

  if (!profile) return null;

  const name = personName(profile);
  const handle = profile.username ? `@${profile.username}` : profile.provider;

  async function handleSignOut() {
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="relative isolate min-h-svh bg-background lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <div className="anyoauth-bg" aria-hidden="true" />
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:z-auto lg:h-svh lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Sidebar"
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Link to="/dashboard" className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/50">
            <BrandLockup />
          </Link>
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X />
          </Button>
        </div>

        <div className="flex gap-2 px-3 pb-2">
          <Button size="sm" className="flex-1" asChild>
            <a href="https://anyoauth.com" target="_blank" rel="noreferrer">
              AnyOAuth
              <ExternalLink />
            </a>
          </Button>
          <Button variant="outline" size="sm" className="flex-1" asChild>
            <a href="https://anyoauth.com/docs/" target="_blank" rel="noreferrer">
              Docs
            </a>
          </Button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-3" aria-label="Dashboard">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <p className="px-3 pb-2 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                {section.label}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/50',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-xs'
                          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                      )
                    }
                  >
                    <item.icon className="size-4 shrink-0" />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-auto shrink-0 p-3">
          <div className="rounded-lg border border-sidebar-border bg-background/70 p-3.5 dark:bg-background/40">
            <p className="flex items-center gap-2 text-xs font-semibold">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              Managed by AnyOAuth
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Sessions live in an encrypted HttpOnly cookie — there is no session table to run.
            </p>
            <a
              href="https://anyoauth.com/docs/"
              target="_blank"
              rel="noreferrer"
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline"
            >
              Read the docs
              <ExternalLink className="size-3" />
            </a>
          </div>
        </div>
      </aside>

      <div className="relative z-10 flex min-h-svh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:gap-3 sm:px-6 lg:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu />
          </Button>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Workspace</p>
            <p className="truncate text-sm font-semibold leading-tight">{title}</p>
          </div>

          <div className="hidden items-center gap-1.5 sm:flex">
            <Button variant="outline" size="sm" asChild>
              <a href="https://anyoauth.com" target="_blank" rel="noreferrer">
                AnyOAuth
                <ExternalLink />
              </a>
            </Button>
            <Button size="sm" asChild>
              <a href="https://anyoauth.com/docs/" target="_blank" rel="noreferrer">
                Docs
              </a>
            </Button>
          </div>

          <ThemeToggle />

          <div className="hidden h-6 w-px bg-border sm:block" />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:rounded-md sm:pr-1.5"
                aria-label="Account menu"
              >
                <UserAvatar name={name} src={profile.avatarUrl} className="size-8" />
                <span className="hidden max-w-36 truncate text-sm font-medium sm:inline">{name}</span>
                <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="font-normal">
                <div className="flex items-center gap-2.5">
                  <UserAvatar name={name} src={profile.avatarUrl} className="size-8" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {profile.email ?? handle}
                    </p>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/dashboard/settings">
                  <Settings />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href="https://anyoauth.com/docs/" target="_blank" rel="noreferrer">
                  <ExternalLink />
                  AnyOAuth docs
                </a>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => void handleSignOut()}>
                <LogOut />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 lg:gap-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
