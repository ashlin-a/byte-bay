import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  foldersApi,
  filesApi,
  type Folder,
  type FileRecord,
} from '../../lib/api';
import { FileIcon, mimeToIconType } from '../../components/FileIcon';
import { TopBar } from '../../components/TopBar';
import { tokens } from '../../lib/tokens';

export const Route = createFileRoute('/_app/trash')({
  component: TrashPage,
});

function TrashPage() {
  const navigate = useNavigate();

  const { data: allFolders = [] } = useQuery<Folder[]>({
    queryKey: ['folders', undefined],
    queryFn: () => foldersApi.list(undefined),
  });

  const { data: allFiles = [] } = useQuery<FileRecord[]>({
    queryKey: ['files', undefined],
    queryFn: () => filesApi.list(undefined),
  });

  const trashedFolders = allFolders.filter((f) => f.isTrashed);
  const trashedFiles = allFiles.filter((f) => f.isTrashed);
  const total = trashedFolders.length + trashedFiles.length;

  return (
    <div className="bg-wabi-bg flex h-full w-full flex-col overflow-hidden font-sans">
      <TopBar />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 overflow-y-auto px-7 py-7"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-wabi-text mb-1.5 font-serif text-[28px] font-normal">
              Trash
            </h1>
            <p className="text-wabi-muted text-[13px]">
              {total > 0
                ? `${total} item${total > 1 ? 's' : ''} in trash`
                : 'Trash is empty'}
            </p>
          </div>
          <button
            className="border-wabi-border text-wabi-muted hover:bg-wabi-card focus-visible:ring-wabi-accent cursor-pointer rounded-lg border bg-transparent px-4 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2"
            onClick={() => navigate({ to: '/files' })}
          >
            ← Back to files
          </button>
        </div>

        {total === 0 ? (
          <div className="flex h-[300px] flex-col items-center justify-center text-center">
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke={tokens.border}
              strokeWidth="1.5"
              className="mb-4"
              aria-hidden
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
            <p className="text-wabi-muted font-serif text-xl">Trash is empty</p>
          </div>
        ) : (
          <div>
            {trashedFolders.map((folder) => (
              <div
                key={folder.id}
                className="border-wabi-border flex items-center gap-3.5 border-b py-3.5"
              >
                <FileIcon type="folder" size={28} />
                <div className="flex-1">
                  <p className="text-wabi-text text-[14px]">{folder.name}</p>
                  <p className="text-wabi-muted mt-0.5 text-[12px]">
                    Folder · Deleted{' '}
                    {new Date(folder.updatedAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
                <div className="text-right">
                  <button
                    className="border-wabi-border text-wabi-muted cursor-not-allowed rounded-md border bg-transparent px-3.5 py-1.5 font-sans text-[12px] opacity-60"
                    disabled
                    title="Restore coming soon"
                  >
                    Restore
                  </button>
                  <p className="text-wabi-muted mt-1 text-[10px]">
                    coming soon
                  </p>
                </div>
              </div>
            ))}

            {trashedFiles.map((file) => (
              <div
                key={file.id}
                className="border-wabi-border flex items-center gap-3.5 border-b py-3.5"
              >
                <FileIcon type={mimeToIconType(file.mimeType)} size={28} />
                <div className="flex-1">
                  <p className="text-wabi-text text-[14px]">{file.name}</p>
                  <p className="text-wabi-muted mt-0.5 text-[12px]">
                    {file.mimeType ?? 'File'} · Deleted{' '}
                    {new Date(file.updatedAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
                <div className="text-right">
                  <button
                    className="border-wabi-border text-wabi-muted cursor-not-allowed rounded-md border bg-transparent px-3.5 py-1.5 font-sans text-[12px] opacity-60"
                    disabled
                    title="Restore coming soon"
                  >
                    Restore
                  </button>
                  <p className="text-wabi-muted mt-1 text-[10px]">
                    coming soon
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
