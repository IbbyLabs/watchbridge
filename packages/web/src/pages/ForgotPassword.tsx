import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.ts';
import { AuthShell } from './AuthShell.tsx';
import { Button, Field, Input, Notice } from '../components/ui.tsx';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // The endpoint always responds the same way, so treat any completion as sent.
    try {
      await api.post('/api/auth/password/forgot', { email });
    } finally {
      setSent(true);
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset Password" subtitle="We'll email you a link to set a new one.">
      {sent ? (
        <div className="stack">
          <Notice tone="up" role="status">
            <p>
              If an account exists for {email || 'that address'}, a reset link is on its way. It expires
              in 1 hour.
            </p>
          </Notice>
          <p className="auth-alt">
            <Link to="/login" className="text-link">
              Back to Sign In
            </Link>
          </p>
        </div>
      ) : (
        <div className="stack">
          <form onSubmit={submit} className="stack">
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </Field>
            <Button type="submit" loading={loading} className="btn-block">
              Send Reset Link
            </Button>
          </form>
          <p className="auth-alt">
            Remembered it?{' '}
            <Link to="/login" className="text-link">
              Sign in
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
