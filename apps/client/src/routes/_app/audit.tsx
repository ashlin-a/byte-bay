import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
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

const PAGE_SIZE = 50;

function AuditPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ActionFilter>('all');
  const [offset, setOffset] = useState(0);
  const [allEvents, setAllEvents] = useState<AuditEvent[]>([]);

  const {
    data: page = [],
    isLoading,
    isFetching,
  } = useQuery<AuditEvent[]>({
    queryKey: ['audit-events', filter, offset],
    queryFn: () =>
      auditApi.list({
        ...(filter !== 'all' ? { action: filter } : {}),
        limit: String(PAGE_SIZE),
        offset: String(offset),
      }),
  });

  useEffect(() => {
    if (offset === 0) {
      setAllEvents(page);
    } else {
      setAllEvents((prev) => [...prev, ...page]);
    }
  }, [page, offset]);

  const hasMore = page.length === PAGE_SIZE;

  const handleFilterChange = (next: ActionFilter) => {
    setFilter(next);
    setOffset(0);
    setAllEvents([]);
  };

  const events = allEvents;

  return (
    <div className="bg-wabi-bg flex h-full w-full flex-col overflow-hidden font-sans">
      <TopBar />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 overflow-y-auto px-7 py-7"
      >
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-wabi-text font-serif text-[28px] font-normal">
            Audit Log
          </h1>
          <button
            className="border-wabi-border text-wabi-muted hover:bg-wabi-card focus-visible:ring-wabi-accent cursor-pointer rounded-lg border bg-transparent px-4 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2"
            onClick={() => navigate({ to: '/files' })}
          >
            ← Back to files
          </button>
        </div>

        {/* Filter pills */}
        <div
          className="mb-5 flex flex-wrap gap-2"
          role="group"
          aria-label="Filter by action"
        >
          {ACTION_FILTERS.map((a) => (
            <button
              key={a}
              aria-pressed={filter === a}
              className={`focus-visible:ring-wabi-accent cursor-pointer rounded-full border px-3.5 py-1.5 font-sans text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                filter === a
                  ? 'bg-wabi-text text-wabi-bg border-wabi-text'
                  : 'text-wabi-muted border-wabi-border hover:bg-wabi-card bg-transparent'
              } `}
              onClick={() => handleFilterChange(a)}
            >
              {a.charAt(0).toUpperCase() + a.slice(1)}
            </button>
          ))}
        </div>

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {isLoading
            ? 'Loading events…'
            : `Showing ${filter === 'all' ? 'all' : filter} events: ${events.length} result${events.length === 1 ? '' : 's'}`}
        </div>

        {isLoading ? (
          <p className="text-wabi-muted text-[13px]">Loading…</p>
        ) : events.length === 0 ? (
          <p className="text-wabi-muted text-[13px]">No events found.</p>
        ) : (
          <table className="w-full border-collapse" role="table">
            <thead>
              <tr>
                <th className="text-wabi-muted border-wabi-border border-b px-3 py-2 text-left text-[11px] uppercase tracking-wider">
                  Timestamp
                </th>
                <th className="text-wabi-muted border-wabi-border border-b px-3 py-2 text-left text-[11px] uppercase tracking-wider">
                  Action
                </th>
                <th className="text-wabi-muted border-wabi-border border-b px-3 py-2 text-left text-[11px] uppercase tracking-wider">
                  File
                </th>
                <th className="text-wabi-muted border-wabi-border border-b px-3 py-2 text-left text-[11px] uppercase tracking-wider">
                  User
                </th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const color = actionColors[event.action] ?? '#8A8278';
                return (
                  <tr key={event.id}>
                    <td className="py-2.75 text-wabi-muted border-wabi-border border-b px-3 font-mono text-[12px]">
                      {new Date(event.createdAt).toLocaleString('en-GB')}
                    </td>
                    <td className="py-2.75 text-wabi-text border-wabi-border border-b px-3 text-[13px]">
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                        style={{ background: `${color}20`, color }}
                      >
                        {event.action}
                      </span>
                    </td>
                    <td className="py-2.75 text-wabi-text border-wabi-border border-b px-3 text-[13px]">
                      {event.fileId ?? '—'}
                    </td>
                    <td className="py-2.75 text-wabi-muted border-wabi-border border-b px-3 text-[13px]">
                      {event.userId ?? '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {hasMore && (
          <div className="mt-5 flex justify-center">
            <button
              disabled={isFetching}
              className="border-wabi-border text-wabi-muted hover:bg-wabi-card focus-visible:ring-wabi-accent cursor-pointer rounded-lg border bg-transparent px-5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50"
              onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
            >
              {isFetching ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
