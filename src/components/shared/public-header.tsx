import Link from 'next/link';
import { HeaderAction } from './header-action';

/** Header for pages anyone can open. */
export function PublicHeader() {
  return (
    <header className="ui bar">
      <div>
        <Link href="/" className="wordmark">GrowthLab</Link>
        <nav aria-label="Main">
          <Link href="/demo">Play the demo</Link>
          <Link href="/break-even">Break-even planner</Link>
          <Link href="/methodology">Sources</Link>
        </nav>
        <details className="only-small">
          <summary>Menu</summary>
          <div className="menu">
            <Link href="/demo">Play the demo</Link>
            <Link href="/break-even">Break-even planner</Link>
            <Link href="/methodology">Sources</Link>
          </div>
        </details>
        <HeaderAction />
      </div>
    </header>
  );
}
