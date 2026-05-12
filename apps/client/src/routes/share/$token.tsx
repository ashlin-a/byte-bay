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
    <div className="bg-wabi-bg flex h-full w-full flex-col font-sans">
      {/* Header */}
      <header className="border-wabi-border bg-wabi-surface border-b px-10 py-5">
        <span className="text-wabi-text font-serif text-[20px] font-semibold">
          ByteBay
        </span>
      </header>

      <main className="flex flex-1 items-center justify-center p-8">
        {isLoading && <p className="text-wabi-muted text-[14px]">Loading…</p>}

        {isError && (
          <div className="bg-wabi-surface border-wabi-border max-w-[380px] rounded-2xl border px-14 py-12 text-center shadow-[0_4px_24px_rgba(42,37,32,0.07)]">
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
            <h1 className="text-wabi-text mb-2 font-serif text-[22px]">
              Link unavailable
            </h1>
            <p className="text-wabi-muted text-[13px]">
              {(error as Error)?.message?.includes('410')
                ? 'This link has expired or been revoked.'
                : 'This shared link could not be found.'}
            </p>
          </div>
        )}

        {data && (
          <div className="bg-wabi-surface border-wabi-border rounded-2xl border px-14 py-12 text-center shadow-[0_4px_24px_rgba(42,37,32,0.07)]">
            <FileIcon type={mimeToIconType(data.file.mimeType)} size={56} />
            <h1 className="text-wabi-text mb-1.5 mt-5 font-serif text-[26px]">
              {data.file.name}
            </h1>
            <p className="text-wabi-muted mb-8 text-[13px]">
              {formatBytes(data.file.sizeBytes)}
              {data.file.mimeType ? ` · ${data.file.mimeType}` : ''}
            </p>
            <button
              onClick={handleDownload}
              className="bg-wabi-text text-wabi-bg focus-visible:ring-wabi-accent cursor-pointer rounded-lg border-none px-8 py-3 text-[14px] font-medium transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2"
            >
              Download file
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
