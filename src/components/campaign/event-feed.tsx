'use client';

import { Newspaper, Bell } from 'lucide-react';

interface EventFeedProps {
  events: Array<{
    dayNumber: number;
    eventKey: string;
    visibleHeadline: string;
  }>;
}

export function EventFeed({ events }: EventFeedProps) {
  if (events.length === 0) {
    return (
      <div className="rounded-2xl bg-surface-1 border border-border-subtle p-5">
        <div className="flex items-center gap-2 mb-3">
          <Newspaper className="h-4.5 w-4.5 text-brand-400" />
          <h3 className="text-base font-bold text-text-primary">Market Signals</h3>
        </div>
        <p className="text-xs text-text-tertiary">No market events have occurred yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <Newspaper className="h-4.5 w-4.5 text-brand-400" />
        <h3 className="text-base font-bold text-text-primary">Market Signals</h3>
      </div>

      <div className="space-y-2">
        {events.map((event, idx) => (
          <div
            key={`${event.dayNumber}-${event.eventKey}-${idx}`}
            className="flex items-start gap-3 rounded-xl bg-surface-2/60 border border-border-subtle p-3 text-xs"
          >
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 mt-0.5">
              <Bell className="h-3.5 w-3.5" />
            </div>
            <div>
              <span className="font-bold text-brand-400">Day {event.dayNumber}: </span>
              <span className="text-text-primary font-medium">{event.visibleHeadline}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
