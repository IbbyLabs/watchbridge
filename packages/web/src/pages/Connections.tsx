import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api.ts';
import {
  PROVIDER_LABEL,
  type Connection,
  type ProviderId,
  type ProviderStatus,
} from '../lib/types.ts';
import { Button, Card, Field, Input, Modal, Notice, Pill, Skeleton, Spinner } from '../components/ui.tsx';
import { IconCheck, IconTrash } from '../components/icons.tsx';

const DESCRIPTIONS: Record<ProviderId, string> = {
  trakt: 'Watch history, ratings and progress.',
  simkl: 'History and lists (progress limited).',
  pmdb: 'History, resume points and lists.',
  mdblist: 'History, resume points, ratings and watchlist.',
  stremio: 'Watch history. Read-only: Stremio is a source, never a target.',
};

export function Connections() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [linking, setLinking] = useState<ProviderId | null>(null);
  const [params, setParams] = useSearchParams();
  const connectedParam = params.get('connected');
  const errorParam = params.get('error');

  const connectRedirect = async (provider: ProviderId) => {
    const { url } = await api.get<{ url: string }>(`/api/connections/${provider}/authorize`);
    window.location.href = url;
  };

  const clearBanner = () => {
    params.delete('connected');
    params.delete('error');
    setParams(params, { replace: true });
  };

  const load = async () => {
    const [conns, provs] = await Promise.all([
      api.get<Connection[]>('/api/connections'),
      api.get<ProviderStatus[]>('/api/connections/providers'),
    ]);
    setConnections(conns);
    setProviders(provs);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const connected = (p: ProviderId) => connections.find((c) => c.provider === p);

  const disconnect = async (id: string) => {
    await api.del(`/api/connections/${id}`);
    void load();
  };

  return (
    <div className="page-stack">
      <header className="page-head">
        <div>
          <h1>Connections</h1>
          <p>Link the accounts you want to sync between.</p>
        </div>
      </header>

      {connectedParam && (
        <Notice
          tone="up"
          role="status"
          actions={
            <button type="button" onClick={clearBanner}>
              Dismiss
            </button>
          }
        >
          <p>Connected {PROVIDER_LABEL[connectedParam as ProviderId] ?? connectedParam}.</p>
        </Notice>
      )}
      {errorParam && (
        <Notice
          tone="down"
          role="alert"
          actions={
            <button type="button" onClick={clearBanner}>
              Dismiss
            </button>
          }
        >
          <p>
            Couldn’t connect {PROVIDER_LABEL[errorParam as ProviderId] ?? errorParam}. Please try
            again.
          </p>
        </Notice>
      )}

      {loading ? (
        <Skeleton rows={4} label="Loading connections" />
      ) : (
        <div className="card-list">
          {providers.map(({ provider, configured, redirect }) => {
            const conn = connected(provider);
            return (
              <Card key={provider} className="provider">
                <div className="provider-text">
                  <div className="provider-title">
                    <h2>{PROVIDER_LABEL[provider]}</h2>
                    {conn &&
                      (conn.status === 'active' ? (
                        <Pill tone="success">
                          <IconCheck /> {conn.label ?? 'Connected'}
                        </Pill>
                      ) : (
                        <Pill tone="danger">Reconnect needed</Pill>
                      ))}
                    {!configured && !isKeyProvider(provider) && (
                      <Pill tone="neutral">Not configured</Pill>
                    )}
                  </div>
                  <p>
                    {conn && conn.status !== 'active'
                      ? `${PROVIDER_LABEL[provider]} is no longer accepting this sign-in. Syncs using it will keep failing until you connect again.`
                      : DESCRIPTIONS[provider]}
                  </p>
                </div>
                {conn ? (
                  <div className="provider-acts">
                    {conn.status !== 'active' && !isKeyProvider(provider) && (
                      <Button
                        variant="secondary"
                        onClick={() => (redirect ? connectRedirect(provider) : setLinking(provider))}
                      >
                        Reconnect
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      onClick={() => disconnect(conn.id)}
                      aria-label={`Disconnect ${PROVIDER_LABEL[provider]}`}
                    >
                      <IconTrash /> Disconnect
                    </Button>
                  </div>
                ) : !isKeyProvider(provider) && redirect ? (
                  <div className="provider-acts">
                    <Button variant="secondary" onClick={() => connectRedirect(provider)}>
                      Connect
                    </Button>
                    <button type="button" onClick={() => setLinking(provider)} className="text-btn">
                      Use a Code Instead
                    </button>
                  </div>
                ) : (
                  <div className="provider-acts">
                    <Button
                      variant="secondary"
                      disabled={!configured}
                      onClick={() => setLinking(provider)}
                    >
                      Connect
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {linking === 'trakt' && (
        <DeviceModal
          title="Connect Trakt"
          start={() =>
            api
              .post<{
                userCode: string;
                verificationUrl: string;
                deviceCode: string;
                interval: number;
              }>('/api/connections/trakt/device')
              .then((r) => ({
                userCode: r.userCode,
                url: r.verificationUrl,
                pollToken: r.deviceCode,
                interval: r.interval,
              }))
          }
          poll={(t) =>
            api
              .post<{ status: string }>('/api/connections/trakt/device/poll', { deviceCode: t })
              .then((r) => r.status)
          }
          onClose={() => setLinking(null)}
          onDone={() => {
            setLinking(null);
            void load();
          }}
        />
      )}
      {linking === 'simkl' && (
        <DeviceModal
          title="Connect Simkl"
          start={() =>
            api
              .post<{ userCode: string; verificationUrl: string; interval: number }>(
                '/api/connections/simkl/pin',
              )
              .then((r) => ({
                userCode: r.userCode,
                url: r.verificationUrl,
                pollToken: r.userCode,
                interval: r.interval,
              }))
          }
          poll={(t) =>
            api
              .post<{ status: string }>('/api/connections/simkl/pin/poll', { userCode: t })
              .then((r) => r.status)
          }
          onClose={() => setLinking(null)}
          onDone={() => {
            setLinking(null);
            void load();
          }}
        />
      )}
      {linking === 'stremio' && (
        <DeviceModal
          title="Connect Stremio"
          start={() =>
            api
              .post<{ userCode: string; verificationUrl: string; interval: number }>(
                '/api/connections/stremio/link',
              )
              .then((r) => ({
                userCode: r.userCode,
                url: r.verificationUrl,
                pollToken: r.userCode,
                interval: r.interval,
              }))
          }
          poll={(t) =>
            api
              .post<{ status: string }>('/api/connections/stremio/link/poll', { code: t })
              .then((r) => r.status)
          }
          onClose={() => setLinking(null)}
          onDone={() => {
            setLinking(null);
            void load();
          }}
        />
      )}
      {(linking === 'pmdb' || linking === 'mdblist') && (
        <ApiKeyModal
          provider={linking}
          onClose={() => setLinking(null)}
          onDone={() => {
            setLinking(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

interface StartResult {
  userCode: string;
  url: string;
  pollToken: string;
  interval: number;
}

function DeviceModal({
  title,
  start,
  poll,
  onClose,
  onDone,
}: {
  title: string;
  start: () => Promise<StartResult>;
  poll: (token: string) => Promise<string>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [state, setState] = useState<StartResult | null>(null);
  const [status, setStatus] = useState<'starting' | 'waiting' | 'error'>('starting');
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => {
    let active = true;
    start()
      .then((s) => {
        if (!active) return;
        setState(s);
        setStatus('waiting');
        timer.current = setInterval(
          async () => {
            try {
              const st = await poll(s.pollToken);
              if (st === 'connected') {
                clearInterval(timer.current);
                onDone();
              } else if (st === 'expired' || st === 'denied') {
                clearInterval(timer.current);
                setStatus('error');
              }
            } catch {
              /* keep polling */
            }
          },
          Math.max(3, s.interval) * 1000,
        );
      })
      .catch(() => setStatus('error'));
    return () => {
      active = false;
      clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal title={title} onClose={onClose}>
      {status === 'starting' && (
        <div className="stack-tight" role="status" aria-live="polite" aria-busy="true">
          <span className="sk-block" style={{ height: 14, width: '70%' }} />
          <span className="sk-block" style={{ height: 14, width: '45%' }} />
          <span className="sk-block sk-code" />
          <span className="sr">Preparing…</span>
        </div>
      )}
      {status === 'error' && (
        <Notice tone="down" role="alert">
          <p>Couldn’t link the account. Please try again.</p>
        </Notice>
      )}
      {state && status === 'waiting' && (
        <div className="stack">
          <ol className="steps">
            <li>
              1. Open{' '}
              <a href={state.url} target="_blank" rel="noreferrer" className="text-link">
                {state.url.replace('https://', '')}
              </a>
            </li>
            <li>2. Enter this code:</li>
          </ol>
          <div className="device-code tnum">{state.userCode}</div>
          <div className="busy-line">
            <Spinner /> Waiting for you to authorize…
          </div>
        </div>
      )}
    </Modal>
  );
}

type KeyProvider = 'pmdb' | 'mdblist';

const isKeyProvider = (provider: ProviderId): provider is KeyProvider =>
  provider === 'pmdb' || provider === 'mdblist';

const KEY_PROVIDERS: Record<KeyProvider, { title: string; hint: string; placeholder: string }> = {
  pmdb: {
    title: 'Connect PublicMetaDB',
    hint: 'Create one in PublicMetaDB under Settings → API.',
    placeholder: 'pm-…',
  },
  mdblist: {
    title: 'Connect MDBList',
    hint: 'Find your API key at mdblist.com/preferences.',
    placeholder: 'Your MDBList API key',
  },
};

function ApiKeyModal({
  provider,
  onClose,
  onDone,
}: {
  provider: KeyProvider;
  onClose: () => void;
  onDone: () => void;
}) {
  const [apiKey, setApiKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const meta = KEY_PROVIDERS[provider];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.post(`/api/connections/${provider}`, { apiKey });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not validate the key');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={meta.title} onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <Field label="API key" hint={meta.hint} error={error ?? undefined}>
          <Input
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={meta.placeholder}
            autoFocus
          />
        </Field>
        <div className="btn-row end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            Connect
          </Button>
        </div>
      </form>
    </Modal>
  );
}
