import { DeadEnd } from '@/components/shared/dead-end';
import { PublicHeader } from '@/components/shared/public-header';

export default function NotFound() {
  return (
    <div className="ui frame">
      <PublicHeader />
      <main><DeadEnd title="This page is not here">The link may be old, or typed slightly wrong.</DeadEnd></main>
    </div>
  );
}
