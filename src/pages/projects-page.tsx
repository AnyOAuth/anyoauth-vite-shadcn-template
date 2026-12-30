import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Ellipsis, FolderKanban, FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { ProjectDialog } from '@/components/project-dialog';
import { PageHeader } from '@/components/page-header';
import { ErrorPanel, TableSkeleton } from '@/components/loading-states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { formatDate, formatDateTime } from '@/lib/format';
import type { ProjectRecord } from '@/lib/types';

type DialogState = { mode: 'create' } | { mode: 'edit'; project: ProjectRecord } | null;

export function ProjectsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = React.useState<ProjectRecord[] | null>(null);
  const [error, setError] = React.useState('');
  const [reloadKey, setReloadKey] = React.useState(0);
  const [dialog, setDialog] = React.useState<DialogState>(() =>
    searchParams.get('new') === '1' ? { mode: 'create' } : null,
  );
  const [deleteTarget, setDeleteTarget] = React.useState<ProjectRecord | null>(null);

  React.useEffect(() => {
    const controller = new AbortController();
    setError('');
    api<{ projects: ProjectRecord[] }>('/api/projects', { signal: controller.signal })
      .then((data) => setProjects(data.projects))
      .catch((caught) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : 'Could not load projects.');
      });
    return () => controller.abort();
  }, [reloadKey]);

  // Drop the ?new=1 flag once the create dialog is closed. Done in an effect (not inside the
  // close handler) so it can never race the navigate() to the newly created project.
  React.useEffect(() => {
    if (dialog !== null || !searchParams.has('new')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    setSearchParams(next, { replace: true });
  }, [dialog, searchParams, setSearchParams]);

  function closeDialog() {
    setDialog(null);
  }

  function handleSaved(project: ProjectRecord) {
    if (dialog?.mode === 'edit') {
      setProjects((current) => (current ? current.map((item) => (item.id === project.id ? project : item)) : current));
    } else {
      navigate(`/dashboard/projects/${project.id}`);
    }
  }

  async function deleteProject() {
    if (!deleteTarget) return;
    const projectId = deleteTarget.id;
    await api(`/api/projects/${projectId}`, { method: 'DELETE' });
    setProjects((current) => (current ? current.filter((item) => item.id !== projectId) : current));
    setDeleteTarget(null);
  }

  const loading = projects === null && !error;
  const count = projects?.length ?? 0;

  return (
    <>
      <PageHeader
        eyebrow="Projects"
        title="Projects"
        description="Projects owned by your account. Each project has its own API keys and a unique slug."
        actions={
          <Button onClick={() => setDialog({ mode: 'create' })}>
            <Plus />
            New project
          </Button>
        }
      />

      {error ? <ErrorPanel message={error} onRetry={() => setReloadKey((key) => key + 1)} /> : null}

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle className="text-base">Your projects</CardTitle>
              <CardDescription>Select a project to manage its API keys and settings.</CardDescription>
            </div>
            <Badge variant="secondary" className="shrink-0">
              {loading ? '…' : `${count} ${count === 1 ? 'project' : 'projects'}`}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="px-0">
          {loading ? (
            <TableSkeleton rows={4} />
          ) : projects && projects.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Project</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>API keys</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="pr-6 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/50 text-muted-foreground">
                          <FolderKanban className="size-4" />
                        </span>
                        <div className="min-w-0 max-w-md">
                          <Link
                            to={`/dashboard/projects/${project.id}`}
                            className="block truncate text-sm font-medium underline-offset-4 hover:underline"
                          >
                            {project.name}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">
                            {project.description || 'No description'}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs text-muted-foreground">/{project.slug}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={project.activeApiKeys ? 'success' : 'secondary'}>
                        {project.activeApiKeys ?? 0} active
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground" title={formatDateTime(project.updatedAt)}>
                      {formatDate(project.updatedAt)}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${project.name}`}>
                            <Ellipsis />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem asChild>
                            <Link to={`/dashboard/projects/${project.id}`}>
                              <FolderKanban />
                              Open project
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setDialog({ mode: 'edit', project })}>
                            <Pencil />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => setDeleteTarget(project)}>
                            <Trash2 />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="px-6 py-6">
              <EmptyState
                icon={FolderPlus}
                title="No projects yet"
                description="Create your first project to organize API keys. You can rename or delete it at any time."
                action={
                  <Button size="sm" onClick={() => setDialog({ mode: 'create' })}>
                    <Plus />
                    Create your first project
                  </Button>
                }
              />
            </div>
          )}
        </CardContent>
      </Card>

      <ProjectDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
        project={dialog?.mode === 'edit' ? dialog.project : null}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete project?"
        description={
          <>
            This permanently deletes{' '}
            <span className="font-medium text-foreground">{deleteTarget?.name ?? 'this project'}</span> and its
            API keys. This action cannot be undone.
          </>
        }
        confirmLabel="Delete project"
        onConfirm={deleteProject}
      />
    </>
  );
}
