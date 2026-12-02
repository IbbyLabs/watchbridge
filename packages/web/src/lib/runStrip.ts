import type { RunOutcome, SyncReport, SyncRun } from './types.ts';

export interface RunItem {
  time: string;
  end: string | null;
  state: 'UP' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  run: SyncRun;
  [extra: string]: unknown;
}

const RUN_STATE: Record<string, RunItem['state']> = { success: 'UP', partial: 'DEGRADED', error: 'DOWN' };

/** Runs arrive newest first; the strip reads oldest first. */
export function runsToItems(runs: SyncRun[]): RunItem[] {
  return [...runs].reverse().map((run) => ({
    time: run.startedAt,
    end: run.finishedAt,
    state: RUN_STATE[run.status] ?? 'UNKNOWN',
    run,
  }));
}

/** The stored report is the run's reports array as JSON; null when it cannot be read. */
export function runOutcome(run: SyncRun): RunOutcome | null {
  const status = run.status === 'success' || run.status === 'partial' || run.status === 'error' ? run.status : null;
  if (!status) return null;
  let reports: SyncReport[] = [];
  if (run.report) {
    try {
      const parsed: unknown = JSON.parse(run.report);
      if (Array.isArray(parsed)) reports = parsed as SyncReport[];
    } catch (err) {
      console.warn('Could not read the stored report for a sync run', { runId: run.id, err });
    }
  }
  return { status, reports, ...(run.error ? { error: run.error } : {}) };
}
