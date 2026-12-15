'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatRelativeTime, type StoredSubmission } from '../../lib/weakness';
import { EmptyState, GitHubIcon, PageHeader, Spinner, scoreTone } from '../../components/ui';

type RepoSummary = { name: string; description: string; language: string };

export default function SyncPage() {
  const [githubUsername, setGithubUsername] = useState('');
  const [repos, setRepos] = useState<RepoSummary[]>([]);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'info' | 'error'>('info');

  const [history, setHistory] = useState<StoredSubmission[]>([]);

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch('/api/submissions?limit=500');
      if (response.ok) {
        const data = await response.json() as { submissions?: StoredSubmission[] };
        setHistory(data.submissions ?? []);
      }
    } catch {
      // Keep the previous view on network failure.
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const githubImports = history.filter((submission) => submission.source === 'github');

  function setStatusMessage(message: string, tone: 'info' | 'error' = 'info') {
    setStatus(message);
    setStatusTone(tone);
  }

  async function fetchRepos() {
    const username = githubUsername.trim();
    if (!username) {
      setStatusMessage('Enter a GitHub username first.', 'error');
      return;
    }
    setIsSyncing(true);
    setStatus(null);
    try {
      const response = await fetch(`/api/github?username=${encodeURIComponent(username)}`);
      const data = await response.json() as { repos?: RepoSummary[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not fetch repositories.');
      setRepos(data.repos ?? []);
      setSelectedRepo(data.repos?.[0]?.name ?? '');
      setStatusMessage(data.repos?.length ? `Found ${data.repos.length} public repositories.` : 'No public repositories found for this user.');
    } catch (error) {
      setRepos([]);
      setStatusMessage(error instanceof Error ? error.message : 'Could not fetch repositories.', 'error');
    } finally {
      setIsSyncing(false);
    }
  }

  async function syncRepo() {
    const username = githubUsername.trim();
    if (!username || !selectedRepo) {
      setStatusMessage('Pick a repository to sync.', 'error');
      return;
    }
    setIsSyncing(true);
    setStatus(null);
    try {
      const response = await fetch(`/api/github?username=${encodeURIComponent(username)}&repo=${encodeURIComponent(selectedRepo)}`);
      const data = await response.json() as { submissions?: StoredSubmission[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'GitHub sync failed.');
      const submissions = data.submissions ?? [];
      if (submissions.length === 0) {
        setStatusMessage('No scorable code changes were found in recent commits.');
        return;
      }
      await loadHistory();
      setStatusMessage(`Imported ${submissions.length} recent ${submissions.length === 1 ? 'commit' : 'commits'} into the database. View them on your profile.`);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'GitHub sync failed.', 'error');
    } finally {
      setIsSyncing(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="GitHub sync"
        description="Import your real development history: Code Trails reads the last 5 commits of a public repository and scores the code added in each one."
      />

      <div className="rounded-lg border border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <GitHubIcon /> Connect a repository
          </div>
          <span className="text-xs text-zinc-400">Public repositories · no login · GitHub API limit 60 req/hour</span>
        </div>
        <div className="space-y-3 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={githubUsername}
              onChange={(event) => setGithubUsername(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') fetchRepos(); }}
              placeholder="GitHub username (e.g. armactarmac)"
              aria-label="GitHub username"
              className="w-full max-w-xs rounded-md border border-zinc-200 px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-300 focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
            <button
              type="button"
              onClick={fetchRepos}
              disabled={isSyncing || !githubUsername.trim()}
              className="rounded-md border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSyncing ? 'Working…' : 'Find repositories'}
            </button>
          </div>

          {repos.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedRepo}
                onChange={(event) => setSelectedRepo(event.target.value)}
                aria-label="Select repository"
                className="max-w-[280px] cursor-pointer rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-900 outline-none transition focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              >
                {repos.map((repo) => (
                  <option key={repo.name} value={repo.name}>
                    {repo.name}{repo.language ? ` · ${repo.language}` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={syncRepo}
                disabled={isSyncing || !selectedRepo}
                className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSyncing ? <Spinner className="border-zinc-600 border-t-white" /> : null}
                {isSyncing ? 'Syncing…' : 'Sync recent commits'}
              </button>
            </div>
          )}

          {status && (
            <p role="status" className={`text-[13px] ${statusTone === 'error' ? 'text-red-600' : 'text-zinc-600'}`}>{status}</p>
          )}
        </div>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Imported commits</h2>
          <span className="text-xs text-zinc-400">{githubImports.length} in your history</span>
        </div>
        {githubImports.length === 0 ? (
          <EmptyState
            title="Nothing synced yet"
            body="Repositories you sync will appear here and in your profile history, marked as GitHub submissions."
          />
        ) : (
          <ul className="space-y-2">
            {githubImports.map((submission) => (
              <li key={submission.id} className="flex items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-zinc-900">
                    {submission.repo} @ {submission.commitSha}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-zinc-500">
                    {submission.commitMessage} · {formatRelativeTime(submission.timestamp)}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-semibold ${
                  scoreTone(submission.score) === 'good' ? 'text-emerald-700' : scoreTone(submission.score) === 'watch' ? 'text-amber-600' : 'text-red-600'
                }`}>{submission.score}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
