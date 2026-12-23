'use client';

import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from 'recharts';
import { Table, BarChart2 } from 'lucide-react';
import { formatCurrency, formatPercent, formatMultiplier } from '@/domain/simulation/metrics';

interface MetricTrendChartProps {
  days: Array<{
    dayNumber: number;
    spend: number;
    impressions: number;
    clicks: number;
    purchases: number;
    revenue: number;
    cpm: number;
    ctrPercent: number;
    cpc: number;
    conversionRatePercent: number;
    cpa: number | null;
    roas: number;
    frequency: number;
  }>;
}

type MetricKey = 'roas' | 'ctrPercent' | 'cpa' | 'frequency' | 'conversionRatePercent' | 'cpm' | 'spend';

const METRIC_OPTIONS: Array<{ key: MetricKey; label: string; format: (v: number) => string }> = [
  { key: 'roas', label: 'ROAS', format: v => formatMultiplier(v) },
  { key: 'ctrPercent', label: 'CTR (%)', format: v => formatPercent(v) },
  { key: 'cpa', label: 'CPA (₹)', format: v => formatCurrency(v) },
  { key: 'frequency', label: 'Frequency', format: v => formatMultiplier(v) },
  { key: 'conversionRatePercent', label: 'CVR (%)', format: v => formatPercent(v) },
  { key: 'cpm', label: 'CPM (₹)', format: v => formatCurrency(v) },
  { key: 'spend', label: 'Spend (₹)', format: v => formatCurrency(v) },
];

export function MetricTrendChart({ days }: MetricTrendChartProps) {
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('roas');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  const metricMeta = METRIC_OPTIONS.find(m => m.key === selectedMetric)!;

  const chartData = days.map(d => ({
    day: `Day ${d.dayNumber}`,
    value: d[selectedMetric] ?? 0,
  }));

  return (
    <div className="rounded-2xl bg-surface-1 border border-border-subtle p-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div>
          <h3 className="text-base font-bold text-text-primary">Performance Trend</h3>
          <p className="text-xs text-text-secondary">Track metric movements across campaign days</p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={selectedMetric}
            onChange={(e) => setSelectedMetric(e.target.value as MetricKey)}
            className="rounded-xl bg-surface-2 border border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-primary outline-none focus:border-brand-500"
          >
            {METRIC_OPTIONS.map(opt => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-xl bg-surface-2 border border-border-subtle p-0.5">
            <button
              onClick={() => setViewMode('chart')}
              className={`p-1.5 rounded-lg text-xs font-medium transition-all ${
                viewMode === 'chart' ? 'bg-brand-500 text-white shadow' : 'text-text-secondary hover:text-text-primary'
              }`}
              title="Chart View"
            >
              <BarChart2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs font-medium transition-all ${
                viewMode === 'table' ? 'bg-brand-500 text-white shadow' : 'text-text-secondary hover:text-text-primary'
              }`}
              title="Table View"
            >
              <Table className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'chart' ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
              <XAxis dataKey="day" stroke="var(--color-text-tertiary)" tick={{ fontSize: 11 }} />
              <YAxis stroke="var(--color-text-tertiary)" tick={{ fontSize: 11 }} />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: 'var(--color-surface-1)',
                  borderColor: 'var(--color-border-default)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: 'white',
                }}
                formatter={(value: any) => [metricMeta.format(Number(value) || 0), metricMeta.label]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--color-brand-500)"
                strokeWidth={3}
                dot={{ fill: 'var(--color-brand-500)', r: 4 }}
                activeDot={{ r: 6, fill: 'var(--color-danger)' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left text-text-secondary">
            <thead className="bg-surface-2 text-text-primary border-b border-border-subtle">
              <tr>
                <th className="px-3 py-2">Day</th>
                <th className="px-3 py-2">ROAS</th>
                <th className="px-3 py-2">CTR</th>
                <th className="px-3 py-2">CPA</th>
                <th className="px-3 py-2">Frequency</th>
                <th className="px-3 py-2">CVR</th>
                <th className="px-3 py-2">Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {days.map(d => (
                <tr key={d.dayNumber} className="hover:bg-surface-2/40">
                  <td className="px-3 py-2 font-bold text-text-primary">Day {d.dayNumber}</td>
                  <td className="px-3 py-2 font-mono text-brand-400">{formatMultiplier(d.roas)}</td>
                  <td className="px-3 py-2 font-mono">{formatPercent(d.ctrPercent)}</td>
                  <td className="px-3 py-2 font-mono">{d.cpa !== null ? formatCurrency(d.cpa) : '—'}</td>
                  <td className="px-3 py-2 font-mono">{formatMultiplier(d.frequency)}</td>
                  <td className="px-3 py-2 font-mono">{formatPercent(d.conversionRatePercent)}</td>
                  <td className="px-3 py-2 font-mono">{formatCurrency(d.spend)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
