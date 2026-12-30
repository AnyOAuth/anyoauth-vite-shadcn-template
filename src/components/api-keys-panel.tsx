import * as React from 'react';
import { Check, Copy, KeyRound, LoaderCircle, Plus, Trash2 } from 'lucide-react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { ApiKeyRecord } from '@/lib/types';
import { cn } from '@/lib/utils';

interface ApiKeysPanelProps {
  projectId: string;
  keys: ApiKeyRecord[];
  onKeysChange: React.Dispatch<React.SetStateAction<ApiKeyRecord[]>>;
}

export function ApiKeysPanel({ projectId, keys, onKeysChange }: ApiKeysPanelProps) {
  const [name, setName] = React.useState('');
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState('');
  const [secret, setSecret] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [revokeTarget, setRevokeTarget] = React.useState<ApiKeyRecord | null>(null);

  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function createKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    setSecret('');
    setCopied(false);
    try {
      const data = await api<{ apiKey: ApiKeyRecord; secret: string }>(`/api/projects/${projectId}/keys`, {
        method: 'POST',
        body: { name },
      });
      onKeysChange((current) => [data.apiKey, ...current]);
      setSecret(data.secret);
      setName('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create the API key.');
    } finally {
      setPending(false);
    }
  }

  async function revokeKey() {
    if (!revokeTarget) return;
    const keyId = revokeTarget.id;
    await api(`/api/projects/${projectId}/keys/${keyId}`, { method: 'DELETE' });
    const now = new Date().toISOString();
    onKeysChange((current) => current.map((key) => (key.id === keyId ? { ...key, revokedAt: now } : key)));
    setRevokeTarget(null);
  }

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const activeCount = keys.filter((key) => !key.revokedAt).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle className="text-base">API keys</CardTitle>
            <CardDescription>
              Keys authenticate requests for this project. Only a SHA-256 hash is stored — a new key is
              shown once, right after you create it.
            </CardDescription>
          </div>
          <Badge variant="secondary" className="shrink-0">
            {activeCount} active
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={createKey}>
          <div className="grid flex-1 gap-2">
            <Label htmlFor="new-key-name">New key name</Label>
            <Input
              id="new-key-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Production"
              maxLength={60}
              autoComplete="off"
              disabled={pending}
            />
          </div>
          <Button type="submit" disabled={pending} className="sm:w-auto">
            {pending ? <LoaderCircle className="animate-spin" /> : <Plus />}
            {pending ? 'Creating…' : 'Create key'}
          </Button>
        </form>

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        {secret ? (
          <div className="mt-4 rounded-lg border border-emerald-600/25 bg-emerald-500/[0.07] p-4 dark:border-emerald-400/25 dark:bg-emerald-400/[0.07]">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <KeyRound className="size-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                    Copy this key now. It will not be shown again.
                  </p>
                  <p className="text-xs leading-relaxed text-emerald-800/75 dark:text-emerald-200/70">
                    The raw key is not stored anywhere on the server, so this is the only time it can be read.
                  </p>
                </div>
                <code className="block rounded-md border border-emerald-600/20 bg-background/80 px-3 py-2 font-mono text-xs break-all text-foreground select-all">
                  {secret}
                </code>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => void copySecret()}>
                    {copied ? <Check /> : <Copy />}
                    {copied ? 'Copied' : 'Copy key'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-emerald-800 hover:bg-emerald-500/10 hover:text-emerald-900 dark:text-emerald-200 dark:hover:bg-emerald-400/10 dark:hover:text-emerald-100"
                    onClick={() => setSecret('')}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-6">
          {keys.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center">
              <KeyRound className="size-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">No API keys yet</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Create a key above to authenticate requests for this project.
                </p>
              </div>
            </div>
          ) : (
            <ul className="divide-y rounded-lg border">
              {keys.map((key) => {
                const active = !key.revokedAt;
                return (
                  <li
                    key={key.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'text-sm font-medium',
                            !active && 'text-muted-foreground line-through decoration-muted-foreground/50',
                          )}
                        >
                          {key.name}
                        </span>
                        {active ? (
                          <Badge variant="success">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Revoked</Badge>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        <span className="font-mono text-foreground/80">{key.prefix}…</span> · Created{' '}
                        {formatDate(key.createdAt)} · Last used {key.lastUsedAt ? formatDate(key.lastUsedAt) : 'never'}
                        {key.revokedAt ? ` · Revoked ${formatDate(key.revokedAt)}` : ''}
                      </p>
                    </div>
                    {active ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-fit shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setRevokeTarget(key)}
                      >
                        <Trash2 />
                        Revoke
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>

      <ConfirmDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title="Revoke API key?"
        description={
          <>
            Revoking{' '}
            <span className="font-medium text-foreground">{revokeTarget?.name ?? 'this key'}</span> cannot be
            undone. Requests using this key will be rejected immediately.
          </>
        }
        confirmLabel="Revoke key"
        onConfirm={revokeKey}
      />
    </Card>
  );
}
