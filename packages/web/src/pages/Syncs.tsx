import { useEffect, useMemo, useState } from 'react';
import { StatusStrip } from '../components/StatusStrip.tsx';
import { WatchDatesNotice } from '../components/WatchDatesNotice.tsx';
import { runOutcome, runsToItems, type RunItem } from '../lib/runStrip.ts';
import type { StripBucket, StripLabels } from '../kit/status-strip.js';
import { api } from '../lib/api.ts';
import {
  PROVIDER_LABEL,
  SOURCE_ONLY,
  type Connection,
  type DataType,
  type DataTypeReport,
  type ProviderId,
  type ReportedItem,
  type RunOutcome,
  type Sync,
  type SyncFilters,
  type SyncRun,
} from '../lib/types.ts';
import {
  Button,
  Card,
  Check,
  EmptyState,
  Field,
  Input,
  Modal,
  Notice,
  Pill,
  Select,
  Skeleton,
} from '../components/ui.tsx';
import {
  IconArrowRight,
  IconArrows,
  IconClock,
  IconPlus,
  IconTrash,
} from '../components/icons.tsx';

const PROVIDERS: ProviderId[] = ['trakt', 'simkl', 'pmdb', 'mdblist', 'stremio'];
const TARGETS = PROVIDERS.filter((p) => !SOURCE_ONLY.includes(p));
const DATA_TYPES: { id: DataType; label: string }[] = [
  { id: 'history', label: 'Watch History' },
  { id: 'progress', label: 'Playback Progress' },
  { id: 'ratings', label: 'Ratings' },
  { id: 'watchlist', label: 'Watchlist' },
];

