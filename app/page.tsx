'use client';

import Link from 'next/link';
import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  defaultExtensionByLanguage,
  detectLanguage,
  detectLanguageFromCode,
  getBlockingReason,
  SUPPORTED_LANGUAGES,
  type ScoreResult,
} from '../lib/scoring';
import {
  aggregateWeaknessTags,
  deriveTagIds,
  saveSubmission,
  type StoredSubmission,
} from '../lib/weakness';
import {
  FileIcon,
  PageHeader,
  ScoreBadge,
  Spinner,
  StatCard,
  UploadIcon,
  WeaknessTagChips,
  useHistory,
  scoreTone,
} from '../components/ui';

function severityRank(severity: string): number {
  if (severity === 'high') return 0;
  if (severity === 'medium') return 1;
  return 2;
}

export default function ScorePage() {
  const [code, setCode] = useState('');
  const [fileName, setFileName] = useState('untitled.js');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('JavaScript');
  const [languageManuallySelected, setLanguageManuallySelected] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [scoreResult, setScoreResult] = useState<ScoreResult | null>(null);
  const [scoreExpanded, setScoreExpanded] = useState(false);
  const [showAllFindings, setShowAllFindings] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [aiErrorFallback, setAiErrorFallback] = useState<ScoreResult | null>(null);
  const [isScoring, setIsScoring] = useState(false);
  const [hasAiKey, setHasAiKey] = useState(false);

  const [history, setHistory] = useHistory();

  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setHasAiKey(Boolean(localStorage.getItem('codetrails_ai_key')));
    } catch {
      // Ignore localStorage issues in sandboxed environments
    }
  }, []);

  const lines = useMemo(() => code.split('\n'), [code]);
  const editorHeight = Math.min(Math.max(lines.length * 24 + 48, 156), 390);
  const safetyBlock = code.trim() ? getBlockingReason(code) : null;
  const safetyMessage = submissionError ?? (safetyBlock ? `${safetyBlock.message}${safetyBlock.line ? ` Line ${safetyBlock.line}.` : ''}` : (!code.trim() ? 'Add some code before scoring.' : null));

  const weaknessTags = useMemo(() => aggregateWeaknessTags(history), [history]);
  const currentTagIds = useMemo(() => (scoreResult ? deriveTagIds(scoreResult.findings) : []), [scoreResult]);
  const previousSubmission = history.length > 1 ? history[1] : null;
  const scoreDelta = scoreResult && previousSubmission ? scoreResult.score - previousSubmission.score : null;
  const topFinding = scoreResult && scoreResult.findings.length > 0
    ? [...scoreResult.findings].sort((a, b) => severityRank(a.severity) - severityRank(b.severity))[0]
    : null;
  const recurringHits = currentTagIds.filter((id) => weaknessTags.some((tag) => tag.id === id)).length;
  const recommendation = scoreResult
    ? (scoreResult.findings.find((finding) => finding.fix)?.fix
      ?? (scoreResult.findings.length > 0 ? scoreResult.summary : 'No action needed — code looks clean.'))
    : '';

  function readFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      setCode(String(reader.result ?? ''));
      setFileName(file.name);
      setSelectedLanguage(detectLanguage(file.name));
      setLanguageManuallySelected(false);
      setScoreResult(null);
      setScoreExpanded(false);
      setShowAllFindings(false);
      setSubmissionError(null);
      setAiErrorFallback(null);
    };
    reader.readAsText(file);
  }

  function handleLanguageChange(newLang: string) {
    setSelectedLanguage(newLang);
    setLanguageManuallySelected(true);
    if (fileName.startsWith('untitled.')) {
      const ext = defaultExtensionByLanguage[newLang] ?? 'txt';
      setFileName(`untitled.${ext}`);
    }
    setScoreResult(null);
    setScoreExpanded(false);
    setShowAllFindings(false);
    setSubmissionError(null);
    setAiErrorFallback(null);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) readFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) readFile(file);
  }

  async function scoreCode() {
    if (!code.trim()) {
      setSubmissionError('Add some code before scoring.');
      return;
    }
    if (safetyBlock) {
      setSubmissionError(`${safetyBlock.message}${safetyBlock.line ? ` Line ${safetyBlock.line}.` : ''}`);
      return;
    }
    setSubmissionError(null);
    setAiErrorFallback(null);
    setIsScoring(true);

    let provider = 'gemini';
    let apiKey = '';
    let model = 'Auto (Best Available)';
    try {
      apiKey = localStorage.getItem('codetrails_ai_key') || '';
      provider = localStorage.getItem('codetrails_ai_provider') || 'gemini';
      model = localStorage.getItem('codetrails_ai_model') || 'Auto (Best Available)';
    } catch {
      // Fall back to local mode.
    }

    try {
      const response = await fetch('/api/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          fileName,
          language: selectedLanguage,
          provider,
          apiKey,
          model,
          knownWeaknesses: weaknessTags.slice(0, 5).map((tag) => tag.label),
        }),
      });
      const payload = await response.json() as ScoreResult | { error?: string; isAiError?: boolean; fallbackResult?: ScoreResult; line?: number };
      if (!response.ok) {
        if ('isAiError' in payload && payload.isAiError && payload.fallbackResult) {
          setAiErrorFallback(payload.fallbackResult);
          throw new Error(payload.error || 'AI scoring request failed.');
        }
        const error = 'error' in payload && payload.error ? payload.error : 'This submission could not be scored.';
        const line = 'line' in payload && payload.line ? ` Line ${payload.line}.` : '';
        throw new Error(`${error}${line}`);
      }
      const scored = payload as ScoreResult;
      setScoreResult(scored);
      setScoreExpanded(false);
      setShowAllFindings(false);
      setHistory(saveSubmission({
        id: `paste-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: new Date().toISOString(),
        source: 'paste',
        fileName,
        language: selectedLanguage,
        score: scored.score,
        findings: scored.findings,
        tagIds: deriveTagIds(scored.findings),
      }));
    } catch (error) {
      setScoreResult(null);
      setSubmissionError(error instanceof Error ? error.message : 'This submission could not be scored.');
    } finally {
      setIsScoring(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Score code"
        description="Paste code or drop a file. Checks run locally by default; connect a free AI key in Settings for a deeper review."
      />

      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-zinc-400"><FileIcon /></span>
            <span className="max-w-[180px] truncate text-sm font-medium text-zinc-900 sm:max-w-[260px]" title={fileName}>
              {fileName !== 'untitled.js' && !fileName.startsWith('untitled.') ? fileName : 'Your code'}
            </span>
            <div className="flex items-center gap-1.5 rounded-md border border-zinc-200 px-2 py-1">
              <label htmlFor="language-select" className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">Language</label>
              <span className="text-[10px] font-medium uppercase tracking-wide text-teal-700">{languageManuallySelected ? 'Manual' : 'Auto'}</span>
              <select
                id="language-select"
                value={selectedLanguage}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="cursor-pointer bg-transparent text-xs font-medium text-zinc-900 outline-none"
                aria-label="Select programming language"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span>{lines.length} {lines.length === 1 ? 'line' : 'lines'}</span>
            <span className="h-3 w-px bg-zinc-200" aria-hidden="true" />
            <button type="button" onClick={() => inputRef.current?.click()} className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-900">
              <UploadIcon /> Open file
            </button>
            <input ref={inputRef} type="file" className="hidden" onChange={handleFileChange} accept="*/*" />
          </div>
        </div>

        <div
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          style={{ height: editorHeight }}
          className={`relative flex bg-white transition-colors ${isDragging ? 'bg-teal-50/50' : ''}`}
        >
          <div
            ref={gutterRef}
            style={{ height: editorHeight }}
            className="code-scroll pointer-events-none min-w-[49px] select-none overflow-x-hidden overflow-y-hidden border-r border-zinc-100 bg-zinc-50 py-4 text-right font-mono text-xs leading-[1.8] text-zinc-300 sm:min-w-[56px] sm:pr-3"
          >
            {lines.map((_, index) => <div key={index}>{String(index + 1).padStart(2, '0')}</div>)}
          </div>
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(event) => {
              const nextCode = event.target.value;
              setCode(nextCode);
              if (!languageManuallySelected && fileName.startsWith('untitled.')) {
                setSelectedLanguage(detectLanguageFromCode(nextCode));
              }
              setScoreResult(null);
              setScoreExpanded(false);
              setShowAllFindings(false);
              setSubmissionError(null);
              setAiErrorFallback(null);
            }}
            spellCheck={false}
            aria-label="Code input"
            style={{ height: editorHeight }}
            onScroll={(event) => { if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop; }}
            className="code-scroll relative z-10 flex-1 resize-none overflow-auto bg-transparent px-4 py-4 font-mono text-xs leading-[1.8] text-zinc-900 outline-none placeholder:text-zinc-300 sm:px-5"
            placeholder="Paste your code here, or drop a file..."
          />
          {isDragging && (
            <div className="pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-md border-2 border-dashed border-teal-600 bg-teal-50/90 text-sm font-medium text-teal-800">
              Drop your code file here
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 border-t border-zinc-200 px-4 py-4">
          <button
            type="button"
            onClick={scoreCode}
            disabled={isScoring || !code.trim() || Boolean(safetyBlock)}
            className="inline-flex min-w-[160px] items-center justify-center gap-2 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isScoring ? <Spinner className="border-zinc-600 border-t-white" /> : null}
            {isScoring ? 'Scoring…' : hasAiKey ? 'Score with AI' : 'Run checks'}
          </button>
          {safetyMessage && (
            <div className="flex flex-col items-center gap-1 text-center">
              <p role="alert" className="text-xs text-red-600">{safetyMessage}</p>
              {aiErrorFallback && (
                <button
                  type="button"
                  onClick={() => {
                    setScoreResult(aiErrorFallback);
                    setAiErrorFallback(null);
                    setSubmissionError(null);
                  }}
                  className="text-xs font-medium text-teal-700 underline hover:text-teal-900"
                >
                  View local scan results instead
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <section className="mt-8" aria-live="polite">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Result</h2>
          <span className="text-xs text-zinc-400">
            {scoreResult ? (scoreResult.source === 'ai' ? 'AI review' : 'Local checks') : 'Waiting for code'}
          </span>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-5">
          {isScoring ? (
            <div className="flex items-center gap-3 py-2 text-sm text-zinc-500">
              <Spinner />
              <span>{hasAiKey ? 'AI is reviewing your code…' : 'Running local checks…'}</span>
            </div>
          ) : !scoreResult ? (
            <p className="py-2 text-sm text-zinc-500">Your score and findings will appear here.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <ScoreBadge score={scoreResult.score} label={scoreResult.label} />
                <div className="grid min-w-[250px] flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
                  {scoreResult.checks.map((check) => (
                    <StatCard key={check.label} label={check.label} value={check.value} tone={check.tone === 'watch' ? 'watch' : 'good'} />
                  ))}
                  <StatCard
                    label="Score change"
                    value={scoreDelta === null ? 'No history yet' : `${scoreDelta > 0 ? '↑' : scoreDelta < 0 ? '↓' : '–'} ${scoreDelta === 0 ? 'same' : Math.abs(scoreDelta)} vs last`}
                    tone={scoreDelta !== null && scoreDelta < 0 ? 'bad' : scoreDelta !== null && scoreDelta > 0 ? 'good' : 'neutral'}
                  />
                  <StatCard label="Top issue" value={topFinding ? topFinding.title : 'None'} tone={topFinding ? 'watch' : 'good'} />
                  <StatCard label="Recurring" value={recurringHits ? `${recurringHits} repeated` : 'Clear'} tone={recurringHits ? 'watch' : 'good'} />
                  <StatCard label="Recommendation" value={recommendation} title={recommendation} tone={scoreResult.findings.length > 0 ? 'watch' : 'good'} />
                </div>
                <button
                  type="button"
                  aria-expanded={scoreExpanded}
                  onClick={() => setScoreExpanded((expanded) => !expanded)}
                  className="shrink-0 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50"
                >
                  {scoreExpanded ? 'Hide details' : 'View details'}
                </button>
              </div>

              {scoreExpanded && (
                <div className="mt-5 border-t border-zinc-200 pt-5">
                  <p className="text-sm font-medium text-zinc-900">{scoreResult.source === 'ai' ? 'AI code quality score' : 'Local code quality score'}</p>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">{scoreResult.summary}</p>
                  {scoreResult.findings.length > 0 ? (
                    <div className="mt-4 space-y-2">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">Findings</p>
                      {(showAllFindings ? scoreResult.findings : scoreResult.findings.slice(0, 6)).map((finding, index) => (
                        <div key={`${finding.title}-${finding.line ?? index}`} className="flex items-start gap-2 text-[13px] leading-5 text-zinc-600">
                          <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${finding.type === 'security' ? 'bg-amber-500' : 'bg-zinc-400'}`} aria-hidden="true" />
                          <span>
                            <span className="font-medium text-zinc-900">{finding.title}</span>
                            {finding.line ? ` · line ${finding.line}` : ''} — {finding.detail}
                            {finding.fix && <span className="mt-0.5 block text-emerald-700">Fix: {finding.fix}</span>}
                          </span>
                        </div>
                      ))}
                      {scoreResult.findings.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setShowAllFindings((show) => !show)}
                          className="text-xs font-medium text-teal-700 underline hover:text-teal-900"
                        >
                          {showAllFindings ? 'Show fewer findings' : `Show all ${scoreResult.findings.length} findings`}
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-emerald-700">No findings detected.</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Recurring patterns</h2>
          <Link href="/profile" className="text-xs font-medium text-teal-700 hover:underline">View full profile →</Link>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          {history.length === 0 ? (
            <p className="text-sm text-zinc-500">
              Score code or <Link href="/sync" className="text-teal-700 hover:underline">sync a GitHub repository</Link> to start tracking recurring mistakes.
            </p>
          ) : (
            <WeaknessTagChips tags={weaknessTags.slice(0, 4)} highlightIds={currentTagIds} />
          )}
        </div>
      </section>

      {scoreResult && (
        <p className={`mt-4 text-center text-xs ${scoreTone(scoreResult.score) === 'bad' ? 'text-red-600' : 'text-zinc-400'}`}>
          Submission saved to your history.
        </p>
      )}
    </div>
  );
}
