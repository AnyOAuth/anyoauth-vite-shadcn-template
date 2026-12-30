export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function initials(name: string | null | undefined): string {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return 'AO';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function personName(person: {
  name?: string | null;
  username?: string | null;
  email?: string | null;
}): string {
  return person.name ?? person.username ?? person.email ?? 'User';
}

/** Map AnyOAuth callback error codes (returned as ?auth_error=...) to readable copy. */
export function authErrorMessage(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case 'sign_in_failed':
      return 'Sign-in did not complete. Please try again.';
    case 'access_denied':
      return 'Access was denied by the provider. Choose an account and allow access to continue.';
    case 'provider_unavailable':
      return 'That sign-in provider is temporarily unavailable. Try the other provider or come back shortly.';
    case 'invalid_provider_response':
      return 'The provider returned an unexpected response. Please try again.';
    default:
      return `Sign-in failed (${code}). Please try again.`;
  }
}