export function Syncs() {
  const [syncs, setSyncs] = useState<Sync[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    const [s, c] = await Promise.all([
      api.get<Sync[]>('/api/syncs'),
      api.get<Connection[]>('/api/connections'),
    ]);
    setSyncs(s);
    setConnections(c);
    setLoading(false);
  };
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="page-stack">
      <header className="page-head">
        <div>
          <h1>Syncs</h1>
          <p>Move watch data between your connected accounts.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <IconPlus /> New Sync
        </Button>
      </header>

      <WatchDatesNotice />

      {loading ? (
        <Skeleton rows={3} label="Loading syncs" />
      ) : syncs.length === 0 ? (
        <EmptyState title="No Syncs Yet">
          Create a sync to keep history and progress in step between Trakt, Simkl and PublicMetaDB.
        </EmptyState>
      ) : (
        <div className="card-list">
          {syncs.map((s) => (
            <SyncCard key={s.id} sync={s} onChange={load} />
          ))}
        </div>
      )}

      {creating && (
        <CreateSyncModal
          connections={connections}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

function SyncCard({ sync, onChange }: { sync: Sync; onChange: () => void }) {
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [busy, setBusy] = useState<'preview' | 'run' | null>(null);
  const [runs, setRuns] = useState<SyncRun[] | null>(null);
  const [selectedRun, setSelectedRun] = useState<SyncRun | null>(null);
  const runItems = useMemo(() => (runs ? runsToItems(runs) : []), [runs]);
  const now = useNow();
  const nextAt = nextRunAt(sync);

  const act = async (mode: 'preview' | 'run') => {
    setBusy(mode);
    setOutcome(null);
    try {
      setOutcome(await api.post<RunOutcome>(`/api/syncs/${sync.id}/${mode}`));
      if (mode === 'run') {
        onChange();
        setRuns(null);
      }
    } finally {
      setBusy(null);
    }
  };

  const toggle = async () => {
    await api.patch(`/api/syncs/${sync.id}`, { enabled: !sync.enabled });
    onChange();
  };

  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const remove = async () => {
    setRemoving(true);
    try {
      await api.del(`/api/syncs/${sync.id}`);
      setConfirming(false);
      onChange();
    } finally {
      setRemoving(false);
    }
  };

  const loadRuns = async () => {
    setSelectedRun(null);
    setRuns(runs ? null : await api.get<SyncRun[]>(`/api/syncs/${sync.id}/runs`));
  };

  return (
    <Card className="sync">
      <div className="sync-head">
        <div className="sync-title">
          <h2>{sync.name}</h2>
          <span className="sync-route">
            {PROVIDER_LABEL[sync.source]}
            {sync.direction === 'two_way' ? <IconArrows /> : <IconArrowRight />}
            {PROVIDER_LABEL[sync.target]}
          </span>
        </div>
        <div className="sync-acts">
          <div className="seg onoff" role="group" aria-label={`Run ${sync.name} on schedule`}>
            <button type="button" aria-pressed={!sync.enabled} onClick={() => sync.enabled && void toggle()}>
              Off
            </button>
            <button type="button" aria-pressed={sync.enabled} onClick={() => !sync.enabled && void toggle()}>
              On
            </button>
          </div>
          <Button variant="secondary" loading={busy === 'preview'} onClick={() => act('preview')}>
            Preview
          </Button>
          <Button variant="secondary" loading={busy === 'run'} onClick={() => act('run')}>
            Run Now
          </Button>
        </div>
        <button
          type="button"
          className="icon-btn sync-del"
          onClick={() => setConfirming(true)}
          aria-label={`Delete ${sync.name}`}
          title="Delete sync"
        >
          <IconTrash />
        </button>
      </div>
      {confirming && (
        <Modal title={`Delete ${sync.name}?`} onClose={() => setConfirming(false)}>
          <div className="stack">
            <p>
              This deletes the sync and its run history. Nothing is removed from your connected accounts.
            </p>
            <div className="btn-row end">
              <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button type="button" variant="danger" loading={removing} onClick={() => void remove()}>
                <IconTrash /> Delete Sync
              </Button>
            </div>
          </div>
        </Modal>
      )}
      <div className="tag-row">
        {sync.dataTypes.map((d) => (
          <Pill key={d} tone="brand">
            {d}
          </Pill>
        ))}
        {sync.intervalMinutes && (
          <Pill tone="neutral">
            <IconClock /> every {formatInterval(sync.intervalMinutes)}
            {nextAt !== null && <span className="tag-quiet"> · next {formatNextRun(nextAt, now)}</span>}
          </Pill>
        )}
        {describeFilters(sync.filters) && <Pill tone="neutral">{describeFilters(sync.filters)}</Pill>}
        {sync.dataTypes.includes('ratings') && sync.ratingsAuthority && (
          <Pill tone="neutral">ratings from {PROVIDER_LABEL[sync.ratingsAuthority]}</Pill>
        )}
        {sync.propagateWatchlistRemovals && <Pill tone="neutral">watchlist removals on</Pill>}
        {sync.propagateHistoryRemovals && <Pill tone="neutral">history removals on</Pill>}
        {sync.stalled && <Pill tone="danger">Stalled: not running on schedule</Pill>}
        <LastRunPill sync={sync} now={now} />
      </div>

      {outcome && <OutcomeView outcome={outcome} />}

      <div className="sync-runs">
        <button type="button" onClick={loadRuns} className="text-btn">
          {runs ? 'Hide Run History' : 'Run History'}
        </button>
        {runs && runs.length > 0 && (
          <>
            <StatusStrip
              className="run-strip"
              items={runItems}
              label={`Runs of ${sync.name}, oldest left, newest right`}
              labels={RUN_STRIP_LABELS}
              onSelect={(bucket: StripBucket<RunItem> | null) => setSelectedRun(bucket ? bucket.worst.run : null)}
            />
            {selectedRun && <RunDetails run={selectedRun} />}
          </>
        )}
        {runs && (
          <ul className="run-list">
            {runs.length === 0 ? (
              <li className="quiet">No runs yet.</li>
            ) : (
              runs.map((r) => (
                <li key={r.id}>
                  <RunStatus status={r.status} />
                  <span className="run-status">{RUN_STATUS_LABEL[r.status] ?? r.status}</span>
                  <span className="tnum">{new Date(r.startedAt).toLocaleString()}</span>
                  <span className="quiet">· {r.trigger}</span>
                  {r.error && <span className="run-error">· {r.error}</span>}
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </Card>
  );
}

function OutcomeView({ outcome }: { outcome: RunOutcome }) {
  if (outcome.status === 'error') {
    return (
      <Notice tone="down" role="alert">
        <p>{outcome.error ?? 'Run failed'}</p>
      </Notice>
    );
  }
  const preview = outcome.reports[0]?.preview;
  return (
    <div role="status" aria-live="polite" className="outcome">
      {outcome.reports.map((rep, i) => (
        <div key={i}>
          <p className="outcome-route">
            {PROVIDER_LABEL[rep.source]} → {PROVIDER_LABEL[rep.target]}
          </p>
          <div className="tag-row">
            {rep.results.map((res) => (
              <Pill key={res.dataType} tone={res.added > 0 ? 'success' : 'neutral'}>
                {res.dataType}: {preview ? `${res.planned} to apply` : `+${res.added}`}
                {!preview && res.removed !== undefined && res.removed > 0 && ` · −${res.removed} removed`}
                {res.skippedPresent > 0 && ` · ${res.skippedPresent} already there`}
                {res.unmatched > 0 && ` · ${res.unmatched} unmatched`}
                {res.note && ` · ${res.note}`}
              </Pill>
            ))}
          </div>
          {rep.results.map((res) => (
            <SkippedItems key={`${res.dataType}-detail`} result={res} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Which items a run could not place, on request. The counts alone leave a user
 * with no way to tell whether one stubborn title is stuck or their whole library
 * is failing to match.
 */
function SkippedItems({ result }: { result: DataTypeReport }) {
  const [open, setOpen] = useState(false);
  const groups = [
    { label: 'no usable id', items: result.unmatchedItems ?? [], total: result.unmatched },
    { label: 'not found on the target', items: result.notFoundItems ?? [], total: result.notFound },
  ].filter((g) => g.items.length > 0);
  if (groups.length === 0) return null;

  return (
    <div className="skipped">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="text-btn">
        {open ? 'Hide' : 'Show'} What {result.dataType[0]!.toUpperCase() + result.dataType.slice(1)} Skipped
      </button>
      {open && (
        <div className="stack-tight">
          {groups.map((g) => (
            <div key={g.label}>
              <p className="quiet">
                {g.total} with {g.label}
                {g.total > g.items.length && ` (first ${g.items.length} shown)`}
              </p>
              <ul className="skipped-list">
                {g.items.map((item, i) => (
                  <li key={i}>
                    {describeItem(item)}
                    <span className="quiet">
                      {' · '}
                      {item.ids.length > 0 ? `ids: ${item.ids.join(', ')}` : 'no ids at all'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function describeItem(item: ReportedItem): string {
  const name = item.title ?? `Untitled ${item.kind}`;
  const year = item.year ? ` (${item.year})` : '';
  if (item.kind === 'episode' && item.season !== undefined) {
    const ep = item.number !== undefined ? `E${String(item.number).padStart(2, '0')}` : '';
    return `${name} S${String(item.season).padStart(2, '0')}${ep}`;
  }
  return `${name}${year}`;
}

/**
 * At-a-glance outcome of the last run. A sync that quietly stopped working is
 * the failure mode users notice last, so it belongs on the card, not behind the
 * run-history toggle.
 */
function LastRunPill({ sync, now }: { sync: Sync; now: number }) {
  if (!sync.lastRunAt) return <Pill tone="neutral">Never run</Pill>;
  const when = formatAgo(new Date(sync.lastRunAt).getTime(), now);
  if (sync.lastRunStatus === 'error') return <Pill tone="danger">Failed {when}</Pill>;
  if (sync.lastRunStatus === 'partial') return <Pill tone="danger">Partly failed {when}</Pill>;
  return <Pill tone="success">Ran {when}</Pill>;
}

/** Coarse relative time. Precision past "hours" is noise on a sync list. */
function formatAgo(at: number, now: number): string {
  const mins = Math.round((now - at) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

const RUN_STATUS_LABEL: Record<string, string> = {
  success: 'Succeeded',
  partial: 'Partly failed',
  error: 'Failed',
};

const RUN_STATE_LABEL: Record<string, string> = { UP: 'Succeeded', DEGRADED: 'Partly failed', DOWN: 'Failed', UNKNOWN: 'Unknown' };
const RUN_TIME = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const RUN_STRIP_LABELS: StripLabels<RunItem> = {
  range: (start) => RUN_TIME.format(start),
  state: (state) => RUN_STATE_LABEL[state] ?? state,
  count: (n) => (n === 1 ? '' : `${n} runs, worst shown`),
  value: () => '',
  summary: (items) => {
    const failed = items.filter((item) => item.state !== 'UP').length;
    return `${items.length} ${items.length === 1 ? 'run' : 'runs'}${failed ? ` · ${failed} with problems` : ''} · drag to pick one`;
  },
};

/** One run from the strip: when it ran, what started it, and what it did. */
function RunDetails({ run }: { run: SyncRun }) {
  const outcome = runOutcome(run);
  return (
    <div className="run-details" aria-live="polite">
      <p className="run-details-head">
        <RunStatus status={run.status} />
        <span className="run-status">{RUN_STATUS_LABEL[run.status] ?? run.status}</span>
        <span className="tnum">{new Date(run.startedAt).toLocaleString()}</span>
        <span className="quiet">· {run.trigger}</span>
      </p>
      {outcome ? <OutcomeView outcome={outcome} /> : <p className="quiet">No report was kept for this run.</p>}
    </div>
  );
}

function RunStatus({ status }: { status: string }) {
  const tone = status === 'success' ? 'up' : status === 'error' ? 'down' : 'warn';
  // Decorative: the outcome is spelled out in the text beside it, so color is
  // never the only thing carrying it.
  return <span className={`run-dot ${tone}`} aria-hidden />;
}

function CreateSyncModal({
  connections,
  onClose,
  onDone,
}: {
  connections: Connection[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState('');
  const [source, setSource] = useState<ProviderId>('trakt');
  const [target, setTarget] = useState<ProviderId>('pmdb');
  const [types, setTypes] = useState<DataType[]>(['history']);
  const [direction, setDirection] = useState<'one_way' | 'two_way'>('one_way');
  const [interval, setInterval] = useState('');
  const [syncMovies, setSyncMovies] = useState(true);
  const [syncShows, setSyncShows] = useState(true);
  const [syncSpecials, setSyncSpecials] = useState(true);
  const [ratingsAuthority, setRatingsAuthority] = useState<ProviderId | ''>('');
  const [propagateRemovals, setPropagateRemovals] = useState(false);
  const [propagateHistoryRemovals, setPropagateHistoryRemovals] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const connectedIds = new Set(connections.map((c) => c.provider));
  const sourceOnly = SOURCE_ONLY.includes(source);
  const ratingsOn = types.includes('ratings');
  // Two-way removals would delete an item just added on the other side.
  const canPropagateRemovals = types.includes('watchlist') && direction === 'one_way';
  const canPropagateHistoryRemovals = types.includes('history') && direction === 'one_way';

  const toggleType = (t: DataType) =>
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  /** Only send a filters object when it narrows the default (sync everything). */
  const buildFilters = () => {
    const f: SyncFilters = {};
    if (!syncMovies) f.movies = false;
    if (!syncShows) f.shows = false;
    if (!syncSpecials) f.excludeSpecials = true;
    return Object.keys(f).length > 0 ? f : null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (source === target) return setError('Source and target must be different');
    if (types.length === 0) return setError('Pick at least one data type');
    if (!syncMovies && !syncShows) return setError('Turning off both movies and shows syncs nothing');
    if (ratingsOn && ratingsAuthority !== source && ratingsAuthority !== target)
      return setError('Pick which side is the ratings authority');
    setLoading(true);
    setError(null);
    try {
      await api.post('/api/syncs', {
        name: name || `${PROVIDER_LABEL[source]} → ${PROVIDER_LABEL[target]}`,
        source,
        target,
        dataTypes: types,
        ratingsAuthority: ratingsOn ? ratingsAuthority : null,
        propagateWatchlistRemovals: canPropagateRemovals && propagateRemovals,
        propagateHistoryRemovals: canPropagateHistoryRemovals && propagateHistoryRemovals,
        direction,
        intervalMinutes: interval ? Number(interval) : null,
        filters: buildFilters(),
      });
      onDone();
    } catch {
      setError('Could not create the sync');
    } finally {
      setLoading(false);
    }
  };

  const providerOption = (p: ProviderId) => (
    <option key={p} value={p}>
      {PROVIDER_LABEL[p]}
      {connectedIds.has(p) ? '' : ' (not connected)'}
    </option>
  );

  return (
    <Modal title="New Sync" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <Field label="Name" hint="Optional.">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Trakt → PublicMetaDB"
          />
        </Field>
        <div className="field-pair">
          <Field label="From">
            <Select
              value={source}
              onChange={(e) => {
                const next = e.target.value as ProviderId;
                setSource(next);
                // A source-only provider supplies watch history and nothing else.
                if (SOURCE_ONLY.includes(next)) {
                  setTypes(['history']);
                  setDirection('one_way');
                }
              }}
            >
              {PROVIDERS.map(providerOption)}
            </Select>
          </Field>
          <Field label="To">
            <Select value={target} onChange={(e) => setTarget(e.target.value as ProviderId)}>
              {TARGETS.map(providerOption)}
            </Select>
          </Field>
        </div>
        <Field
          label="Data"
          group
          hint={sourceOnly ? `${PROVIDER_LABEL[source]} only supplies watch history.` : undefined}
        >
          <div className="chips form-chips">
            {DATA_TYPES.filter((d) => !sourceOnly || d.id === 'history').map((d) => (
              <ToggleChip key={d.id} pressed={types.includes(d.id)} onClick={() => toggleType(d.id)}>
                {d.label}
              </ToggleChip>
            ))}
          </div>
        </Field>
        {ratingsOn && (
          <Field
            label="Ratings authority"
            hint="Ratings can't be dated, so one side must win a disagreement. Its score is copied to the other."
          >
            <Select
              value={ratingsAuthority === source || ratingsAuthority === target ? ratingsAuthority : ''}
              onChange={(e) => setRatingsAuthority(e.target.value as ProviderId | '')}
            >
              <option value="" disabled>
                Choose a side…
              </option>
              <option value={source}>{PROVIDER_LABEL[source]} (source)</option>
              <option value={target}>{PROVIDER_LABEL[target]} (target)</option>
            </Select>
          </Field>
        )}
        {canPropagateRemovals && (
          <Field
            label="Watchlist removals"
            group
            hint="Off, an item taken off one watchlist stays on the other. On, Simkl also drops it from your history and clears its rating, because Simkl has no list-only removal."
          >
            <div className="panel">
              <Check checked={propagateRemovals} onChange={setPropagateRemovals}>
                Remove items from the target when the source drops them
              </Check>
            </div>
          </Field>
        )}
        {canPropagateHistoryRemovals && (
          <Field
            label="History removals"
            group
            hint="Off, a title deleted on the source stays watched on the target. On, whole titles the source removed are also removed from the target. Per-episode un-watching is not propagated."
          >
            <div className="panel">
              <Check checked={propagateHistoryRemovals} onChange={setPropagateHistoryRemovals}>
                Remove watched titles from the target when the source removes them
              </Check>
            </div>
          </Field>
        )}
        <div className="field-pair">
          <Field label="Direction">
            <Select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'one_way' | 'two_way')}
            >
              <option value="one_way">One-way</option>
              <option value="two_way" disabled={sourceOnly}>
                Two-way
              </option>
            </Select>
          </Field>
          <Field label="Every (minutes)" hint="Blank = manual only.">
            <Input
              type="number"
              min={15}
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
              placeholder="Manual"
            />
          </Field>
        </div>
        <Field
          label="Include"
          group
          hint="Everything is included by default. Switch anything off to narrow the sync."
        >
          <div className="chips form-chips">
            <ToggleChip pressed={syncMovies} onClick={() => setSyncMovies((v) => !v)}>
              Movies
            </ToggleChip>
            <ToggleChip pressed={syncShows} onClick={() => setSyncShows((v) => !v)}>
              Shows
            </ToggleChip>
            <ToggleChip pressed={syncSpecials} onClick={() => setSyncSpecials((v) => !v)}>
              Specials
            </ToggleChip>
          </div>
        </Field>
        {!syncMovies && !syncShows && (
          <Notice tone="down" role="alert">
            <p>Turning off both movies and shows syncs nothing.</p>
          </Notice>
        )}
        {error && (
          <Notice tone="down" role="alert">
            <p>{error}</p>
          </Notice>
        )}
        <div className="btn-row end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            Create Sync
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** A short human summary of a sync's scope, or null when it syncs everything. */
function describeFilters(filters: SyncFilters | null): string | null {
  if (!filters) return null;
  const parts: string[] = [];
  if (filters.movies === false) parts.push('no movies');
  if (filters.shows === false) parts.push('no shows');
  if (filters.excludeSpecials) parts.push('no specials');
  const excluded = filters.exclude?.length ?? 0;
  if (excluded > 0) parts.push(`${excluded} excluded`);
  return parts.length > 0 ? parts.join(', ') : null;
}

function ToggleChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function formatInterval(minutes: number): string {
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
}

/** A ticking clock so relative times stay current without a page refresh. */
function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** When the scheduler will next run this sync, or null if it won't (paused / manual). */
function nextRunAt(sync: Sync): number | null {
  if (!sync.enabled || !sync.intervalMinutes) return null;
  const last = sync.lastRunAt ? new Date(sync.lastRunAt).getTime() : 0;
  return last + sync.intervalMinutes * 60_000;
}

function formatNextRun(atMs: number, now: number): string {
  const mins = Math.round((atMs - now) / 60_000);
  if (mins <= 0) return 'due now';
  if (mins < 60) return `in ${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `in ${h}h ${m}m` : `in ${h}h`;
}
