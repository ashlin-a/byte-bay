import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { sharedLinksApi, type ResolvedSharedLink } from '../../lib/api';
import { FileIcon, mimeToIconType } from '../../components/FileIcon';
import { tokens } from '../../lib/tokens';

export const Route = createFileRoute('/share/$token')({
  component: PublicSharePage,
});

function formatBytes(bytes: number | null): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function PublicSharePage() {
  const { token } = Route.useParams();

  const { data, isLoading, isError, error } = useQuery<ResolvedSharedLink>({
    queryKey: ['shared-link', token],
    queryFn: () => sharedLinksApi.resolve(token),
    retry: false,
  });

  const handleDownload = () => {
    // Public share download — link resolves to file data
    // For now open the same page; actual download would require
    // a public presigned URL returned by the API resolve endpoint
    if (data?.file) {
      alert(
        'Download functionality requires authenticated presigned URL. Sign in to download.',
      );
    }
  };

  return (
    <div className="w-full h-full bg-wabi-bg font-sans flex flex-col">
      {/* Header */}
      <header className="px-10 py-5 border-b border-wabi-border bg-wabi-surface">
        <span className="font-serif text-[20px] text-wabi-text font-semibold">
          ByteBay
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center p-8">
        {isLoading && <p className="text-[14px] text-wabi-muted">Loading…</p>}

        {isError && (
          <div className="bg-wabi-surface border border-wabi-border rounded-2xl px-14 py-12 text-center max-w-[380px] shadow-[0_4px_24px_rgba(42,37,32,0.07)]">
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke={tokens.border}
              strokeWidth="1.5"
              className="mx-auto mb-5"
              aria-hidden
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <h1 className="font-serif text-[22px] text-wabi-text mb-2">
              Link unavailable
            </h1>
            <p className="text-[13px] text-wabi-muted">
              {(error as Error)?.message?.includes('410')
                ? 'This link has expired or been revoked.'
                : 'This shared link could not be found.'}
            </p>
          </div>
        )}

        {data && (
          <div className="bg-wabi-surface border border-wabi-border rounded-2xl px-14 py-12 text-center shadow-[0_4px_24px_rgba(42,37,32,0.07)]">
            <FileIcon type={mimeToIconType(data.file.mimeType)} size={56} />
            <h1 className="font-serif text-[26px] text-wabi-text mt-5 mb-1.5">
              {data.file.name}
            </h1>
            <p className="text-[13px] text-wabi-muted mb-8">
              {formatBytes(data.file.sizeBytes)}
              {data.file.mimeType ? ` · ${data.file.mimeType}` : ''}
            </p>
            <button
              onClick={handleDownload}
              className="px-8 py-3 bg-wabi-text text-wabi-bg border-none rounded-lg text-[14px] font-medium cursor-pointer hover:opacity-90 transition-opacity focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
            >
              Download file
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
