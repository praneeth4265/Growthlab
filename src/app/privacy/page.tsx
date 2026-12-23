import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicHeader } from '@/components/shared/public-header';
import { CookieSettingsButton } from '@/components/consent/consent-manager';
import { CONSENT_VERSION } from '@/lib/consent';

export const metadata: Metadata = {
  title: 'Privacy notice | GrowthLab',
  description: 'What data the simulator collects, why, who processes it, how long it is kept, and how to withdraw consent or delete your account.',
};

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const UPDATED = '23 December 2026';

const ITEMS: Array<{ what: string; why: string; basis: string; kept: string }> = [
  { what: 'Name and email address', why: 'Your account, sign-in, and replies to your requests', basis: 'Needed to provide the service', kept: 'Until you delete your account' },
  { what: 'Password (stored only as a one-way hash), or your Google sign-in', why: 'Signing you in', basis: 'Needed to provide the service', kept: 'Until you delete your account' },
  { what: '"18 or older: yes or no"', why: 'The site is for adults only. Your date of birth is checked in your browser and never sent or stored', basis: 'Needed to provide the service', kept: 'Until you delete your account' },
  { what: 'Your practice: runs, daily decisions, case answers, daily five, scores, batch membership', why: 'Running the simulator, your progress, points, badges, personal bests and streak', basis: 'Needed to provide the service', kept: 'Until you delete your account' },
  { what: 'Playing as a guest: a random account number, your runs, case answers and daily five. No name or email', why: 'Letting you play before you make an account. If you sign up, this becomes your account', basis: 'Needed to provide the service', kept: 'Deleted after 30 days without a visit, or kept with your account if you make one' },
  { what: 'Where you first came from: campaign tags in the link, an invite code, the referring website', why: 'Knowing which channels bring learners', basis: 'Needed to run and improve the service; contains no identifier on its own', kept: 'Until you delete your account (90 days in the cookie)' },
  { what: 'Event log: names of actions such as "case completed", with an event id and coarse details (no email, no scores, no money values)', why: 'Counting how the product is used', basis: 'Needed to run the service; browser events only with analytics or ads consent', kept: 'Kept without your user id after you delete your account' },
  { what: 'Your cookie choices (version and time)', why: 'Proof of what you agreed to', basis: 'Legal duty', kept: 'Kept without your user id after you delete your account' },
  { what: 'IP address and browser details', why: 'Security checks, rate limits and bot checks. Rate-limit records store only a hash of the IP', basis: 'Needed to keep the service secure', kept: 'Rate-limit records: up to 2 days' },
  { what: 'Analytics cookies (optional)', why: 'Google Analytics via Google Tag Manager, and Vercel Analytics: which pages help', basis: 'Your consent, off by default', kept: 'As set by those services; turning analytics off stops new collection' },
  { what: 'Ads measurement (optional, 18+ only)', why: 'Meta Pixel and Conversions API tell Meta when someone who saw our ad finished the demo or signed up. Sent: event name, event id, IP address, browser, Meta cookies and a hashed id. Never sent: scores, answers or money values', basis: 'Your consent, off by default', kept: 'As set by Meta; turning it off stops new collection' },
  { what: 'Where you study or work (optional)', why: 'Seeing which colleges and companies use the simulator. The organisation, not you, is looked up from its public website or a company database', basis: 'Your choice to add it', kept: 'Until you remove it or delete your account' },
  { what: 'Contact permission (optional): name, email, organisation, a usage score and route', why: 'The maker may email you about feedback or bringing the simulator to your college or team. Kept in a CRM (HubSpot)', basis: 'Your consent, off by default', kept: 'Until you turn it off or delete your account; then deleted from the CRM too' },
  { what: 'AI explanation of a finished run (when you ask for one)', why: 'Plain-language summary. Only the run’s numbers go to the AI provider, never your name, email or answers', basis: 'Needed to provide the feature you asked for', kept: 'Stored with the run until you delete it' },
  { what: 'Weekly case email (optional)', why: 'One email a week with the case of the week, while email outreach runs', basis: 'Your consent, off by default', kept: 'Until you unsubscribe or delete your account' },
];

