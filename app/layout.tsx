import type { Metadata } from 'next';
import Nav from '../components/nav';
import './globals.css';

export const metadata: Metadata = {
  title: 'Code Trails — local-first code review',
  description: 'Score code quality, track recurring weaknesses, and sync your public GitHub history.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main className="mx-auto w-full max-w-5xl px-4 pb-20 pt-8 sm:px-6">{children}</main>
        <footer className="border-t border-zinc-200 py-6">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-zinc-400 sm:px-6">
            <span>Code Trails — work in progress</span>
            <span>All data stays in your browser</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
