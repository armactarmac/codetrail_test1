import { NextResponse } from 'next/server';
import { analyzeLocally, type Finding } from '../../../lib/scoring';
import { deriveTagIds, type StoredSubmission } from '../../../lib/weakness';
import { insertSubmission } from '../../../lib/db';

export const runtime = 'nodejs';

const GITHUB_API = 'https://api.github.com';
const MAX_COMMITS = 5;
const MAX_FINDINGS_PER_COMMIT = 12;

type RepoSummary = {
  name: string;
  description: string | null;
  language: string | null;
  updated_at: string;
};

type CommitSummary = {
  sha: string;
  commit: {
    message: string;
    author?: { date?: string };
    committer?: { date?: string };
  };
};

async function githubFetch(path: string, headers: Record<string, string> = {}): Promise<Response> {
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: {
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'code-trails',
      ...headers,
    },
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 403 || response.status === 429) {
    throw new Error('GitHub API rate limit reached (60 requests/hour without login). Try again in a little while.');
  }
  return response;
}

type DiffFile = { path: string; addedLines: string[] };

function parseDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let current: DiffFile | null = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git')) {
      const match = line.match(/ b\/(.+)$/);
      current = { path: match ? match[1] : 'unknown', addedLines: [] };
      files.push(current);
    } else if (current && line.startsWith('+') && !line.startsWith('+++')) {
      current.addedLines.push(line.slice(1));
    }
  }
  return files.filter((file) => file.addedLines.join('\n').trim().length > 0);
}

function scoreCommit(
  diff: string,
  repoName: string,
  sha: string,
  message: string,
  committedAt: string,
  repoLanguage: string | null,
): StoredSubmission | null {
  const files = parseDiff(diff);
  if (files.length === 0) return null;

  const findings: Finding[] = [];
  let errors = 0;
  let securityFlaws = 0;

  for (const file of files) {
    const result = analyzeLocally(file.addedLines.join('\n'), file.path, undefined, { skipDelimiterCheck: true });
    findings.push(...result.findings);
    errors += result.errors;
    securityFlaws += result.securityFlaws;
  }

  const score = Math.max(0, 100 - Math.min(55, errors * 8) - Math.min(60, securityFlaws * 18));
  const language = files.length === 1 ? (repoLanguage ?? 'Mixed') : 'Mixed';

  return {
    id: `gh-${sha}`,
    timestamp: committedAt,
    source: 'github',
    fileName: repoName,
    language,
    score,
    findings: findings.slice(0, MAX_FINDINGS_PER_COMMIT),
    tagIds: deriveTagIds(findings),
    repo: repoName,
    commitSha: sha.slice(0, 7),
    commitMessage: message.split('\n')[0].slice(0, 120),
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const username = searchParams.get('username')?.trim() ?? '';
  const repo = searchParams.get('repo')?.trim() ?? '';

  if (!username) {
    return NextResponse.json({ error: 'GitHub username is required.' }, { status: 400 });
  }

  try {
    if (!repo) {
      const response = await githubFetch(`/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`);
      if (response.status === 404) {
        return NextResponse.json({ error: `GitHub user "${username}" was not found.` }, { status: 404 });
      }
      if (!response.ok) {
        return NextResponse.json({ error: `GitHub returned HTTP ${response.status}.` }, { status: 502 });
      }
      const repos = await response.json() as RepoSummary[];
      return NextResponse.json({
        repos: repos.map((item) => ({
          name: item.name,
          description: item.description ?? '',
          language: item.language ?? '',
          updatedAt: item.updated_at ?? '',
        })),
      });
    }

    const commitsResponse = await githubFetch(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo)}/commits?per_page=${MAX_COMMITS}`);
    if (commitsResponse.status === 404) {
      return NextResponse.json({ error: `Repository "${username}/${repo}" was not found or is not public.` }, { status: 404 });
    }
    if (!commitsResponse.ok) {
      return NextResponse.json({ error: `GitHub returned HTTP ${commitsResponse.status}.` }, { status: 502 });
    }
    const commits = await commitsResponse.json() as CommitSummary[];

    const repoDetailResponse = await githubFetch(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo)}`);
    const repoDetail = repoDetailResponse.ok ? await repoDetailResponse.json() as RepoSummary : null;

    const submissions: StoredSubmission[] = [];
    for (const commit of commits) {
      try {
        const diffResponse = await githubFetch(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo)}/commits/${commit.sha}`, {
          'Accept': 'application/vnd.github.diff',
        });
        if (!diffResponse.ok) continue;
        const diff = await diffResponse.text();
        const committedAt = commit.commit.committer?.date ?? commit.commit.author?.date ?? new Date().toISOString();
        const submission = scoreCommit(diff, repo, commit.sha, commit.commit.message, committedAt, repoDetail?.language ?? null);
        if (submission) {
          await insertSubmission({
            source: 'github',
            fileName: submission.fileName,
            language: submission.language,
            score: submission.score,
            findings: submission.findings,
            repo: submission.repo,
            commitSha: submission.commitSha,
            commitMessage: submission.commitMessage,
            detectorVersion: 'local-rules-v1',
          });
          submissions.push(submission);
        }
      } catch {
        continue;
      }
    }

    return NextResponse.json({ submissions, commitCount: commits.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'GitHub request failed.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
