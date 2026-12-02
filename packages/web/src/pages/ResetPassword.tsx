import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api.ts';
import { AuthShell } from './AuthShell.tsx';
import { Button, Field, Input, Notice } from '../components/ui.tsx';

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();

  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!token) {
    return (
      <AuthShell title="Reset Password" subtitle="This link is missing its token.">
        <div className="stack">
          <Notice tone="down" role="alert">
            <p>Open the link from your reset email, or request a new one.</p>
          </Notice>
          <p className="auth-alt">
            <Link to="/forgot-password" className="text-link">
              Request a New Link
            </Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.post('/api/auth/password/reset', { token, newPassword: next });
      navigate('/login?reset=1');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Set a New Password" subtitle="Choose a new password for your account.">
      <form onSubmit={submit} className="stack">
        <Field label="New password" hint="At least 8 characters.">
          <Input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <Field label="Confirm new password" error={error ?? undefined}>
          <Input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <Button type="submit" loading={loading} className="btn-block">
          Update Password
        </Button>
      </form>
    </AuthShell>
  );
}
