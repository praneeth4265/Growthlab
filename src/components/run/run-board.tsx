'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DayTrack } from './day-track';
import { describeDecision } from './decisions';
import { METRICS, PHASE, PROFIT, inr, type RunDay } from './metrics';
import './run.css';

interface Props {
  title: string;
  days: RunDay[];
  totalDays: number;
  totalBudget: number;
  /** The ROAS that breaks even once returns, GST and fees are paid. */
  need: number | null;
  events?: Array<{ dayNumber: number; visibleHeadline: string }>;
  decisions?: Array<{ dayNumber: number; type: string; payload: unknown }>;
  actions?: React.ReactNode;
  /** Leaves out the full number list, for someone's first days. */
  simple?: boolean;
  /** Plain-words account of the latest day. */
  story?: React.ReactNode;
  /** The decision desk, or whatever replaces it when the run is not active. */
  children?: React.ReactNode;
}

/** A run in one screen: money so far, a block per day, and both sides of the selected day. */
export function RunBoard({ title, days, totalDays, totalBudget, need, events = [], decisions = [], actions, simple, story, children }: Props) {
  const latest = days[days.length - 1];
  const hasStore = Boolean(latest?.store);
  const [metricKey, setMetricKey] = useState(hasStore ? PROFIT.key : 'roas');
  // Remembering which day was newest when a day was picked brings the board back to today after the next run.
  const [picked, setPicked] = useState({ day: latest?.dayNumber ?? 1, at: days.length });
  if (!latest) return null;

  const selected = picked.at === days.length ? picked.day : latest.dayNumber;
  const day = days.find(d => d.dayNumber === selected) ?? latest;
  const before = days.find(d => d.dayNumber === day.dayNumber - 1);
  const metric = metricKey === PROFIT.key ? PROFIT : METRICS.find(m => m.key === metricKey)!;
  const value = metric.get(day);
  const s = day.store;
  const spent = days.reduce((n, d) => n + d.spend, 0);
  const profit = days.reduce((n, d) => n + (d.store?.deliveredProfit ?? 0), 0);
  const news = events.filter(e => e.dayNumber === day.dayNumber);
  const change = decisions.find(d => d.dayNumber === day.dayNumber - 1);
  const pick = (n: number) => setPicked({ day: n, at: days.length });

  return (
    <div className="run">
      <header className="run-top">
        <div className="run-head">
          <h1>{title}</h1>
          {actions && <div className="run-actions">{actions}</div>}
        </div>
        <div className="run-money" aria-live="polite">
          <p>
            <strong data-loss={hasStore && profit < 0}>{hasStore ? inr(profit) : inr(spent)}</strong>
            <span>{hasStore ? 'profit after ads so far, counting delivered orders only' : 'spent on ads so far'}</span>
          </p>
          <p><b>Day {latest.dayNumber}</b> of {totalDays}<br />{inr(Math.max(totalBudget - spent, 0))} of the budget left</p>
        </div>
        <p className="run-metric"><b>{metric.label}, day {day.dayNumber}: {value === null ? 'none' : metric.show(value)}</b> {metric.meaning}</p>
        <DayTrack days={days} totalDays={totalDays} metric={metric} selected={day.dayNumber} onSelect={pick}
          mark={metric.key === 'roas' && need ? { value: need, label: `${need.toFixed(2)}× breaks even` } : null} />
      </header>

      <div className="run-body">
        <section className="run-day" aria-labelledby="run-day-title">
          <h2 id="run-day-title">Day {day.dayNumber}</h2>
          {day === latest && story}
          {(news.length > 0 || change || day.learningPhase) && (
            <ul className="run-facts">
              {news.map(e => <li key={e.visibleHeadline}><b>News</b> {e.visibleHeadline}</li>)}
              {change && <li><b>You changed</b> {describeDecision(change)}</li>}
              {day.learningPhase && <li><b>Ad set</b> {PHASE[day.learningPhase]}</li>}
            </ul>
          )}
          {s && (
            <table className="run-sides">
              <thead><tr><td /><th scope="col">Ads dashboard says</th><th scope="col">Your store says</th></tr></thead>
              <tbody>
                <tr><th scope="row">Orders</th><td>{day.purchases}</td><td>{s.orders} <small>{s.deliveredOrders} delivered, {s.rtoOrders} came back</small></td></tr>
                <tr><th scope="row">Result</th><td>{day.roas.toFixed(2)}× <small>ROAS</small></td><td data-loss={s.deliveredProfit < 0}>{inr(s.deliveredProfit)} <small>after ads</small></td></tr>
                <tr><th scope="row">Cash on delivery</th><td><small>Not shown</small></td><td>{Math.round(s.codShare * 100)}% <small>of orders</small></td></tr>
              </tbody>
            </table>
          )}
        </section>

        <div className="run-desk">{children}</div>

        {!simple && <section className="run-numbers" aria-labelledby="run-numbers-title">
          <h2 id="run-numbers-title">The numbers</h2>
          <p>Pick one to see it day by day in the chart.</p>
          <div>
            {(hasStore ? [PROFIT, ...METRICS] : METRICS).map(m => {
              const v = m.get(day);
              const p = before ? m.get(before) : null;
              const by = v !== null && p !== null ? v - p : null;
              // A percentage of a profit near zero means little, so profit moves are in rupees.
              const size = by === null ? '' : m.key === 'profit' ? inr(Math.abs(by)) : p ? `${Math.abs((by / p) * 100).toFixed(0)}%` : '';
              return (
                <button key={m.key} type="button" aria-pressed={m.key === metric.key} onClick={() => setMetricKey(m.key)}>
                  <span>{m.label}</span>
                  <strong data-loss={m.key === 'profit' && (v ?? 0) < 0}>{v === null ? 'None' : m.show(v)}</strong>
                  <small>{by === null || !size ? ' ' : size === '0%' || size === '₹0' ? 'Same as the day before' : `${by > 0 ? '↑' : '↓'} ${size} on the day before`}</small>
                </button>
              );
            })}
          </div>
        </section>}

        {days.length > 1 && (
          <section className="run-log" aria-labelledby="run-log-title">
            <h2 id="run-log-title">So far</h2>
            <div className="run-scroll" tabIndex={0} role="region" aria-label="Every day of this run">
              <table>
                <thead><tr><th scope="col">Day</th><th scope="col">You changed</th><th scope="col">News</th><th scope="col">Spend</th><th scope="col">ROAS</th>{hasStore && <th scope="col">Profit after ads</th>}</tr></thead>
                <tbody>
                  {[...days].reverse().map(d => {
                    const c = decisions.find(x => x.dayNumber === d.dayNumber - 1);
                    return (
                      <tr key={d.dayNumber}>
                        <th scope="row">{d.dayNumber}</th>
                        <td>{c ? describeDecision(c) : 'First day'}</td>
                        <td>{events.filter(e => e.dayNumber === d.dayNumber).map(e => e.visibleHeadline).join(' ')}</td>
                        <td>{inr(d.spend)}</td><td>{d.roas.toFixed(2)}×</td>
                        {hasStore && <td data-loss={(d.store?.deliveredProfit ?? 0) < 0}>{inr(d.store?.deliveredProfit ?? 0)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
        <p className="run-note">Modelled. Seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>
      </div>
    </div>
  );
}
