'use client';

import { HelpCircle, BookOpen, ExternalLink } from 'lucide-react';

const KPI_HELP_ITEMS = [
  {
    name: 'ROAS (Return on Ad Spend)',
    formula: 'revenue / spend',
    description: 'The revenue generated for every unit of currency spent on advertising. A ROAS of 2.5x means ₹2.50 revenue per ₹1.00 ad spend.',
    diagnosis: 'Low ROAS indicates either high acquisition cost (high CPA) or low average order value relative to CPA.',
  },
  {
    name: 'CPA (Cost Per Acquisition)',
    formula: 'spend / purchases',
    description: 'The average advertising cost spent to generate one completed purchase.',
    diagnosis: 'High CPA stems from either expensive clicks (high CPC) or poor conversion rate (low CVR).',
  },
  {
    name: 'CTR (Click-Through Rate)',
    formula: '(clicks / impressions) * 100',
    description: 'The percentage of ad impressions that led to a click.',
    diagnosis: 'Low CTR indicates weak creative quality, audience fatigue, or poor offer relevance.',
  },
  {
    name: 'CPC (Cost Per Click)',
    formula: 'spend / clicks = CPM / (CTR * 10)',
    description: 'The average amount paid for each user click on the advertisement.',
    diagnosis: 'CPC increases when CPM rises or when CTR drops.',
  },
  {
    name: 'CVR (Conversion Rate)',
    formula: '(purchases / clicks) * 100',
    description: 'The percentage of ad clicks that resulted in a purchase.',
    diagnosis: 'Low CVR indicates landing page friction, weak offer, or audience mismatch.',
  },
  {
    name: 'CPM (Cost Per Mille)',
    formula: '(spend / impressions) * 1000',
    description: 'The average cost for 1,000 impressions in the ad platform auction.',
    diagnosis: 'CPM rises with high auction competition, seasonality, or during early learning days.',
  },
  {
    name: 'Frequency',
    formula: 'impressions / reach',
    description: 'The average number of times each unique person saw your ad.',
    diagnosis: 'High frequency (>3.2) triggers audience saturation and creative fatigue, causing CTR to decay.',
  },
  {
    name: 'Reach',
    formula: 'simulated unique people count',
    description: 'The number of unique individuals exposed to your ads.',
    diagnosis: 'Small audience sizes hit reach limits quickly, driving up frequency.',
  },
  {
    name: 'Impressions',
    formula: '(spend / cpm) * 1000',
    description: 'Total number of times your ad was rendered on screen.',
    diagnosis: 'Impressions scale with spend and fall when CPM increases.',
  },
];

export default function KpiHelpPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-12">
      <div>
        <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 px-3 py-1 rounded-full uppercase tracking-wider">
          Educational Reference
        </span>
        <h1 className="text-3xl font-extrabold text-text-primary mt-2">KPI Definitions & Diagnosis Guide</h1>
        <p className="text-text-secondary text-sm mt-1">
          Master the mathematical relationships between top-of-funnel delivery metrics and bottom-of-funnel profitability.
        </p>
      </div>

      <div className="space-y-4">
        {KPI_HELP_ITEMS.map((item) => (
          <div key={item.name} className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text-primary">{item.name}</h3>
              <span className="font-mono text-brand-400 bg-brand-500/10 px-2.5 py-1 rounded-lg text-xs">
                {item.formula}
              </span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">{item.description}</p>
            <div className="pt-2 text-xs border-t border-border-subtle text-accent-300">
              <strong>Diagnostic Tip:</strong> {item.diagnosis}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-surface-2 border border-border-subtle p-6 text-xs text-text-tertiary space-y-2">
        <p className="font-bold text-text-primary">Source Attribution & Educational Scope</p>
        <p>
          KPI formulas are aligned with standard industry definitions documented by Google Ads & Meta Ads.
          This product is a deterministic training simulation for learning paid-media decision making, not a live platform forecast.
        </p>
      </div>
    </div>
  );
}
