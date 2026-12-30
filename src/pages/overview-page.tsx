import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FolderKanban, FolderPlus, KeyRound, Layers, Plus, Users } from 'lucide-react';

import { useAuth } from '@/components/auth-provider';
import { EmptyState } from '@/components/empty-state';
import { ErrorPanel, TableSkeleton } from '@/components/loading-states';
import { PageHeader } from '@/components/page-header';
import { UserAvatar } from '@/components/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { formatDate, formatDateTime, personName } from '@/lib/format';
import type { OverviewStats, ProjectRecord, UserRecord } from '@/lib/types';

interface OverviewData {
  stats: OverviewStats;
  recentUsers: UserRecord[];
}

export function OverviewPage() {
  const { profile } = useAuth();
  const [overview, setOverview] = React.useState<OverviewData | null>(null);
  const [projects, setProjects] = React.useState<ProjectRecord[] | null>(null);
  const [error, setError] = React.useState('');
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    setError('');
    Promise.all([
      api<OverviewData>('/api/overview', { signal: controller.signal }),
      api<{ projects: ProjectRecord[] }>('/api/projects', { signal: controller.signal }),
    ])
      .then(([overviewData, projectData]) => {
        setOverview(overviewData);
        setProjects(projectData.projects);
      })
      .catch((caught) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : 'Could not load the overview.');
      });
    return () => controller.abort();
  }, [reloadKey]);

  const loading = overview === null && !error;
  const displayName = profile ? personName(profile).split(/\s+/)[0] : 'there';

  const stats: { label: string; value: number; hint: string; icon: typeof Users }[] = [
    { label: 'Total users', value: overview?.stats.users ?? 0, hint: 'Accounts created on first sign-in', icon: Users },
    { label: 'Total projects', value: overview?.stats.projects ?? 0, hint: 'Across the whole workspace', icon: FolderKanban },
    { label: 'Active API keys', value: overview?.stats.activeApiKeys ?? 0, hint: 'Keys that are not revoked', icon: KeyRound },
    { label: 'Your projects', value: projects?.length ?? 0, hint: 'Owned by your account', icon: Layers },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${displayName}`}
        description="A quick look at your workspace users, projects and API keys."
        actions={
          <Button asChild>
            <Link to="/dashboard/projects?new=1">
              <Plus />
              New project
            </Link>
          </Button>
        }
      />

      {error ? <ErrorPanel message={error} onRetry={() => setReloadKey((key) => key + 1)} /> : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Workspace stats">
        {stats.map((stat) => (
          <Card key={stat.label} className="gap-0 py-5">
            <div className="flex items-center justify-between gap-2 px-5">
              <span className="text-sm font-medium text-muted-foreground">{stat.label}</span>
              <span className="flex size-8 items-center justify-center rounded-lg border bg-muted/50 text-muted-foreground">
                <stat.icon className="size-4" />
              </span>
            </div>
            <div className="px-5">
              {loading ? (
                <Skeleton className="mt-3 h-8 w-16" />
              ) : (
                <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{stat.value}</p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">{stat.hint}</p>
            </div>
          </Card>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="gap-0 overflow-hidden py-0 lg:col-span-3">
          <CardHeader className="border-b py-5">
            <CardTitle className="text-base">Recent users</CardTitle>
            <CardDescription>The latest accounts created by AnyOAuth sign-in.</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/dashboard/users">
                  View all
                  <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0">
            {loading ? (
              <TableSkeleton rows={4} />
            ) : overview && overview.recentUsers.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-6">User</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead className="pr-6 text-right">Last seen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.recentUsers.map((user) => {
                    const name = personName(user);
                    return (
                      <TableRow key={user.id}>
                        <TableCell className="pl-6">
                          <div className="flex items-center gap-3">
                            <UserAvatar name={name} src={user.avatarUrl} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{name}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {user.email ?? (user.username ? `@${user.username}` : user.providerSubject)}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {user.provider}
                          </Badge>
                        </TableCell>
                        <TableCell className="pr-6 text-right text-muted-foreground" title={formatDateTime(user.lastSeenAt)}>
                          {formatDate(user.lastSeenAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="px-6 py-6">
                <EmptyState icon={Users} title="No users yet" description="Sign in to create the first account." />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="gap-0 py-0 lg:col-span-2">
          <CardHeader className="border-b py-5">
            <CardTitle className="text-base">Your projects</CardTitle>
            <CardDescription>Projects owned by your account.</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/dashboard/projects">
                  Manage
                  <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <div className="space-y-2" aria-hidden="true">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-[62px] w-full rounded-lg" />
                ))}
              </div>
            ) : projects && projects.length > 0 ? (
              <ul className="space-y-2">
                {projects.slice(0, 4).map((project) => (
                  <li key={project.id}>
                    <Link
                      to={`/dashboard/projects/${project.id}`}
                      className="group flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors outline-none hover:border-foreground/20 hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/50 text-muted-foreground">
                          <FolderKanban className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{project.name}</p>
                          <p className="truncate font-mono text-xs text-muted-foreground">/{project.slug}</p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {project.activeApiKeys ?? 0} {project.activeApiKeys === 1 ? 'key' : 'keys'}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={FolderPlus}
                title="No projects yet"
                description="Create a project to start issuing API keys."
                action={
                  <Button size="sm" asChild>
                    <Link to="/dashboard/projects?new=1">
                      <Plus />
                      Create project
                    </Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
