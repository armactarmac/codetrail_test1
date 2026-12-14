'use client';

import { useEffect, useState } from 'react';
import { FREE_PROVIDERS, type AIProvider } from '../../lib/scoring';
import { EyeIcon, EyeOffIcon, PageHeader, Spinner } from '../../components/ui';

export default function SettingsPage() {
  const [provider, setProvider] = useState<AIProvider>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('Auto (Best Available)');
  const [showApiKey, setShowApiKey] = useState(false);
  const [dynamicGeminiModels, setDynamicGeminiModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [status, setStatus] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);
  const [hasStoredKey, setHasStoredKey] = useState(false);

  useEffect(() => {
    try {
      const savedProvider = (localStorage.getItem('codetrails_ai_provider') as AIProvider) || 'gemini';
      const savedKey = localStorage.getItem('codetrails_ai_key') || '';
      let savedModel = localStorage.getItem('codetrails_ai_model') || FREE_PROVIDERS[savedProvider]?.defaultModel || 'Auto (Best Available)';
      if (savedModel.includes('1.5-pro') || savedModel.includes('2.0-flash') || savedModel.includes('2.5-flash')) {
        savedModel = 'Auto (Best Available)';
      }
      setProvider(savedProvider);
      setApiKey(savedKey);
      setModel(savedModel);
      setHasStoredKey(Boolean(savedKey));
    } catch {
      // Ignore localStorage issues in sandboxed environments
    }
  }, []);

  async function loadModelsForApiKey() {
    const keyToUse = apiKey.trim();
    if (!keyToUse || provider !== 'gemini') return;
    setIsLoadingModels(true);
    try {
      const res = await fetch(`/api/score?apiKey=${encodeURIComponent(keyToUse)}&provider=gemini`);
      const data = await res.json() as { models?: string[] };
      if (data.models && data.models.length > 0) {
        setDynamicGeminiModels(data.models);
      }
    } catch {
      // Ignore detection failures; the static list stays available.
    } finally {
      setIsLoadingModels(false);
    }
  }

  function handleProviderChange(newProvider: AIProvider) {
    setProvider(newProvider);
    setModel(FREE_PROVIDERS[newProvider].defaultModel);
    setDynamicGeminiModels([]);
  }

  function saveSettings() {
    const cleanKey = apiKey.trim();
    const cleanModel = model || FREE_PROVIDERS[provider].defaultModel;
    try {
      localStorage.setItem('codetrails_ai_provider', provider);
      localStorage.setItem('codetrails_ai_key', cleanKey);
      localStorage.setItem('codetrails_ai_model', cleanModel);
    } catch {
      setStatus({ message: 'Could not write to browser storage.', tone: 'error' });
      return;
    }
    setHasStoredKey(Boolean(cleanKey));
    window.dispatchEvent(new Event('codetrails-ai-changed'));
    setStatus({
      message: cleanKey ? 'Saved. Scoring will now use AI review.' : 'Saved. Scoring will use the local engine.',
      tone: 'info',
    });
  }

  function clearKey() {
    setApiKey('');
    setHasStoredKey(false);
    try {
      localStorage.removeItem('codetrails_ai_key');
    } catch {
      // Ignore storage failures.
    }
    window.dispatchEvent(new Event('codetrails-ai-changed'));
    setStatus({ message: 'Key removed. Local mode is active.', tone: 'info' });
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Code Trails works fully offline with its local rule engine. Optionally connect a free AI provider for deeper, human-like reviews — your key never leaves your browser."
      />

      <div className="rounded-lg border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-5 py-3">
          <p className="text-sm font-semibold text-zinc-900">AI connection</p>
        </div>
        <div className="space-y-5 px-5 py-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Provider</p>
            <div className="mt-2 inline-flex rounded-md border border-zinc-200 p-0.5">
              {(['gemini', 'openrouter'] as AIProvider[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleProviderChange(option)}
                  aria-pressed={provider === option}
                  className={`rounded px-3 py-1.5 text-sm transition ${provider === option ? 'bg-zinc-900 font-medium text-white' : 'text-zinc-600 hover:text-zinc-900'}`}
                >
                  {option === 'gemini' ? 'Google Gemini' : 'OpenRouter'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="model-select" className="text-xs font-medium uppercase tracking-wide text-zinc-400">Model</label>
              <div className="flex items-center gap-3">
                {provider === 'gemini' && apiKey.trim() && (
                  <button
                    type="button"
                    onClick={loadModelsForApiKey}
                    disabled={isLoadingModels}
                    className="text-xs font-medium text-teal-700 hover:underline disabled:opacity-50"
                  >
                    {isLoadingModels ? 'Detecting…' : 'Detect models for key'}
                  </button>
                )}
                <a href={FREE_PROVIDERS[provider].docsUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-teal-700 hover:underline">
                  Get a free key ↗
                </a>
              </div>
            </div>
            <select
              id="model-select"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="mt-2 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-900 outline-none transition focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            >
              {(provider === 'gemini' && dynamicGeminiModels.length > 0
                ? ['Auto (Best Available)', ...dynamicGeminiModels]
                : FREE_PROVIDERS[provider].models
              ).map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            {provider === 'gemini' && model === 'Auto (Best Available)' && (
              <p className="mt-1.5 text-xs text-zinc-400">Automatically selects the best active Gemini Flash model supported by your key.</p>
            )}
          </div>

          <div>
            <label htmlFor="api-key-input" className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              {FREE_PROVIDERS[provider].name.split(' ')[0]} API key
            </label>
            <div className="relative mt-2 flex items-center">
              <input
                id="api-key-input"
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={FREE_PROVIDERS[provider].keyPlaceholder}
                className="w-full rounded-md border border-zinc-200 py-2 pl-3 pr-10 font-mono text-sm text-zinc-900 outline-none transition placeholder:text-zinc-300 focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((prev) => !prev)}
                className="absolute right-2.5 text-zinc-400 hover:text-zinc-900"
                aria-label={showApiKey ? 'Hide key' : 'Show key'}
              >
                {showApiKey ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-zinc-400">Stored only in this browser via localStorage. Leave empty to stay in local mode.</p>
          </div>

          {status && (
            <p role="status" className={`text-[13px] ${status.tone === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>{status.message}</p>
          )}

          <div className="flex items-center justify-between border-t border-zinc-200 pt-4">
            {hasStoredKey ? (
              <button type="button" onClick={clearKey} className="text-xs font-medium text-red-600 hover:underline">
                Remove key &amp; use local mode
              </button>
            ) : (
              <span className="text-xs text-zinc-400">Local mode is active</span>
            )}
            <button
              type="button"
              onClick={saveSettings}
              className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700"
            >
              Save settings
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-zinc-900">How scoring works</h2>
        <ul className="mt-2 list-inside space-y-1 text-[13px] text-zinc-600">
          <li>· Every submission passes a safety guardrail before any checks run.</li>
          <li>· The local engine checks bracket balance, hardcoded secrets, empty catches, TODO markers, and common security flaws.</li>
          {isLoadingModels ? (
            <li className="flex items-center gap-2 text-zinc-400"><Spinner className="h-3 w-3" /> Detecting available models…</li>
          ) : null}
          <li>· With a free AI key connected, the same code is also reviewed by the selected model, which returns scores, findings, and fix suggestions.</li>
          <li>· Your submission history and weakness profile are always computed locally in your browser.</li>
        </ul>
      </div>
    </div>
  );
}