const PROCESSORS = [
  ['Vercel', 'Hosting'],
  ['Turso', 'Database'],
  ['Google', 'Sign-in (if you choose it); Analytics (only with consent)'],
  ['Meta', 'Ads measurement (only with consent, 18+)'],
  ['Cloudflare', 'Turnstile bot check on sign-up'],
  ['Brevo', 'The weekly email and its list (only if you opt in)'],
  ['HubSpot', 'Contact records (only if you allow contact)'],
  ['n8n (self-hosted by the maker)', 'Moves contact and organisation data between the app, HubSpot and Brevo'],
  ['Anthropic', 'Writes the optional AI explanation from your run’s numbers; reads public college web pages for organisation details'],
  ['Firecrawl', 'Fetches public college web pages (organisation data only)'],
  ['People Data Labs', 'Company details from a company website (organisation data only)'],
];

export default function PrivacyPage() {
  return (
    <div className="ui frame">
      <PublicHeader />
      <main className="doc">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary">Privacy notice</h1>
          <p className="mt-2">Last updated {UPDATED} · notice version {CONSENT_VERSION}</p>
          <p className="mt-3">
            GrowthLab is a free paid-ads practice simulator for people aged 18 and over. It is a personal portfolio project
            by Chintala Praneeth, who decides how your data is used (the data fiduciary under India&apos;s Digital Personal
            Data Protection Act, 2023).
          </p>
        </div>

        <section aria-labelledby="what" className="space-y-3">
          <h2 id="what" className="text-lg font-bold text-text-primary">What we collect and why</h2>
          <div className="overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-2 text-text-primary">
                <tr><th scope="col" className="p-3">Data</th><th scope="col" className="p-3">Purpose</th><th scope="col" className="p-3">Basis</th><th scope="col" className="p-3">How long</th></tr>
              </thead>
              <tbody>
                {ITEMS.map(i => (
                  <tr key={i.what} className="border-t border-border-subtle align-top">
                    <td className="p-3 text-text-primary">{i.what}</td><td className="p-3">{i.why}</td><td className="p-3">{i.basis}</td><td className="p-3">{i.kept}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>We do not sell your data, show third-party ads on this site, or use your data for personalised ads.</p>
        </section>

        <section aria-labelledby="who" className="space-y-3">
          <h2 id="who" className="text-lg font-bold text-text-primary">Who processes it for us</h2>
          <ul className="list-disc pl-5 space-y-1">
            {PROCESSORS.map(([name, role]) => <li key={name}><span className="text-text-primary">{name}</span>: {role}</li>)}
          </ul>
          <p>If we add a service that handles your data, we update this notice first, and ask you again where consent is needed.</p>
        </section>

        <section aria-labelledby="choices" className="space-y-3">
          <h2 id="choices" className="text-lg font-bold text-text-primary">Your choices and rights</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Change or withdraw cookie consent at any time: <CookieSettingsButton className="text-brand-400 underline" />. Withdrawing is as easy as giving it.</li>
            <li>Stop the weekly email from the link in any email, or in <Link href="/settings" className="text-brand-400 underline">Settings</Link>.</li>
            <li>See and correct your data, or delete your account and everything in it, in <Link href="/settings" className="text-brand-400 underline">Settings</Link>. Deletion is immediate and cannot be undone.</li>
            <li>Ask a question or raise a complaint with the contact below. We reply within 30 days. If you are not satisfied, you can complain to the Data Protection Board of India.</li>
          </ul>
        </section>

        <section aria-labelledby="children" className="space-y-3">
          <h2 id="children" className="text-lg font-bold text-text-primary">Under 18</h2>
          <p>The site is not for anyone under 18. If we learn that an account belongs to someone under 18, we delete it.</p>
        </section>

        <section aria-labelledby="contact" className="space-y-3">
          <h2 id="contact" className="text-lg font-bold text-text-primary">Contact and grievances</h2>
          <p>
            {CONTACT
              ? <>Email <a href={`mailto:${CONTACT}`} className="text-brand-400 underline">{CONTACT}</a>. We reply within 30 days.</>
              : <>The contact address will be published here before sign-ups open.</>}
          </p>
        </section>
      </main>
    </div>
  );
}
