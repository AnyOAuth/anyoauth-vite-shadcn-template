import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, CircleAlert, LogOut, ShieldCheck } from 'lucide-react';

import { useAuth } from '@/components/auth-provider';
import { PageHeader } from '@/components/page-header';
import { UserAvatar } from '@/components/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatDate, formatDateTime, personName } from '@/lib/format';

function DetailItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1.5 text-sm break-words">{children}</dd>
    </div>
  );
}

export function SettingsPage() {
  const { profile, user, signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = React.useState(false);

  if (!profile) return null;
  const name = personName(profile);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Account"
        description="Your AnyOAuth profile and the session behind this dashboard."
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <UserAvatar name={name} src={profile.avatarUrl} className="size-14 text-base" />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold tracking-tight">{name}</h2>
              <p className="truncate text-sm text-muted-foreground">
                {profile.email ?? 'No email returned by the provider'}
                {profile.username ? ` · @${profile.username}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {profile.provider}
            </Badge>
            {profile.emailVerified ? (
              <Badge variant="success">
                <BadgeCheck />
                Verified email
              </Badge>
            ) : (
              <Badge variant="secondary">
                <CircleAlert />
                Email unverified
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
          <CardDescription>
            Returned by AnyOAuth on every request and mirrored into the D1 <code className="font-mono text-xs">users</code>{' '}
            table on login.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            <DetailItem label="Provider">
              <Badge variant="outline" className="capitalize">
                {profile.provider}
              </Badge>
            </DetailItem>
            <DetailItem label="Email verified">{profile.emailVerified ? 'Yes' : 'No'}</DetailItem>
            <DetailItem label="Member since">{formatDate(user?.createdAt)}</DetailItem>
            <DetailItem label="Last sign-in">{formatDateTime(user?.lastSeenAt)}</DetailItem>
            <DetailItem label="Sign-in count">{user?.loginCount ?? '—'}</DetailItem>
            <DetailItem label="User record">
              <span className="font-mono text-xs break-all">{user?.id ?? '—'}</span>
            </DetailItem>
            <DetailItem label="AnyOAuth subject">
              <span className="font-mono text-xs break-all">{profile.subject}</span>
            </DetailItem>
            <DetailItem label="Provider subject">
              <span className="font-mono text-xs break-all">{profile.providerSubject}</span>
            </DetailItem>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
            Session
          </CardTitle>
          <CardDescription>How this app stays signed in without a session table.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            This app uses the managed AnyOAuth session: an encrypted, authenticated HttpOnly cookie bound to
            the project, origin and auth path, with <code className="font-mono text-xs text-foreground">SameSite=Lax</code>.
            The Worker reads and verifies it on every <code className="font-mono text-xs text-foreground">/api/*</code>{' '}
            request, and maps each profile to a row in D1 by <code className="font-mono text-xs text-foreground">profile.subject</code>{' '}
            — never by email.
          </p>
          <Separator />
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
            <DetailItem label="Storage">Encrypted cookie (no session store)</DetailItem>
            <DetailItem label="Mount point">
              <span className="font-mono text-xs">/api/auth</span>
            </DetailItem>
            <DetailItem label="Sign out">Clears the session cookie</DetailItem>
          </dl>
        </CardContent>
        <CardFooter className="justify-between gap-3 border-t">
          <p className="text-sm text-muted-foreground">Signing out ends this browser session.</p>
          <Button variant="outline" onClick={() => void handleSignOut()} disabled={signingOut}>
            <LogOut />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </Button>
        </CardFooter>
      </Card>
    </>
  );
}
