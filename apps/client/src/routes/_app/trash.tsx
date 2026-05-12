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
    <div className="w-full h-full bg-wabi-bg font-sans flex flex-col overflow-hidden">
      <TopBar />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 px-7 py-7 overflow-y-auto"
      >
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="font-serif text-[28px] text-wabi-text font-normal mb-1.5">
              Trash
            </h1>
            <p className="text-[13px] text-wabi-muted">
              {total > 0
                ? `${total} item${total > 1 ? 's' : ''} in trash`
                : 'Trash is empty'}
            </p>
          </div>
          <button
            className="px-4 py-2 border border-wabi-border rounded-lg text-[13px] text-wabi-muted bg-transparent cursor-pointer hover:bg-wabi-card transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
            onClick={() => navigate({ to: '/files' })}
          >
            ← Back to files
          </button>
        </div>

        {total === 0 ? (
          <div className="flex flex-col items-center justify-center h-[300px] text-center">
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
            <p className="font-serif text-xl text-wabi-muted">Trash is empty</p>
          </div>
        ) : (
          <div>
            {trashedFolders.map((folder) => (
              <div
                key={folder.id}
                className="flex items-center gap-3.5 py-3.5 border-b border-wabi-border"
              >
                <FileIcon type="folder" size={28} />
                <div className="flex-1">
                  <p className="text-[14px] text-wabi-text">{folder.name}</p>
                  <p className="text-[12px] text-wabi-muted mt-0.5">
                    Folder · Deleted{' '}
                    {new Date(folder.updatedAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
                <div className="text-right">
                  <button
                    className="px-3.5 py-1.5 border border-wabi-border rounded-md text-[12px] text-wabi-muted bg-transparent opacity-60 cursor-not-allowed font-sans"
                    disabled
                    title="Restore coming soon"
                  >
                    Restore
                  </button>
                  <p className="text-[10px] text-wabi-muted mt-1">
                    coming soon
                  </p>
                </div>
              </div>
            ))}

            {trashedFiles.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-3.5 py-3.5 border-b border-wabi-border"
              >
                <FileIcon type={mimeToIconType(file.mimeType)} size={28} />
                <div className="flex-1">
                  <p className="text-[14px] text-wabi-text">{file.name}</p>
                  <p className="text-[12px] text-wabi-muted mt-0.5">
                    {file.mimeType ?? 'File'} · Deleted{' '}
                    {new Date(file.updatedAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
                <div className="text-right">
                  <button
                    className="px-3.5 py-1.5 border border-wabi-border rounded-md text-[12px] text-wabi-muted bg-transparent opacity-60 cursor-not-allowed font-sans"
                    disabled
                    title="Restore coming soon"
                  >
                    Restore
                  </button>
                  <p className="text-[10px] text-wabi-muted mt-1">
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
