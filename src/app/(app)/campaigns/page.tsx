'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FolderOpen, ArrowRight, PlusCircle, Award } from 'lucide-react';
import { formatCurrency, formatMultiplier } from '@/domain/simulation/metrics';

interface CampaignItem {
  id: string;
  title: string;
  status: string;
  currentDay: number;
  totalDays: number;
  finalScore: number | null;
  finalGrade: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function MyCampaignsPage() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/campaigns')
      .then(async (res) => {
        if (res.status === 401) {
          router.replace('/sign-in?callbackUrl=/campaigns');
          return null;
        }
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data)) setCampaigns(data);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">My Campaigns</h1>
          <p className="text-text-secondary mt-1">
            Resume active practice runs or review past completed reports.
          </p>
        </div>

        <Link
          href="/campaigns/new"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-brand-500/25 hover:scale-[1.02]"
        >
          <PlusCircle className="h-4 w-4" />
          New Campaign
        </Link>
      </div>

      {loading ? (
        <div className="text-center py-12 text-xs text-text-tertiary">Loading campaigns...</div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-12 text-center space-y-4">
          <FolderOpen className="h-12 w-12 text-text-tertiary mx-auto" />
          <div>
            <h3 className="text-lg font-bold text-text-primary">No campaigns yet</h3>
            <p className="text-xs text-text-secondary mt-1">
              Start a scenario from the catalogue or create a custom practice run.
            </p>
          </div>
          <Link
            href="/scenarios"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-600 transition-colors"
          >
            Browse Scenarios
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-1 border border-border-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-surface-2 text-text-primary uppercase border-b border-border-subtle">
                <tr>
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Grade & Score</th>
                  <th className="px-4 py-3">Last Updated</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-2/40">
                    <td className="px-4 py-3 font-bold text-text-primary">{c.title}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        c.status === 'ACTIVE' ? 'bg-success/15 text-success' :
                        c.status === 'COMPLETED' ? 'bg-brand-500/15 text-brand-400' :
                        c.status === 'PAUSED' ? 'bg-warning/15 text-warning' :
                        'bg-surface-3 text-text-secondary'
                      }`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-text-secondary">
                      Day {c.currentDay} / {c.totalDays}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {c.finalGrade ? (
                        <span className={`grade-${c.finalGrade}`}>
                          Grade {c.finalGrade} ({c.finalScore} pts)
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-tertiary">
                      {new Date(c.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={c.status === 'COMPLETED' ? `/campaigns/${c.id}/report` : `/campaigns/${c.id}`}
                        className="inline-flex items-center gap-1 text-brand-400 font-bold hover:text-brand-300 transition-colors"
                      >
                        {c.status === 'COMPLETED' ? 'View Report' : 'Open Command Centre'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
