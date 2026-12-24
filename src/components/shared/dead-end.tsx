import Link from 'next/link';
import { Art } from '@/components/art/art';

/** When a link leads nowhere: say so, and give somewhere to go. The picture stays lazy: Next.js ships not-found with every page, and an eager one would load on all of them. */
export function DeadEnd({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="dead-end">
      <Art name="kabu-worried" sizes="16rem" />
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
        <div>{actions ?? <><Link href="/scenarios" className="btn btn-ink">See the campaigns</Link><Link href="/" className="btn btn-line">Home</Link></>}</div>
      </div>
    </div>
  );
}
