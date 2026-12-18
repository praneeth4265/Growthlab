import Link from 'next/link';
import { TrendingUp } from 'lucide-react';

/** Header for public pages (no sign-in needed). */
export function PublicHeader() {
  return (
    <header className="sticky top-0 z-50 glass-strong border-b border-border-subtle">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-400 to-accent-500">
            <TrendingUp className="h-4 w-4 text-white" aria-hidden="true" />
          </span>
          <span className="text-base font-extrabold text-text-primary">GrowthLab</span>
        </Link>
        <nav aria-label="Public" className="flex items-center gap-3 sm:gap-4 text-xs font-semibold">
          <Link href="/demo" className="text-text-secondary hover:text-text-primary">Try the demo</Link>
          <Link href="/break-even" className="text-text-secondary hover:text-text-primary">Break-even</Link>
          <Link href="/methodology" className="hidden sm:inline text-text-secondary hover:text-text-primary">Methodology</Link>
          <Link href="/sign-up" className="rounded-lg bg-brand-500 px-3 py-1.5 text-white">Sign up free</Link>
        </nav>
      </div>
    </header>
  );
}
