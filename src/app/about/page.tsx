import type { Metadata } from 'next';
import Link from 'next/link';
import { Art } from '@/components/art/art';
import { PublicHeader } from '@/components/shared/public-header';
import '@/components/run/run.css';
import '@/components/run/report.css';

export const metadata: Metadata = {
  title: 'About | GrowthLab',
  description: 'A free simulator for practising paid ads on Indian D2C economics, where the score is the money left after returns.',
};

export default function AboutPage() {
  return (
    <div className="ui frame">
      <PublicHeader />
      <main>
        <header className="brief-head has-art">
          <h1>Practise with money nobody can lose</h1>
          <Art name="kabu-hello" sizes="(max-width: 56rem) 92vw, 34vw" eager alt="Kabu, a courier pigeon in a red cap, waving beside a parcel." />
          <p className="demo-lead">GrowthLab lets you run ads for made-up Indian brands and see what is left after returns, GST and shipping. That is the number a founder asks about.</p>
        </header>
        <div className="report-body">
          <section className="report-two">
            <div>
              <h2>What makes it different</h2>
              <ul>
                <li><b>Scored on delivered profit.</b> The ads dashboard’s ROAS is shown, and it is often wrong.</li>
                <li><b>Built on Indian economics.</b> Cash on delivery, parcels that come back, GST and smaller towns.</li>
                <li><b>Nothing is graded by AI.</b> Fixed rules score every run and case, and the same choices always score the same.</li>
              </ul>
            </div>
            <div>
              <h2>What it is not</h2>
              <ul>
                <li>It is not a forecast. Every result is modelled, seeded from public benchmarks. <Link href="/methodology"><u>See every source</u></Link></li>
                <li>It is not a certificate, and no ad platform is involved.</li>
                <li>It is not for sale. Everything is free, for people 18 and over.</li>
              </ul>
            </div>
          </section>
          <section className="report-two">
            <div>
              <h2>Who made it</h2>
              <p>GrowthLab is a personal project by Chintala Praneeth. The brands are fictional, and so is Kabu, the pigeon who carries your parcels.</p>
            </div>
            <div className="brief-go">
              <Link href="/scenarios" className="btn btn-ink">Pick a campaign</Link>
              <Link href="/privacy">What happens to your data</Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
