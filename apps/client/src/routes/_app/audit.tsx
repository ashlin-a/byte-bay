import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { auditApi, type AuditEvent } from '../../lib/api';
import { TopBar } from '../../components/TopBar';

export const Route = createFileRoute('/_app/audit')({
  component: AuditPage,
});

const ACTION_FILTERS = [
  'all',
  'upload',
  'share',
  'delete',
  'download',
  'rename',
] as const;
type ActionFilter = (typeof ACTION_FILTERS)[number];

const actionColors: Record<string, string> = {
  upload: '#5A8A7E',
  share: '#5A7A9E',
  delete: '#B85A4A',
  download: '#7A6A9E',
  rename: '#9E8A5A',
};

function AuditPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ActionFilter>('all');

  const { data: events = [], isLoading } = useQuery<AuditEvent[]>({
    queryKey: ['audit-events', filter],
    queryFn: () =>
      auditApi.list(filter !== 'all' ? { action: filter } : undefined),
  });

  return (
    <div className="w-full h-full bg-wabi-bg font-sans flex flex-col overflow-hidden">
      <TopBar />

      <main className="flex-1 px-7 py-7 overflow-y-auto">
        <div className="flex justify-between items-center mb-5">
          <h1 className="font-serif text-[28px] text-wabi-text font-normal">
            Audit Log
          </h1>
          <button
            className="px-4 py-2 border border-wabi-border rounded-lg text-[13px] text-wabi-muted bg-transparent cursor-pointer hover:bg-wabi-card transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
            onClick={() => navigate({ to: '/files' })}
          >
            ← Back to files
          </button>
        </div>

        {/* Filter pills */}
        <div
          className="flex gap-2 mb-5 flex-wrap"
          role="group"
          aria-label="Filter by action"
        >
          {ACTION_FILTERS.map((a) => (
            <button
              key={a}
              aria-pressed={filter === a}
              className={`
                px-3.5 py-1.5 rounded-full border text-[12px] font-sans cursor-pointer transition-colors
                focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none
                ${
                  filter === a
                    ? 'bg-wabi-text text-wabi-bg border-wabi-text'
                    : 'bg-transparent text-wabi-muted border-wabi-border hover:bg-wabi-card'
                }
              `}
              onClick={() => setFilter(a)}
            >
              {a.charAt(0).toUpperCase() + a.slice(1)}
            </button>
          ))}
        </div>

        {isLoading ? (
          <p className="text-[13px] text-wabi-muted">Loading…</p>
        ) : events.length === 0 ? (
          <p className="text-[13px] text-wabi-muted">No events found.</p>
        ) : (
          <table className="w-full border-collapse" role="table">
            <thead>
              <tr>
                <th className="text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border">
                  Timestamp
                </th>
                <th className="text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border">
                  Action
                </th>
                <th className="text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border">
                  File
                </th>
                <th className="text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border">
                  User
                </th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const color = actionColors[event.action] ?? '#8A8278';
                return (
                  <tr key={event.id}>
                    <td className="px-3 py-[11px] text-[12px] text-wabi-muted font-mono border-b border-wabi-border">
                      {new Date(event.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-[11px] text-[13px] text-wabi-text border-b border-wabi-border">
                      <span
                        className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                        style={{ background: `${color}20`, color }}
                      >
                        {event.action}
                      </span>
                    </td>
                    <td className="px-3 py-[11px] text-[13px] text-wabi-text border-b border-wabi-border">
                      {event.fileId ?? '—'}
                    </td>
                    <td className="px-3 py-[11px] text-[13px] text-wabi-muted border-b border-wabi-border">
                      {event.userId ?? '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </main>
    </div>
  );
}
