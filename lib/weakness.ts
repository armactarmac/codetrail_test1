import type { Finding, FindingSeverity } from './scoring';

export type WeaknessTag = {
  id: string;
  label: string;
  category: 'error' | 'security';
  severity: FindingSeverity;
  count: number;
  lastSeen: string;
  lastFileName: string;
  lastLine?: number;
};

export type StoredSubmission = {
  id: string;
  timestamp: string;
  source: 'paste' | 'github';
  fileName: string;
  language: string;
  score: number;
  findings: Finding[];
  tagIds: string[];
  repo?: string;
  commitSha?: string;
  commitMessage?: string;
};

type TagRule = {
  id: string;
  label: string;
  category: 'error' | 'security';
  severity: FindingSeverity;
  pattern: RegExp;
};

const TAG_RULES: TagRule[] = [
  { id: 'SECRET_EXPOSURE', label: 'Hardcoded secrets', category: 'security', severity: 'high', pattern: /secret|password|api[_ ]?key|credential|token/i },
  { id: 'SQL_INJECTION', label: 'SQL injection risk', category: 'security', severity: 'high', pattern: /sql/i },
  { id: 'XSS_INJECTION', label: 'Unsafe HTML injection', category: 'security', severity: 'high', pattern: /html injection|innerhtml|dangerously/i },
  { id: 'SHELL_EXECUTION', label: 'Shell execution', category: 'security', severity: 'high', pattern: /shell|child_process|subprocess|command execution/i },
  { id: 'DYNAMIC_EXECUTION', label: 'Dynamic code execution', category: 'security', severity: 'high', pattern: /eval|dynamic execution|new function/i },
  { id: 'TLS_DISABLED', label: 'TLS verification disabled', category: 'security', severity: 'high', pattern: /tls|certificate|rejectunauthorized/i },
  { id: 'HTTP_PLAINTEXT', label: 'Unencrypted HTTP endpoint', category: 'security', severity: 'medium', pattern: /http endpoint|unencrypted|plaintext/i },
  { id: 'BRACKET_BALANCE', label: 'Unbalanced delimiters', category: 'error', severity: 'high', pattern: /delimiter|unclosed/i },
  { id: 'EMPTY_CATCH', label: 'Empty error handlers', category: 'error', severity: 'medium', pattern: /empty catch|error handler/i },
  { id: 'TODO_MARKERS', label: 'Unresolved TODO markers', category: 'error', severity: 'low', pattern: /todo|fixme/i },
  { id: 'DEBUG_LOGGING', label: 'Leftover debug logging', category: 'error', severity: 'low', pattern: /error logging|console\.error|debug/i },
];

export const OTHER_TAG_ID = 'OTHER';

export function deriveTagId(finding: Finding): string {
  const haystack = `${finding.title} ${finding.detail}`.toLowerCase();
  const rule = TAG_RULES.find((candidate) => candidate.pattern.test(haystack));
  return rule ? rule.id : OTHER_TAG_ID;
}

export function deriveTagIds(findings: Finding[]): string[] {
  const ids: string[] = [];
  for (const finding of findings) {
    const id = deriveTagId(finding);
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

function tagRuleById(id: string): TagRule | undefined {
  return TAG_RULES.find((rule) => rule.id === id);
}

const STORAGE_KEY = 'codetrails_history';
const MAX_HISTORY = 30;

function isStoredSubmission(value: unknown): value is StoredSubmission {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StoredSubmission>;
  return typeof candidate.id === 'string'
    && typeof candidate.timestamp === 'string'
    && typeof candidate.score === 'number'
    && Array.isArray(candidate.findings)
    && Array.isArray(candidate.tagIds);
}

export function loadHistory(): StoredSubmission[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isStoredSubmission) : [];
  } catch {
    return [];
  }
}

export function saveSubmission(submission: StoredSubmission): StoredSubmission[] {
  const history = [submission, ...loadHistory().filter((item) => item.id !== submission.id)]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage failures (private mode, quota).
  }
  return history;
}

