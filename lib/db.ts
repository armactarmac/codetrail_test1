import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { Finding } from './scoring';
import { deriveTagId, deriveTagIds, TAG_RULES, OTHER_TAG_ID, type StoredSubmission } from './weakness';

type InsertInput = {
  source: 'paste' | 'github';
  fileName: string;
  language: string;
  score: number;
  findings: Finding[];
  repo?: string;
  commitSha?: string;
  commitMessage?: string;
  detectorVersion?: string;
};

interface D1Response {
  meta?: { last_row_id?: number };
}

interface D1PreparedStatement {
  bind(...values: (string | number | null)[]): D1PreparedStatement;
  run(): Promise<D1Response>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}

interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Response[]>;
}

let d1Override: D1Database | null = null;

export function setD1Override(db: D1Database | null): void {
  d1Override = db;
}

function getDB(): D1Database {
  if (d1Override) return d1Override;
  const { env } = getCloudflareContext() as unknown as { env: { DB?: D1Database } };
  if (!env.DB) {
    throw new Error('D1 binding "DB" is missing. Add it to wrangler.jsonc and run `npx wrangler d1 create codetrails`.');
  }
  return env.DB;
}

const MAX_SUBMISSIONS = 500;

let schemaReady: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getDB();
      const statements = [
        db.prepare(`CREATE TABLE IF NOT EXISTS submissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          source TEXT NOT NULL CHECK (source IN ('paste', 'github')),
          file_name TEXT NOT NULL,
          language TEXT NOT NULL,
          score INTEGER NOT NULL,
          findings TEXT NOT NULL,
          repo TEXT,
          commit_sha TEXT,
          commit_message TEXT,
          detector_version TEXT NOT NULL DEFAULT 'local-rules-v1',
          created_at TEXT NOT NULL
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS weakness_tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT NOT NULL UNIQUE,
          label TEXT NOT NULL,
          category TEXT NOT NULL,
          severity TEXT NOT NULL
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS submission_tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
          tag_id INTEGER NOT NULL REFERENCES weakness_tags(id),
          count INTEGER NOT NULL,
          line INTEGER,
          evidence TEXT NOT NULL,
          UNIQUE (submission_id, tag_id)
        )`),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_submission_tags_tag ON submission_tags(tag_id)'),
        db.prepare('INSERT OR IGNORE INTO weakness_tags (slug, label, category, severity) VALUES (?, ?, ?, ?)')
          .bind(OTHER_TAG_ID, 'Other issues', 'error', 'low'),
      ];
      for (const rule of TAG_RULES) {
        statements.push(
          db.prepare('INSERT OR IGNORE INTO weakness_tags (slug, label, category, severity) VALUES (?, ?, ?, ?)')
            .bind(rule.id, rule.label, rule.category, rule.severity),
        );
      }
      await db.batch(statements);
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

export async function insertSubmission(input: InsertInput): Promise<void> {
  await ensureSchema();
  const db = getDB();
  const tagIds = deriveTagIds(input.findings);
  const insertResults = await db.batch([
    db.prepare(`
      INSERT INTO submissions (source, file_name, language, score, findings, repo, commit_sha, commit_message, detector_version, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      input.source,
      input.fileName,
      input.language,
      input.score,
      JSON.stringify(input.findings),
      input.repo ?? null,
      input.commitSha ?? null,
      input.commitMessage ?? null,
      input.detectorVersion ?? 'local-rules-v1',
      new Date().toISOString(),
    ),
  ]);
  const submissionId = insertResults[0]?.meta?.last_row_id;
  if (!submissionId || tagIds.length === 0) return;
  const tagStatements = tagIds.map((tagId) => {
    const tagged = input.findings.filter((finding) => deriveTagId(finding) === tagId);
    const first = tagged[0];
    return db.prepare(`
      INSERT OR IGNORE INTO submission_tags (submission_id, tag_id, count, line, evidence)
      VALUES (?, (SELECT id FROM weakness_tags WHERE slug = ?), ?, ?, ?)
    `).bind(
      submissionId,
      tagId,
      tagged.length,
      first?.line ?? null,
      `${first?.title ?? 'Issue'} — ${first?.detail ?? ''}`.slice(0, 240),
    );
  });
  await db.batch(tagStatements);
  await db.prepare(`
    DELETE FROM submissions WHERE id NOT IN (SELECT id FROM submissions ORDER BY created_at DESC, id DESC LIMIT ${MAX_SUBMISSIONS})
  `).run();
}

export async function listSubmissions(limit = 30): Promise<StoredSubmission[]> {
  await ensureSchema();
  const db = getDB();
  const rows = await db.prepare('SELECT * FROM submissions ORDER BY created_at DESC, id DESC LIMIT ?')
    .bind(limit)
    .all<Record<string, unknown>>();
  const tagRows = await db.prepare(
    'SELECT st.submission_id, t.slug FROM submission_tags st JOIN weakness_tags t ON t.id = st.tag_id',
  ).all<{ submission_id: number; slug: string }>();
  const tagsMap = new Map<number, string[]>();
  for (const row of tagRows.results) {
    const list = tagsMap.get(row.submission_id) ?? [];
    list.push(row.slug);
    tagsMap.set(row.submission_id, list);
  }
  return rows.results.map((row) => ({
    id: `db-${row.id}`,
    timestamp: String(row.created_at),
    source: row.source === 'github' ? 'github' : 'paste',
    fileName: String(row.file_name),
    language: String(row.language),
    score: Number(row.score),
    findings: JSON.parse(String(row.findings)) as Finding[],
    tagIds: tagsMap.get(Number(row.id)) ?? [],
    repo: row.repo ? String(row.repo) : undefined,
    commitSha: row.commit_sha ? String(row.commit_sha) : undefined,
    commitMessage: row.commit_message ? String(row.commit_message) : undefined,
  }));
}

export async function clearSubmissions(): Promise<void> {
  await ensureSchema();
  const db = getDB();
  await db.batch([
    db.prepare('DELETE FROM submission_tags'),
    db.prepare('DELETE FROM submissions'),
  ]);
}

export async function countSubmissions(): Promise<number> {
  await ensureSchema();
  const db = getDB();
  const result = await db.prepare('SELECT COUNT(*) AS total FROM submissions').all<{ total: number }>();
  return Number(result.results[0]?.total ?? 0);
}
