import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api.ts';
import { useSession } from '../lib/session.tsx';
import { Button, Field, Input, Notice } from '../components/ui.tsx';
import { IconLogout, IconTrash } from '../components/icons.tsx';
import { RepairWatchDates } from '../components/RepairWatchDates.tsx';

export function Settings() {
  const { user, setUser } = useSession();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const emailStatus = searchParams.get('email');

  const logout = async () => {
    await api.post('/api/auth/logout');
    setUser(null);
    navigate('/login');
  };

  return (
    <div className="page-stack">
      <header className="page-head">
        <div>
          <h1>Settings</h1>
        </div>
      </header>

      {emailStatus === '1' && (
        <Notice tone="up" role="status">
          <p>Email updated.</p>
        </Notice>
      )}
      {emailStatus === '0' && (
        <Notice tone="down" role="alert">
          <p>That email change link is invalid or expired.</p>
        </Notice>
      )}

      <section className="panel" aria-labelledby="account-h">
        <div className="panel-head">
          <h2 id="account-h">Account</h2>
        </div>
        <dl className="kv">
          <Row label="Email" value={user?.email ?? 'Not set'} />
          <Row label="Username" value={user?.username ?? 'Not set'} />
          {user?.isAdmin && <Row label="Role" value="Admin" />}
        </dl>
      </section>

      <ChangeEmail />

      <ChangePassword />

      <RepairWatchDates />

      <ExportData />

      <DeleteAccount />

      <div>
        <Button variant="secondary" onClick={logout}>
          <IconLogout /> Sign out
        </Button>
      </div>
    </div>
  );
}

function ExportData() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/account/export', { credentials: 'include' });
      if (!res.ok) throw new Error('failed');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `watchbridge-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Could not build the export. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="data-h">
      <div className="panel-head">
        <h2 id="data-h">Your data</h2>
      </div>
      <div className="panel-body">
        <div className="stack">
          <p className="muted">
            Download everything Watchbridge holds for you as one JSON file: your account, what is
            connected, how your syncs are set up, and what every run did. Provider sign-ins are left
            out, so the file cannot be used to reach your Trakt or Simkl account.
          </p>
          {error && (
            <Notice tone="down" role="alert">
              <p>{error}</p>
            </Notice>
          )}
          <div>
            <Button variant="secondary" loading={busy} onClick={download}>
              Download my data
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (next !== confirm) {
      setError('New passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.post('/api/auth/password/change', { currentPassword: current, newPassword: next });
      setDone(true);
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="password-h">
      <div className="panel-head">
        <h2 id="password-h">Change password</h2>
      </div>
      <div className="panel-body">
        <form onSubmit={submit} className="stack">
          <Field label="Current password">
            <Input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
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
          {done && (
            <Notice tone="up" role="status">
              <p>Password updated. Other devices have been signed out.</p>
            </Notice>
          )}
          <div>
            <Button type="submit" loading={loading}>
              Update password
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

function ChangeEmail() {
  const [next, setNext] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(false);
    setLoading(true);
    try {
      await api.post('/api/account/email', { password, email: next });
      setDone(true);
      setNext('');
      setPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="email-h">
      <div className="panel-head">
        <h2 id="email-h">Change email</h2>
      </div>
      <div className="panel-body">
        <form onSubmit={submit} className="stack">
          <Field label="New email">
            <Input
              type="email"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="email"
              required
            />
          </Field>
          <Field
            label="Current password"
            hint="Required to change your email."
            error={error ?? undefined}
          >
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
          {done && (
            <Notice tone="up" role="status">
              <p>Confirmation sent. Click the link in that email to finish.</p>
            </Notice>
          )}
          <div>
            <Button type="submit" loading={loading}>
              Change email
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

function DeleteAccount() {
  const { setUser } = useSession();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (confirm !== 'DELETE') {
      setError('Type DELETE to confirm');
      return;
    }
    setLoading(true);
    try {
      await api.del('/api/account', { password });
      setUser(null);
      navigate('/login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
      setLoading(false);
    }
  };

  return (
    <section className="panel danger-zone" aria-labelledby="delete-h">
      <div className="panel-head">
        <h2 id="delete-h">Delete account</h2>
      </div>
      <div className="panel-body">
        <form onSubmit={submit} className="stack">
          <p className="muted">
            This permanently removes your account, connections, syncs and history. There is no undo.
          </p>
          <Field label="Current password" error={error ?? undefined}>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
          <Field label="Type DELETE to confirm">
            <Input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
              required
            />
          </Field>
          <div>
            <Button type="submit" variant="danger" loading={loading}>
              <IconTrash /> Delete my account
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="kv-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
