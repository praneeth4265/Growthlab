/* eslint-disable @next/next/no-img-element -- both sizes are made ahead of time, so there is nothing left for the optimiser to do */

/** A square still life from public/art. Decorative unless `alt` says what it shows. */
export function Art({ name, sizes, alt = '', eager, className }: { name: string; sizes: string; alt?: string; eager?: boolean; className?: string }) {
  return (
    <img
      src={`/art/${name}-480.webp`} srcSet={`/art/${name}-480.webp 480w, /art/${name}-1000.webp 1000w`} sizes={sizes}
      width={1000} height={1000} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={className}
    />
  );
}

const CATEGORY: Record<string, string> = { FASHION: 'fashion', BEAUTY: 'beauty', NUTRACEUTICALS: 'nutra' };
const SITUATION: Record<string, string> = { LAUNCH: 'launch', SCALE: 'scale', FESTIVE: 'festive', PROFIT_FIX: 'profit-fix' };
/** The picture for a campaign, from what it sells and what is happening to it. */
export const campaignArt = (category: string, situation: string) => `${CATEGORY[category] ?? 'fashion'}-${SITUATION[situation] ?? 'launch'}`;
export const caseArt = (slug: string) => `case-${slug}`;
/** Campaign slugs read "fashion-launch", "beauty-profit-fix" and so on; the pictures are named the same way. */
export const briefArt = (slug: string | undefined) => {
  const m = /^(fashion|beauty|nutra\w*)-(launch|scale|festive|profit-fix)$/.exec(slug ?? '');
  return m ? `${m[1].startsWith('nutra') ? 'nutra' : m[1]}-${m[2]}` : 'fashion-launch';
};
