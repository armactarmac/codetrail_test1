'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  computeDeltaMessages,
  computeProfileBreakdown,
  formatRelativeTime,
  profileLevel,
  type StoredSubmission,
  type WeaknessTag,
} from '../../lib/weakness';
import {
  EmptyState,
  PageHeader,
  StatCard,
  WeaknessTagChips,
  scoreTone,
} from '../../components/ui';

export default function ProfilePage() {
  const [history, setHistory] = useState<StoredSubmission[]>([]);
  const [weaknessTags, setWeaknessTags] = useState<WeaknessTag[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/submissions');
      if (response.ok) {
        const data = await response.json() as { submissions?: StoredSubmission[]; tags?: WeaknessTag[] };
        setHistory(data.submissions ?? []);
        setWeaknessTags(data.tags ?? []);
      }
    } catch {
      // Keep the previous view on network failure.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const breakdown = useMemo(() => computeProfileBreakdown(history), [history]);
  const deltaMessages = useMemo(() => computeDeltaMessages(history), [history]);
  const averageScore = history.length > 0 ? Math.round(history.reduce((sum, item) => sum + item.score, 0) / history.length) : 0;

  async function handleClearHistory() {
    try {
      await fetch('/api/submissions', { method: 'DELETE' });
    } catch {
      // Surface nothing; the reload below reflects reality.
    }
    load();
  }

  return (
    <div>
      <PageHeader
        title="Student profile"
        description="A longitudinal view of your coding habits: recurring weaknesses, progress over time, and every tracked submission."
        actions={history.length > 0 ? (
          <button
            type="button"
            onClick={handleClearHistory}
            className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
          >
            Clear history ({history.length})
          </button>
        ) : undefined}
      />

      {isLoading ? (
        <p className="text-sm text-zinc-500">Loading profile…</p>
      ) : history.length === 0 ? (
        <EmptyState
          title="No tracked submissions yet"
          body="Score code on the Score page, or import your public GitHub commit history. Everything you submit builds the profile shown here."
          actionHref="/"
          actionLabel="Go to Score"
        />
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-zinc-900">{profileLevel(averageScore)}</p>
              <span className="text-xs text-zinc-400">Based on {history.length} tracked {history.length === 1 ? 'submission' : 'submissions'}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <StatCard label="Tracked submissions" value={`${history.length}`} />
              <StatCard label="Average score" value={`${averageScore}`} tone={scoreTone(averageScore)} />
              <StatCard label="Latest score" value={`${history[0].score}`} tone={scoreTone(history[0].score)} />
            </div>
          </div>

          {breakdown && (
            <div className="rounded-lg border border-zinc-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-zinc-900">Skill breakdown</h2>
              <div className="mt-4 space-y-3">
                {breakdown.map((dimension) => (
                  <div key={dimension.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-600">{dimension.label}</span>
                      <span className="font-semibold text-zinc-900">{dimension.value}/100</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full ${dimension.value >= 75 ? 'bg-emerald-600' : dimension.value >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                        style={{ width: `${dimension.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {deltaMessages.length > 0 && (
            <div className="rounded-lg border border-zinc-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-zinc-900">Progress notes</h2>
              <ul className="mt-3 space-y-1.5">
                {deltaMessages.map((message, index) => (
                  <li key={index} className={`text-[13px] leading-5 ${message.startsWith('RESOLVED') ? 'text-emerald-700' : message.startsWith('REPEATED') ? 'text-amber-600' : 'text-zinc-600'}`}>
                    {message.startsWith('RESOLVED') ? '✓ ' : message.startsWith('REPEATED') ? '⚠ ' : ''}{message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-zinc-900">Weakness tags</h2>
            <div className="mt-3">
              <WeaknessTagChips tags={weaknessTags} />
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">Recent submissions</h2>
              <Link href="/sync" className="text-xs font-medium text-teal-700 hover:underline">Add from GitHub →</Link>
            </div>
            <ul className="mt-3 space-y-2">
              {history.map((submission) => (
                <li key={submission.id} className="flex items-center justify-between gap-3 rounded-md border border-zinc-200 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-zinc-900">
                      <span className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${submission.source === 'github' ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600'}`}>
                        {submission.source === 'github' ? 'GitHub' : 'Paste'}
                      </span>
                      {submission.repo && submission.commitSha ? `${submission.repo} @ ${submission.commitSha}` : submission.fileName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">
                      {submission.commitMessage ?? `${submission.language} · ${submission.findings.length} findings`} · {formatRelativeTime(submission.timestamp)}
                    </p>
                  </div>
                  <span className={`shrink-0 text-sm font-semibold ${
                    scoreTone(submission.score) === 'good' ? 'text-emerald-700' : scoreTone(submission.score) === 'watch' ? 'text-amber-600' : 'text-red-600'
                  }`}>{submission.score}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