export function saveSubmissions(submissions: StoredSubmission[]): StoredSubmission[] {
  let history = loadHistory();
  for (const submission of submissions) {
    history = [submission, ...history.filter((item) => item.id !== submission.id)];
  }
  history = history.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage failures.
  }
  return history;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function aggregateWeaknessTags(history: StoredSubmission[]): WeaknessTag[] {
  const map = new Map<string, WeaknessTag>();
  for (const submission of history) {
    for (const finding of submission.findings) {
      const id = deriveTagId(finding);
      const rule = tagRuleById(id);
      const existing = map.get(id);
      if (existing) {
        existing.count += 1;
        if (submission.timestamp > existing.lastSeen) {
          existing.lastSeen = submission.timestamp;
          existing.lastFileName = submission.fileName;
          existing.lastLine = finding.line;
        }
        continue;
      }
      map.set(id, {
        id,
        label: rule?.label ?? 'Other issues',
        category: rule?.category ?? 'error',
        severity: rule?.severity ?? finding.severity,
        count: 1,
        lastSeen: submission.timestamp,
        lastFileName: submission.fileName,
        lastLine: finding.line,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen));
}

export function formatRelativeTime(isoTimestamp: string): string {
  const timestamp = new Date(isoTimestamp).getTime();
  if (Number.isNaN(timestamp)) return '';
  const diffDays = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(isoTimestamp).toLocaleDateString();
}

export type ProfileDimension = { label: string; value: number };

const ELEGANCE_TAG_IDS = ['TODO_MARKERS', 'DEBUG_LOGGING', OTHER_TAG_ID];

export function computeProfileBreakdown(history: StoredSubmission[]): ProfileDimension[] | null {
  if (history.length === 0) return null;
  const totals = { security: 0, logic: 0, elegance: 0 };
  for (const submission of history) {
    for (const finding of submission.findings) {
      const id = deriveTagId(finding);
      if (finding.type === 'security') {
        totals.security += 1;
      } else if (ELEGANCE_TAG_IDS.indexOf(id) !== -1) {
        totals.elegance += 1;
      } else {
        totals.logic += 1;
      }
    }
  }
  const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
  const mean = history.reduce((sum, item) => sum + item.score, 0) / history.length;
  const variance = history.reduce((sum, item) => sum + (item.score - mean) * (item.score - mean), 0) / history.length;
  return [
    { label: 'Security Hygiene', value: clamp(100 - (totals.security / history.length) * 15) },
    { label: 'Logic & Complexity', value: clamp(100 - (totals.logic / history.length) * 10) },
    { label: 'Elegance & DRY', value: clamp(100 - (totals.elegance / history.length) * 12) },
    { label: 'Historical Consistency', value: clamp(100 - Math.sqrt(variance) * 2) },
  ];
}

export function profileLevel(averageScore: number): string {
  if (averageScore >= 85) return 'Level 4: Advanced Software Craftsman';
  if (averageScore >= 70) return 'Level 3: Competent Builder';
  if (averageScore >= 50) return 'Level 2: Developing Coder';
  return 'Level 1: Beginner';
}

export function computeDeltaMessages(history: StoredSubmission[]): string[] {
  if (history.length < 2) return [];
  const messages: string[] = [];
  const latest = history[0];
  const oldest = history[history.length - 1];
  const delta = latest.score - oldest.score;
  if (delta > 0) {
    messages.push(`Score improved by ${delta} points since your first tracked submission (${oldest.score} → ${latest.score}).`);
  } else if (delta < 0) {
    messages.push(`Score dropped by ${Math.abs(delta)} points since your first tracked submission (${oldest.score} → ${latest.score}).`);
  } else {
    messages.push(`Score held steady at ${latest.score} across your tracked submissions.`);
  }

  const recentCount = Math.min(3, history.length);
  const recentIds: string[] = [];
  for (const submission of history.slice(0, recentCount)) {
    for (const id of submission.tagIds) {
      if (recentIds.indexOf(id) === -1) recentIds.push(id);
    }
  }
  const olderIds: string[] = [];
  for (const submission of history.slice(recentCount)) {
    for (const id of submission.tagIds) {
      if (olderIds.indexOf(id) === -1) olderIds.push(id);
    }
  }
  const resolved = olderIds.filter((id) => id !== OTHER_TAG_ID && recentIds.indexOf(id) === -1).slice(0, 3);
  for (const id of resolved) {
    messages.push(`RESOLVED: ${tagRuleById(id)?.label ?? id} — none in your last ${recentCount} submissions.`);
  }

  const earlierIds: string[] = [];
  for (const submission of history.slice(1)) {
    for (const id of submission.tagIds) {
      if (earlierIds.indexOf(id) === -1) earlierIds.push(id);
    }
  }
  const repeated = latest.tagIds.filter((id) => id !== OTHER_TAG_ID && earlierIds.indexOf(id) !== -1).slice(0, 3);
  for (const id of repeated) {
    messages.push(`REPEATED: ${tagRuleById(id)?.label ?? id} — found again in your latest submission.`);
  }
  return messages;
}
