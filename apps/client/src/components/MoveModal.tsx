import { useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { foldersApi, filesApi, type Folder } from '../lib/api';
import { FileIcon } from './FileIcon';
import { useFocusTrap } from '../lib/focus-trap';

interface MoveModalProps {
  items: Array<{ id: string; name: string; kind: 'file' | 'folder' }>;
  currentFolderId?: string;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

export function MoveModal({
  items,
  currentFolderId,
  onClose,
  onSuccess,
}: MoveModalProps) {
  const queryClient = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(containerRef);

  const { data: folders = [] } = useQuery<Folder[]>({
    queryKey: ['folders', undefined],
    queryFn: () => foldersApi.list(undefined),
  });

  const moveFileMutation = useMutation({
    mutationFn: ({ id, folderId }: { id: string; folderId: string | null }) =>
      filesApi.move(id, folderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['files'] });
    },
  });

  const moveFolderMutation = useMutation({
    mutationFn: ({
      id,
      parentFolderId,
    }: {
      id: string;
      parentFolderId: string | null;
    }) => foldersApi.update(id, { parentFolderId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });

  const handleMove = async (targetFolderId: string | null) => {
    const targetFolder = folders.find((f) => f.id === targetFolderId);
    const targetName = targetFolder?.name ?? 'Home';

    await Promise.all(
      items.map((item) => {
        if (item.kind === 'file') {
          return moveFileMutation.mutateAsync({
            id: item.id,
            folderId: targetFolderId,
          });
        } else {
          return moveFolderMutation.mutateAsync({
            id: item.id,
            parentFolderId: targetFolderId,
          });
        }
      }),
    );

    onSuccess(`Moved to ${targetName}`);
    onClose();
  };

  const movedFolderIds = new Set(
    items.filter((i) => i.kind === 'folder').map((i) => i.id),
  );
  const descendantIds = new Set<string>();
  const queue = [...movedFolderIds];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const f of folders) {
      if (f.parentFolderId === current && !descendantIds.has(f.id)) {
        descendantIds.add(f.id);
        queue.push(f.id);
      }
    }
  }

  const destinations = [
    { id: null, name: 'Home (root)' },
    ...folders.filter(
      (f) =>
        f.id !== currentFolderId &&
        !items.some((i) => i.id === f.id) &&
        !descendantIds.has(f.id),
    ),
  ];

  return (
    <div
      className="bg-wabi-text/50 z-400 fixed inset-0 flex items-center justify-center"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal
      aria-label="Move items"
    >
      <div
        ref={containerRef}
        className="bg-wabi-surface border-wabi-border w-[340px] rounded-2xl border p-8 shadow-[0_16px_48px_rgba(42,37,32,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-wabi-text mb-1 font-serif text-xl font-semibold">
          Move to…
        </h2>
        <p className="text-wabi-muted mb-5 text-[12px]">
          Choose destination for{' '}
          <span className="text-wabi-text">
            {items.map((i) => i.name).join(', ')}
          </span>
        </p>

        <div className="flex max-h-[240px] flex-col gap-2 overflow-y-auto">
          {destinations.map((dest) => (
            <button
              key={dest.id ?? '__root__'}
              className="border-wabi-border bg-wabi-bg text-wabi-text hover:bg-wabi-card focus-visible:ring-wabi-accent flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2"
              onClick={() => handleMove(dest.id)}
            >
              <FileIcon type="folder" size={20} />
              {dest.name}
            </button>
          ))}
        </div>

        <button
          className="border-wabi-border text-wabi-muted hover:bg-wabi-card focus-visible:ring-wabi-accent mt-3 w-full cursor-pointer rounded-lg border bg-transparent py-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2"
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
