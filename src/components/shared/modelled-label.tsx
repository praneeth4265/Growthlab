import Link from 'next/link';

/** Required on every simulated metric: says the numbers are modelled and links to the sources. */
export function ModelledLabel({ className = '' }: { className?: string }) {
  return (
    <Link href="/methodology" className={`text-[10px] text-text-tertiary underline-offset-2 hover:underline ${className}`}>
      Modelled. Seeded from public benchmarks. See the sources
    </Link>
  );
}
