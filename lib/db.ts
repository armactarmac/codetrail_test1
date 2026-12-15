import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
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

const MAX_SUBMISSIONS = 500;

function openDatabase(): Database.Database {
  const dbDir = path.join(process.cwd(), '.data');
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
  const db = new Database(path.join(dbDir, 'codetrails.db'));
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

const db = openDatabase();

db.exec(`
  CREATE TABLE IF NOT EXISTS submissions (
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
  );

  CREATE TABLE IF NOT EXISTS weakness_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    category TEXT NOT NULL,
    severity TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS submission_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES weakness_tags(id),
    count INTEGER NOT NULL,
    line INTEGER,
    evidence TEXT NOT NULL,
    UNIQUE (submission_id, tag_id)
  );

  CREATE INDEX IF NOT EXISTS idx_submission_tags_tag ON submission_tags(tag_id);
`);

const seedTag = db.prepare('INSERT OR IGNORE INTO weakness_tags (slug, label, category, severity) VALUES (?, ?, ?, ?)');
seedTag.run(OTHER_TAG_ID, 'Other issues', 'error', 'low');
for (const rule of TAG_RULES) {
  seedTag.run(rule.id, rule.label, rule.category, rule.severity);
}

export function insertSubmission(input: InsertInput): void {
  const tagIds = deriveTagIds(input.findings);
  const insert = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO submissions (source, file_name, language, score, findings, repo, commit_sha, commit_message, detector_version, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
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
    );
    const submissionId = Number(result.lastInsertRowid);
    const insertTag = db.prepare(`
      INSERT OR IGNORE INTO submission_tags (submission_id, tag_id, count, line, evidence)
      VALUES (?, (SELECT id FROM weakness_tags WHERE slug = ?), ?, ?, ?)
    `);
    for (const tagId of tagIds) {
      const tagged = input.findings.filter((finding) => deriveTagId(finding) === tagId);
      const first = tagged[0];
      insertTag.run(
        submissionId,
        tagId,
        tagged.length,
        first?.line ?? null,
        `${first?.title ?? 'Issue'} — ${first?.detail ?? ''}`.slice(0, 240),
      );
    }
    db.prepare(`
      DELETE FROM submissions WHERE id NOT IN (SELECT id FROM submissions ORDER BY created_at DESC, id DESC LIMIT ${MAX_SUBMISSIONS})
    `).run();
  });
  insert();
}

export function listSubmissions(limit = 30): StoredSubmission[] {
  const rows = db.prepare('SELECT * FROM submissions ORDER BY created_at DESC, id DESC LIMIT ?').all(limit) as Record<string, unknown>[];
  const tagsBySubmission = db.prepare(`
    SELECT st.submission_id, t.slug FROM submission_tags st JOIN weakness_tags t ON t.id = st.tag_id
  `).all() as { submission_id: number; slug: string }[];
  const tagsMap = new Map<number, string[]>();
  for (const row of tagsBySubmission) {
    const list = tagsMap.get(row.submission_id) ?? [];
    list.push(row.slug);
    tagsMap.set(row.submission_id, list);
  }
  return rows.map((row) => ({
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

export function clearSubmissions(): void {
  db.exec('DELETE FROM submission_tags; DELETE FROM submissions;');
}

export function countSubmissions(): number {
  const row = db.prepare('SELECT COUNT(*) AS total FROM submissions').get() as { total: number };
  return Number(row.total);
}
