'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV_LINKS = [
  { href: '/', label: 'Score' },
  { href: '/profile', label: 'Profile' },
  { href: '/sync', label: 'GitHub Sync' },
  { href: '/settings', label: 'Settings' },
];

export default function Nav() {
  const pathname = usePathname();
  const [aiLabel, setAiLabel] = useState('');

  useEffect(() => {
    const readStatus = () => {
      try {
        const key = localStorage.getItem('codetrails_ai_key');
        setAiLabel(key ? (localStorage.getItem('codetrails_ai_provider') === 'openrouter' ? 'OpenRouter' : 'Gemini') : '');
      } catch {
        setAiLabel('');
      }
    };
    readStatus();
    window.addEventListener('codetrails-ai-changed', readStatus);
    return () => window.removeEventListener('codetrails-ai-changed', readStatus);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 font-mono text-[10px] font-bold text-white">{'</>'}</span>
          <span className="text-sm font-semibold tracking-tight text-zinc-900">Code Trails</span>
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-md px-2.5 py-1.5 text-sm transition ${active ? 'bg-zinc-100 font-medium text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'}`}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/settings"
            className="ml-2 hidden items-center gap-1.5 rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600 transition hover:border-zinc-300 sm:flex"
            title="AI connection status"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${aiLabel ? 'bg-emerald-500' : 'bg-zinc-300'}`} aria-hidden="true" />
            {aiLabel || 'Local mode'}
          </Link>
        </nav>
      </div>
    </header>
  );
}
