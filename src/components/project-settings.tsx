import * as React from 'react';
import { CircleCheck, LoaderCircle, Trash2 } from 'lucide-react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import type { ProjectRecord } from '@/lib/types';

interface ProjectSettingsProps {
  project: ProjectRecord;
  onSaved: (project: ProjectRecord) => void;
  onDeleted: () => void;
}

export function ProjectSettings({ project, onSaved, onDeleted }: ProjectSettingsProps) {
  const [name, setName] = React.useState(project.name);
  const [description, setDescription] = React.useState(project.description);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState('');
  const [saved, setSaved] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  React.useEffect(() => {
    setName(project.name);
    setDescription(project.description);
  }, [project.id, project.name, project.description]);

  React.useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 3000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    setSaved(false);
    try {
      const data = await api<{ project: ProjectRecord }>(`/api/projects/${project.id}`, {
        method: 'PATCH',
        body: { name, description },
      });
      onSaved(data.project);
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the project.');
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    await api(`/api/projects/${project.id}`, { method: 'DELETE' });
    setConfirmOpen(false);
    onDeleted();
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Project settings</CardTitle>
          <CardDescription>Rename this project or update its description.</CardDescription>
        </CardHeader>
        <form id="project-settings-form" onSubmit={handleSave}>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="settings-project-name">Name</Label>
              <Input
                id="settings-project-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setSaved(false);
                }}
                maxLength={80}
                required
                autoComplete="off"
                disabled={pending}
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="settings-project-description">Description</Label>
                <span className="text-xs text-muted-foreground tabular-nums">{description.length}/500</span>
              </div>
              <Textarea
                id="settings-project-description"
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setSaved(false);
                }}
                placeholder="What this project is for."
                maxLength={500}
                rows={3}
                disabled={pending}
              />
            </div>
            {error ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}
          </CardContent>
        </form>
        <CardFooter className="justify-between gap-3 border-t">
          <p className="flex min-h-5 items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400" role="status">
            {saved ? (
              <>
                <CircleCheck className="size-4" />
                Saved
              </>
            ) : null}
          </p>
          <Button type="submit" form="project-settings-form" disabled={pending}>
            {pending ? <LoaderCircle className="animate-spin" /> : null}
            {pending ? 'Saving…' : 'Save changes'}
          </Button>
        </CardFooter>
      </Card>

      <Card className="gap-4 border-destructive/30">
        <CardHeader>
          <CardTitle className="text-base text-destructive">Danger zone</CardTitle>
          <CardDescription>
            Deleting this project permanently removes it and all of its API keys. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Deleting <span className="font-medium text-foreground">{project.name}</span> frees its slug and
            revokes every key.
          </p>
          <Button type="button" variant="destructive" onClick={() => setConfirmOpen(true)}>
            <Trash2 />
            Delete project
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete project?"
        description={
          <>
            This permanently deletes{' '}
            <span className="font-medium text-foreground">{project.name}</span> and its API keys. This action
            cannot be undone.
          </>
        }
        confirmLabel="Delete project"
        onConfirm={handleDelete}
      />
    </>
  );
}
