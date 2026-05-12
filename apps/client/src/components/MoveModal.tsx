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
      className="fixed inset-0 bg-wabi-text/50 flex items-center justify-center z-[400]"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal
      aria-label="Move items"
    >
      <div
        ref={containerRef}
        className="bg-wabi-surface border border-wabi-border rounded-2xl p-8 w-[340px] shadow-[0_16px_48px_rgba(42,37,32,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-serif text-xl text-wabi-text mb-1 font-semibold">
          Move to…
        </h2>
        <p className="text-[12px] text-wabi-muted mb-5">
          Choose destination for{' '}
          <span className="text-wabi-text">
            {items.map((i) => i.name).join(', ')}
          </span>
        </p>

        <div className="flex flex-col gap-2 max-h-[240px] overflow-y-auto">
          {destinations.map((dest) => (
            <button
              key={dest.id ?? '__root__'}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-wabi-border bg-wabi-bg text-[13px] text-wabi-text cursor-pointer hover:bg-wabi-card transition-colors text-left focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
              onClick={() => handleMove(dest.id)}
            >
              <FileIcon type="folder" size={20} />
              {dest.name}
            </button>
          ))}
        </div>

        <button
          className="w-full mt-3 py-2.5 border border-wabi-border rounded-lg bg-transparent text-wabi-muted text-[13px] cursor-pointer hover:bg-wabi-card transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
