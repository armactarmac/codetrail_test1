'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { formatRelativeTime, loadHistory, type StoredSubmission, type WeaknessTag } from '../lib/weakness';

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700 ${className}`}
      aria-hidden="true"
    />
  );
}

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500">{description}</p>
      </div>
      {actions}
    </div>
  );
}

export type StatTone = 'neutral' | 'good' | 'watch' | 'bad';

const statToneClass: Record<StatTone, string> = {
  neutral: 'text-zinc-900',
  good: 'text-emerald-700',
  watch: 'text-amber-600',
  bad: 'text-red-600',
};

export function StatCard({ label, value, tone = 'neutral', title }: { label: string; value: string; tone?: StatTone; title?: string }) {
  return (
    <div className="rounded-md border border-zinc-200 bg-white px-3 py-2" title={title}>
      <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">{label}</p>
      <p className={`mt-1 truncate text-sm font-semibold ${statToneClass[tone]}`}>{value}</p>
    </div>
  );
}

export function scoreTone(score: number): StatTone {
  return score >= 75 ? 'good' : score >= 50 ? 'watch' : 'bad';
}

export function ScoreBadge({ score, label }: { score: number; label: string }) {
  const tone = scoreTone(score);
  const ring = tone === 'good' ? 'border-emerald-200 text-emerald-700' : tone === 'watch' ? 'border-amber-200 text-amber-600' : 'border-red-200 text-red-600';
  return (
    <div className="flex items-center gap-3">
      <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 text-lg font-semibold ${ring}`}>{score}</div>
      <div>
        <p className="text-sm font-medium text-zinc-900">{label}</p>
        <p className="text-xs text-zinc-500">out of 100</p>
      </div>
    </div>
  );
}

export function EmptyState({ title, body, actionHref, actionLabel }: { title: string; body: string; actionHref?: string; actionLabel?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center">
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">{body}</p>
      {actionHref && actionLabel && (
        <Link href={actionHref} className="mt-4 inline-flex rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-zinc-700">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

export function WeaknessTagChips({ tags, highlightIds = [] }: { tags: WeaknessTag[]; highlightIds?: string[] }) {
  if (tags.length === 0) {
    return <p className="text-sm text-emerald-700">No recurring weakness patterns found yet.</p>;
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {tags.map((tag) => {
        const highlighted = highlightIds.includes(tag.id);
        return (
          <li key={tag.id} className={`flex items-start justify-between gap-3 rounded-md border bg-white px-3 py-2.5 ${highlighted ? 'border-zinc-900' : 'border-zinc-200'}`}>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium text-zinc-900">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tag.category === 'security' ? 'bg-amber-500' : 'bg-zinc-400'}`} aria-hidden="true" />
                {tag.label}
              </p>
              <p className="mt-0.5 pl-3.5 text-xs text-zinc-500">
                Detected {tag.count}× · last {formatRelativeTime(tag.lastSeen)}{tag.lastFileName ? ` · ${tag.lastFileName}` : ''}
              </p>
            </div>
            {highlighted && (
              <span className="shrink-0 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white">Repeated</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function useHistory(): [StoredSubmission[], (next: StoredSubmission[]) => void] {
  const [history, setHistory] = useState<StoredSubmission[]>([]);
  useEffect(() => {
    setHistory(loadHistory());
  }, []);
  return [history, setHistory];
}

export function FileIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M13.5 3H7.75A1.75 1.75 0 0 0 6 4.75v14.5A1.75 1.75 0 0 0 7.75 21h8.5A1.75 1.75 0 0 0 18 19.25V7.5L13.5 3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M13 3v5h5M9 13h6M9 16.5h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UploadIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5v2.25A2.25 2.25 0 0 0 7.25 19h9.5A2.25 2.25 0 0 0 19 16.75V14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GitHubIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.72-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.63.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.94.85.09-.66.35-1.12.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.7 0 0 .84-.28 2.75 1.05a9.36 9.36 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.4.2 2.44.1 2.7.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.25 10.25 0 0 0 22 12.25C22 6.58 17.52 2 12 2Z" />
    </svg>
  );
}

export function EyeIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function EyeOffIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20" />
    </svg>
  );
}
