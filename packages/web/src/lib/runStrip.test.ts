import { describe, expect, it } from 'vitest';
import { bucketItems } from '../kit/status-strip.js';
import { runOutcome, runsToItems } from './runStrip.ts';
import type { SyncRun } from './types.ts';

const run = (id: string, status: string, startedAt: string, report: string | null = null): SyncRun => ({
  id,
  trigger: 'schedule',
  status,
  report,
  error: status === 'error' ? 'Trakt timed out' : null,
  startedAt,
  finishedAt: startedAt,
});

describe('runsToItems', () => {
  it('orders runs oldest first and maps outcomes to states', () => {
    const items = runsToItems([
      run('c', 'error', '2026-12-02T12:00:00Z'),
      run('b', 'partial', '2026-12-02T11:00:00Z'),
      run('a', 'success', '2026-12-02T10:00:00Z'),
    ]);
    expect(items.map((i) => i.run.id)).toEqual(['a', 'b', 'c']);
    expect(items.map((i) => i.state)).toEqual(['UP', 'DEGRADED', 'DOWN']);
  });

  it('shows a failed run when runs share a bar', () => {
    const items = runsToItems([run('b', 'error', '2026-12-02T11:00:00Z'), run('a', 'success', '2026-12-02T10:00:00Z')]);
    const [bucket] = bucketItems(items, 1);
    expect(bucket!.state).toBe('DOWN');
    expect(bucket!.worst.run.id).toBe('b');
  });

  it('reads an unknown status as no data', () => {
    expect(runsToItems([run('a', 'queued', '2026-12-02T10:00:00Z')])[0]!.state).toBe('UNKNOWN');
  });
});

describe('runOutcome', () => {
  it('rebuilds the outcome from the stored report', () => {
    const reports = [{ source: 'trakt', target: 'simkl', results: [] }];
    const outcome = runOutcome(run('a', 'success', '2026-12-02T10:00:00Z', JSON.stringify(reports)));
    expect(outcome).toEqual({ status: 'success', reports });
  });

  it('keeps the error of a failed run', () => {
    expect(runOutcome(run('a', 'error', '2026-12-02T10:00:00Z'))).toEqual({
      status: 'error',
      reports: [],
      error: 'Trakt timed out',
    });
  });

  it('survives a report it cannot parse', () => {
    expect(runOutcome(run('a', 'partial', '2026-12-02T10:00:00Z', '{not json'))?.reports).toEqual([]);
  });
});
