import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../lib/api.ts';
import { AuthShell } from './AuthShell.tsx';
import { Button, Field, Input, Notice } from '../components/ui.tsx';

export function Register() {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.post('/api/auth/register', { email, username: username || undefined, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setResent(false);
    try {
      await api.post('/api/auth/verify/resend', { email });
      setResent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setResending(false);
    }
  };

  if (done) {
    return (
      <AuthShell title="Check Your Email" subtitle={`We sent a verification link to ${email}.`}>
        <div className="stack">
          <Notice tone="up">
            <p>Click the link in that email to activate your account, then sign in.</p>
          </Notice>
          <Button variant="secondary" onClick={resend} loading={resending} className="btn-block">
            Resend Verification Email
          </Button>
          {resent && (
            <p role="status" className="status-line up">
              Sent. Check your inbox.
            </p>
          )}
          <p className="auth-alt">
            <Link to="/login" className="text-link">
              Back to Sign In
            </Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create Account" subtitle="Sync your watch history in a few clicks.">
      <div className="stack">
        <form onSubmit={submit} className="stack">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </Field>
          <Field label="Username" hint="Optional. You can sign in with either.">
            <Input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          </Field>
          <Field label="Password" hint="At least 8 characters." error={error ?? undefined}>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
          </Field>
          <Button type="submit" loading={loading} className="btn-block">
            Create Account
          </Button>
        </form>
        <p className="auth-alt">
          Already have an account?{' '}
          <Link to="/login" className="text-link">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
