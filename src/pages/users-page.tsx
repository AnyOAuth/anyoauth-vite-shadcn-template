import * as React from 'react';
import { BadgeCheck, Users } from 'lucide-react';

import { useAuth } from '@/components/auth-provider';
import { EmptyState } from '@/components/empty-state';
import { ErrorPanel, TableSkeleton } from '@/components/loading-states';
import { PageHeader } from '@/components/page-header';
import { UserAvatar } from '@/components/user-avatar';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import type { UserRecord } from '@/lib/types';

export function UsersPage() {
  const { profile } = useAuth();
  const [users, setUsers] = React.useState<UserRecord[] | null>(null);
  const [error, setError] = React.useState('');
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    setError('');
    api<{ users: UserRecord[] }>('/api/users', { signal: controller.signal })
      .then((data) => setUsers(data.users))
      .catch((caught) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : 'Could not load users.');
      });
    return () => controller.abort();
  }, [reloadKey]);

  const loading = users === null && !error;

  return (
    <>
      <PageHeader
        eyebrow="Users"
        title="Users"
        description="Accounts created automatically on their first AnyOAuth sign-in, keyed by profile subject."
      />

      {error ? <ErrorPanel message={error} onRetry={() => setReloadKey((key) => key + 1)} /> : null}

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle className="text-base">Directory</CardTitle>
              <CardDescription>Everyone who has signed in to this app.</CardDescription>
            </div>
            <Badge variant="secondary" className="shrink-0">
              {users ? `${users.length} ${users.length === 1 ? 'user' : 'users'}` : '…'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="px-0">
          {loading ? (
            <TableSkeleton rows={6} />
          ) : users && users.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">User</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Last seen</TableHead>
                  <TableHead className="pr-6 text-right">Logins</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const name = personName(user);
                  const isYou = user.subject === profile?.subject;
                  return (
                    <TableRow key={user.id}>
                      <TableCell className="pl-6">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={name} src={user.avatarUrl} />
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 text-sm font-medium">
                              <span className="truncate">{name}</span>
                              {isYou ? (
                                <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                                  You
                                </Badge>
                              ) : null}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {user.username ? `@${user.username}` : user.subject.slice(0, 22)}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {user.provider}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="max-w-56 truncate text-sm">{user.email ?? '—'}</span>
                          {user.emailVerified && user.email ? (
                            <BadgeCheck className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Email verified" />
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground" title={formatDateTime(user.createdAt)}>
                        {formatDate(user.createdAt)}
                      </TableCell>
                      <TableCell className="text-muted-foreground" title={formatDateTime(user.lastSeenAt)}>
                        {formatDate(user.lastSeenAt)}
                      </TableCell>
                      <TableCell className="pr-6 text-right tabular-nums">{user.loginCount}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="px-6 py-6">
              <EmptyState
                icon={Users}
                title="No users have signed in yet"
                description="The first successful AnyOAuth login creates a row in D1 automatically."
              />
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
