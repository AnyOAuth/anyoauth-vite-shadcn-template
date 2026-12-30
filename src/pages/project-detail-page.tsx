import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FolderX, Pencil } from 'lucide-react';

import { ApiKeysPanel } from '@/components/api-keys-panel';
import { useAuth } from '@/components/auth-provider';
import { PageHeader } from '@/components/page-header';
import { ProjectDialog } from '@/components/project-dialog';
import { ProjectSettings } from '@/components/project-settings';
import { ErrorPanel } from '@/components/loading-states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';
import { formatDate, personName } from '@/lib/format';
import type { ApiKeyRecord, ProjectRecord } from '@/lib/types';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [project, setProject] = React.useState<ProjectRecord | null>(null);
  const [keys, setKeys] = React.useState<ApiKeyRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [notFound, setNotFound] = React.useState(false);
  const [error, setError] = React.useState('');
  const [reloadKey, setReloadKey] = React.useState(0);
  const [editOpen, setEditOpen] = React.useState(false);

  React.useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError('');
    api<{ project: ProjectRecord; apiKeys: ApiKeyRecord[] }>(`/api/projects/${id}`, { signal: controller.signal })
      .then((data) => {
        setProject(data.project);
        setKeys(data.apiKeys);
      })
      .catch((caught) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        if (caught instanceof ApiError && caught.status === 404) {
          setProject(null);
          setNotFound(true);
        } else {
          setError(caught instanceof Error ? caught.message : 'Could not load the project.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, reloadKey]);

  const backLink = (
    <Button variant="ghost" size="sm" className="-ml-2.5 w-fit text-muted-foreground" asChild>
      <Link to="/dashboard/projects">
        <ArrowLeft />
        All projects
      </Link>
    </Button>
  );

  if (loading) {
    return (
      <>
        {backLink}
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-56" />
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-72" />
          </CardHeader>
          <CardContent className="flex gap-3">
            <Skeleton className="h-9 flex-1" />
            <Skeleton className="h-9 w-28" />
          </CardContent>
        </Card>
      </>
    );
  }

  if (notFound || !project) {
    return (
      <>
        {backLink}
        <Card className="items-center px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-full border bg-muted/50 text-muted-foreground">
            <FolderX className="size-5" />
          </span>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight">Project not found</h1>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              This project does not exist, or it belongs to another account. Projects are only visible to
              the user who owns them.
            </p>
          </div>
          <div className="flex justify-center">
            <Button asChild>
              <Link to="/dashboard/projects">Back to projects</Link>
            </Button>
          </div>
        </Card>
      </>
    );
  }

  const activeKeys = keys.filter((key) => !key.revokedAt).length;
  const ownerName = profile ? personName(profile) : 'You';

  return (
    <>
      {backLink}

      <PageHeader
        eyebrow="Project"
        title={project.name}
        description={
          <>
            <span className="font-mono text-foreground/80">/{project.slug}</span> · Created{' '}
            {formatDate(project.createdAt)} · Updated {formatDate(project.updatedAt)}
          </>
        }
        actions={
          <>
            <Badge variant={activeKeys ? 'success' : 'secondary'}>
              {activeKeys} active {activeKeys === 1 ? 'key' : 'keys'}
            </Badge>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil />
              Edit project
            </Button>
          </>
        }
      />

      {error ? <ErrorPanel message={error} onRetry={() => setReloadKey((key) => key + 1)} /> : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Overview</CardTitle>
          <CardDescription>Identifiers and timestamps for this project.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.7fr)_repeat(3,minmax(0,1fr))]">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Project ID</dt>
              <dd className="mt-1.5 font-mono text-xs break-all">{project.id}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Owner</dt>
              <dd className="mt-1.5 text-sm font-medium">{ownerName}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Created</dt>
              <dd className="mt-1.5 text-sm">{formatDate(project.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Updated</dt>
              <dd className="mt-1.5 text-sm">{formatDate(project.updatedAt)}</dd>
            </div>
          </dl>
          {project.description ? (
            <>
              <Separator className="my-5" />
              <div>
                <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Description</p>
                <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{project.description}</p>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <ApiKeysPanel projectId={project.id} keys={keys} onKeysChange={setKeys} />

      <ProjectSettings
        project={project}
        onSaved={setProject}
        onDeleted={() => navigate('/dashboard/projects', { replace: true })}
      />

      <ProjectDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        project={project}
        onSaved={setProject}
      />
    </>
  );
}
