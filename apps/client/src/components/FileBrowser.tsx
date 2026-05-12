import { useState, useCallback, useRef } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { foldersApi, filesApi, type Folder, type FileRecord } from '../lib/api';
import { FileIcon, mimeToIconType } from './FileIcon';
import { ContextMenu, type ContextMenuItem } from './ContextMenu';
import { MoveModal } from './MoveModal';
import { ShareModal } from './ShareModal';
import { UploadProgress } from './UploadProgress';
import { BreadcrumbNav } from './BreadcrumbNav';
import { TopBar } from './TopBar';
import { ActionBar } from './ActionBar';
import { useToast } from './Toast';
import { tokens } from '../lib/tokens';
import { formatBytes } from '../lib/constants';
import { useUploadManager } from '../hooks/useUploadManager';
import { useFocusTrap } from '../lib/focus-trap';

type ViewMode = 'grid' | 'list';

type SelectableItem = { id: string; name: string; kind: 'file' | 'folder' };

interface ContextMenuState {
  x: number;
  y: number;
  item: SelectableItem;
}

interface FileBrowserProps {
  folderId?: string;
}

function TrashConfirmDialog({
  items,
  onCancel,
  onConfirm,
}: {
  items: SelectableItem[];
  onCancel: () => void;
  onConfirm: (items: SelectableItem[]) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(containerRef);

  return (
    <div
      className="fixed inset-0 bg-wabi-text/60 flex items-center justify-center z-[400]"
      onClick={onCancel}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      role="dialog"
      aria-modal
      aria-labelledby="trash-confirm-title"
    >
      <div
        ref={containerRef}
        className="bg-wabi-surface border border-wabi-border rounded-2xl px-9 py-8 w-[380px] shadow-[0_16px_64px_rgba(42,37,32,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <p
          id="trash-confirm-title"
          className="font-serif text-xl text-wabi-text mb-2"
        >
          Move to trash?
        </p>
        <p className="text-[13px] text-wabi-muted mb-7">
          {items.length === 1
            ? `"${items[0]!.name}" will be moved to trash.`
            : `${items.length} items will be moved to trash.`}
        </p>
        <div className="flex gap-3 justify-end">
          <button
            className="px-4 py-2 border border-wabi-border rounded-lg text-[13px] text-wabi-muted bg-transparent cursor-pointer hover:bg-wabi-card transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 bg-wabi-alt text-white border-none rounded-lg text-[13px] cursor-pointer hover:opacity-90 transition-opacity focus-visible:ring-2 focus-visible:ring-wabi-alt focus-visible:outline-none"
            onClick={() => onConfirm(items)}
          >
            Move to trash
          </button>
        </div>
      </div>
    </div>
  );
}

export function FileBrowser({ folderId }: FileBrowserProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast, toastEl } = useToast();

  const { uploads, getRootProps, getInputProps, isDragActive, open } =
    useUploadManager(folderId, queryClient, (msgs) =>
      msgs.forEach((m) => showToast(m, 'error')),
    );

  const [view, setView] = useState<ViewMode>(() => {
    const stored = localStorage.getItem('bytebay:view');
    return stored === 'grid' || stored === 'list' ? stored : 'grid';
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [clipboard, setClipboard] = useState<SelectableItem[] | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);
  const [moveModalItems, setMoveModalItems] = useState<SelectableItem[] | null>(
    null,
  );
  const [shareTarget, setShareTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [newFolderMode, setNewFolderMode] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [confirmTrashItems, setConfirmTrashItems] = useState<
    SelectableItem[] | null
  >(null);

  const { data: folders = [], isLoading: foldersLoading } = useQuery<Folder[]>({
    queryKey: ['folders', folderId],
    queryFn: () => foldersApi.list(folderId),
  });

  const { data: files = [], isLoading: filesLoading } = useQuery<FileRecord[]>({
    queryKey: ['files', folderId],
    queryFn: () => filesApi.list(folderId),
  });

  const { data: currentFolder } = useQuery<Folder>({
    queryKey: ['folder', folderId],
    queryFn: () => foldersApi.get(folderId!),
    enabled: !!folderId,
  });

  const isLoading = foldersLoading || filesLoading;
  const pageTitle = folderId ? (currentFolder?.name ?? 'Files') : 'Home';

  const allItems: SelectableItem[] = [
    ...folders.map((f) => ({
      id: f.id,
      name: f.name,
      kind: 'folder' as const,
    })),
    ...files.map((f) => ({ id: f.id, name: f.name, kind: 'file' as const })),
  ];

  const trashFolderMutation = useMutation({
    mutationFn: (id: string) => foldersApi.trash(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['folders'] }),
  });

  const trashFileMutation = useMutation({
    mutationFn: (id: string) => filesApi.trash(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['files'] }),
  });

  const createFolderMutation = useMutation({
    mutationFn: (name: string) =>
      foldersApi.create({ name, parentFolderId: folderId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders', folderId] });
      setNewFolderMode(false);
      setNewFolderName('');
    },
  });

  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setViewMode = (mode: ViewMode) => {
    setView(mode);
    localStorage.setItem('bytebay:view', mode);
  };

  const clearSelection = () => {
    setSelected(new Set());
    setSelectMode(false);
  };

  const selectedItems = allItems.filter((i) => selected.has(i.id));

  const handleDelete = (items: SelectableItem[]) => {
    setConfirmTrashItems(items);
  };

  const executeDelete = async (items: SelectableItem[]) => {
    setConfirmTrashItems(null);
    await Promise.all(
      items.map((item) =>
        item.kind === 'folder'
          ? trashFolderMutation.mutateAsync(item.id)
          : trashFileMutation.mutateAsync(item.id),
      ),
    );
    showToast(
      `${items.length} item${items.length > 1 ? 's' : ''} moved to trash`,
      'success',
    );
    clearSelection();
  };

  const handleDownload = async (file: FileRecord) => {
    try {
      const { url } = await filesApi.getDownloadUrl(file.id);
      window.open(url, '_blank', 'noopener');
    } catch {
      showToast('Failed to get download URL', 'error');
    }
  };

  const buildContextMenuItems = (item: SelectableItem): ContextMenuItem[] => {
    const fileRecord = files.find((f) => f.id === item.id);
    const items: ContextMenuItem[] = [];

    if (item.kind === 'file' && fileRecord) {
      items.push({
        label: 'Download',
        icon: (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="7,10 12,15 17,10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        ),
        onClick: () => handleDownload(fileRecord),
      });
      items.push({
        label: 'Share',
        icon: (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
        ),
        onClick: () => setShareTarget({ id: item.id, name: item.name }),
      });
    }

    if (item.kind === 'folder') {
      items.push({
        label: 'Open',
        icon: (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M2 8C2 6.9 2.9 6 4 6H10L12 8H20C21.1 8 22 8.9 22 10V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V8Z" />
          </svg>
        ),
        onClick: () =>
          navigate({ to: '/files/$folderId', params: { folderId: item.id } }),
      });
    }

    items.push({
      label: 'Move to…',
      icon: (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M5 9l-3 3 3 3" />
          <path d="M19 9l3 3-3 3" />
          <path d="M2 12h20" />
        </svg>
      ),
      onClick: () => setMoveModalItems([item]),
    });

    items.push({ label: '', divider: true, icon: null, onClick: () => {} });

    items.push({
      label: 'Move to trash',
      icon: (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
        </svg>
      ),
      danger: true,
      onClick: () => handleDelete([item]),
    });

    return items;
  };

  const handleItemClick = (item: SelectableItem) => {
    if (selectMode) {
      toggleSelect(item.id);
    } else if (item.kind === 'folder') {
      navigate({ to: '/files/$folderId', params: { folderId: item.id } });
    }
  };

  const handleContextMenu = (e: React.MouseEvent, item: SelectableItem) => {
    e.preventDefault();
    if (!selected.has(item.id)) {
      setSelected(new Set([item.id]));
    }
    setCtxMenu({ x: e.clientX, y: e.clientY, item });
  };

  const isSelected = (id: string) => selected.has(id);
  const isHovered = (id: string) => hoverId === id;

  // Grid card classes
  const cardCls = (id: string) => `
    relative cursor-pointer rounded-[10px] p-4 border transition-all duration-150
    focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none
    ${
      isSelected(id)
        ? 'bg-wabi-accent/10 border-wabi-accent'
        : isHovered(id)
          ? 'bg-wabi-card border-wabi-border shadow-sm'
          : 'bg-wabi-surface border-wabi-border'
    }
  `;

  return (
    <div className="w-full h-full bg-wabi-bg font-sans flex flex-col overflow-hidden">
      <TopBar />

      <ActionBar
        selectionCount={selected.size}
        selectMode={selectMode}
        hasClipboard={!!clipboard}
        onToggleSelectMode={() => {
          setSelectMode((s) => !s);
          if (selectMode) clearSelection();
        }}
        onSelectAll={() => {
          setSelectMode(true);
          setSelected(new Set(allItems.map((i) => i.id)));
        }}
        onCopy={() => {
          setClipboard(selectedItems);
          showToast(
            `${selected.size} item${selected.size > 1 ? 's' : ''} copied`,
          );
        }}
        onMove={() => setMoveModalItems(selectedItems)}
        onPaste={() => {
          if (!clipboard) return;
          showToast(
            `Pasted ${clipboard.length} item${clipboard.length > 1 ? 's' : ''} here`,
          );
          setClipboard(null);
          clearSelection();
        }}
        onRename={() => showToast('Double-click to rename')}
        onDelete={() => handleDelete(selectedItems)}
      />

      {/* Nav bar */}
      <div className="flex items-center gap-2 px-5 py-2.5 border-b border-wabi-border bg-wabi-surface shrink-0">
        <BreadcrumbNav folderId={folderId} />

        <div className="ml-auto flex items-center gap-2">
          {newFolderMode ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const name = newFolderName.trim();
                if (!name) return;
                if (name.length > 255) {
                  showToast(
                    'Folder name must be 255 characters or less',
                    'error',
                  );
                  return;
                }
                createFolderMutation.mutate(name);
              }}
            >
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name"
                className="px-3 py-1.5 border border-wabi-border rounded-lg bg-wabi-bg text-[13px] text-wabi-text outline-none focus-visible:ring-2 focus-visible:ring-wabi-accent w-40"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setNewFolderMode(false);
                    setNewFolderName('');
                  }
                }}
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 bg-wabi-text text-wabi-bg rounded-lg text-[12.5px] border-none cursor-pointer hover:opacity-90"
              >
                Create
              </button>
              <button
                type="button"
                className="px-3.5 py-1.5 border border-wabi-border rounded-lg text-[12.5px] text-wabi-text bg-transparent cursor-pointer hover:bg-wabi-card"
                onClick={() => {
                  setNewFolderMode(false);
                  setNewFolderName('');
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              className="px-3.5 py-1.5 border border-wabi-border rounded-lg text-[12.5px] text-wabi-text bg-transparent cursor-pointer hover:bg-wabi-card transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
              onClick={() => setNewFolderMode(true)}
            >
              New folder
            </button>
          )}

          <button
            className="px-3.5 py-1.5 bg-wabi-text text-wabi-bg border-none rounded-lg text-[12.5px] cursor-pointer hover:opacity-90 transition-opacity focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
            onClick={() => open()}
          >
            Upload
          </button>

          <div className="flex">
            <button
              aria-label="Grid view"
              aria-pressed={view === 'grid'}
              className={`px-2.5 py-1.5 border text-[12px] rounded-l-md cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none ${view === 'grid' ? 'bg-wabi-text text-wabi-bg border-wabi-text' : 'bg-transparent text-wabi-muted border-wabi-border hover:bg-wabi-card'}`}
              onClick={() => setViewMode('grid')}
            >
              Grid
            </button>
            <button
              aria-label="List view"
              aria-pressed={view === 'list'}
              className={`px-2.5 py-1.5 border-t border-r border-b text-[12px] rounded-r-md cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none ${view === 'list' ? 'bg-wabi-text text-wabi-bg border-wabi-text' : 'bg-transparent text-wabi-muted border-wabi-border hover:bg-wabi-card'}`}
              onClick={() => setViewMode('list')}
            >
              List
            </button>
          </div>
        </div>
      </div>

      {/* Content area */}
      <main
        id="main-content"
        tabIndex={-1}
        aria-busy={isLoading}
        {...getRootProps()}
        className={`
          flex-1 overflow-y-auto px-6 py-5 relative
          outline-2 outline-offset-[-2px] transition-all duration-200 rounded-sm
          ${isDragActive ? 'outline-dashed outline-wabi-accent' : 'outline-transparent'}
        `}
        onClick={() => setCtxMenu(null)}
      >
        <h1 className="sr-only">{pageTitle}</h1>
        <input {...getInputProps()} />
        {isDragActive && (
          <div
            className="absolute inset-0 flex items-center justify-center text-[15px] pointer-events-none rounded-sm z-10"
            style={{ background: `${tokens.accent}10`, color: tokens.accent }}
          >
            Drop to upload
          </div>
        )}

        {view === 'grid' ? (
          <>
            {folders.length > 0 && (
              <>
                <h2 className="text-[11px] text-wabi-muted uppercase tracking-[0.08em] mb-3">
                  Folders
                </h2>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2.5 mb-6">
                  {folders.map((folder) => (
                    <div
                      key={folder.id}
                      className={cardCls(folder.id)}
                      tabIndex={0}
                      role={selectMode ? 'checkbox' : 'button'}
                      aria-checked={
                        selectMode ? isSelected(folder.id) : undefined
                      }
                      aria-label={folder.name}
                      onClick={() =>
                        handleItemClick({
                          id: folder.id,
                          name: folder.name,
                          kind: 'folder',
                        })
                      }
                      onMouseEnter={() => setHoverId(folder.id)}
                      onMouseLeave={() => setHoverId(null)}
                      onContextMenu={(e) =>
                        handleContextMenu(e, {
                          id: folder.id,
                          name: folder.name,
                          kind: 'folder',
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ')
                          handleItemClick({
                            id: folder.id,
                            name: folder.name,
                            kind: 'folder',
                          });
                      }}
                    >
                      {(selectMode || isSelected(folder.id)) && (
                        <div
                          className={`absolute top-2 right-2 w-[17px] h-[17px] rounded-full border-2 flex items-center justify-center transition-colors ${isSelected(folder.id) ? 'bg-wabi-accent border-wabi-accent' : 'bg-transparent border-wabi-border'}`}
                          aria-hidden
                        >
                          {isSelected(folder.id) && (
                            <svg
                              width="9"
                              height="9"
                              viewBox="0 0 10 10"
                              fill="none"
                              aria-hidden
                            >
                              <polyline
                                points="1.5,5 4,7.5 8.5,2.5"
                                stroke="#fff"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </div>
                      )}
                      <FileIcon type="folder" size={34} />
                      <p className="text-[12.5px] text-wabi-text mt-2.5 font-medium truncate">
                        {folder.name}
                      </p>
                      <p className="text-[11px] text-wabi-muted mt-0.5">
                        Folder
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}

            {files.length > 0 && (
              <>
                <h2 className="text-[11px] text-wabi-muted uppercase tracking-[0.08em] mb-3">
                  Files
                </h2>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2.5">
                  {files.map((file) => {
                    const iconType = mimeToIconType(file.mimeType);
                    return (
                      <div
                        key={file.id}
                        className={cardCls(file.id)}
                        tabIndex={0}
                        role={selectMode ? 'checkbox' : 'button'}
                        aria-checked={
                          selectMode ? isSelected(file.id) : undefined
                        }
                        aria-label={file.name}
                        onClick={() =>
                          handleItemClick({
                            id: file.id,
                            name: file.name,
                            kind: 'file',
                          })
                        }
                        onMouseEnter={() => setHoverId(file.id)}
                        onMouseLeave={() => setHoverId(null)}
                        onContextMenu={(e) =>
                          handleContextMenu(e, {
                            id: file.id,
                            name: file.name,
                            kind: 'file',
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ')
                            handleItemClick({
                              id: file.id,
                              name: file.name,
                              kind: 'file',
                            });
                        }}
                      >
                        {(selectMode || isSelected(file.id)) && (
                          <div
                            className={`absolute top-2 right-2 w-[17px] h-[17px] rounded-full border-2 flex items-center justify-center transition-colors ${isSelected(file.id) ? 'bg-wabi-accent border-wabi-accent' : 'bg-transparent border-wabi-border'}`}
                            aria-hidden
                          >
                            {isSelected(file.id) && (
                              <svg
                                width="9"
                                height="9"
                                viewBox="0 0 10 10"
                                fill="none"
                                aria-hidden
                              >
                                <polyline
                                  points="1.5,5 4,7.5 8.5,2.5"
                                  stroke="#fff"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                          </div>
                        )}
                        <FileIcon type={iconType} size={34} />
                        <p className="text-[12.5px] text-wabi-text mt-2.5 font-medium truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-wabi-muted mt-0.5">
                          {formatBytes(file.sizeBytes)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {folders.length === 0 && files.length === 0 && (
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
                  <path d="M2 8C2 6.9 2.9 6 4 6H10L12 8H20C21.1 8 22 8.9 22 10V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V8Z" />
                </svg>
                <p className="font-serif text-xl text-wabi-muted">
                  This folder is empty
                </p>
                <p className="text-[13px] text-wabi-muted/70 mt-1">
                  Upload files or create a folder to get started
                </p>
              </div>
            )}
          </>
        ) : (
          /* List view */
          <table className="w-full border-collapse" role="table">
            <thead>
              <tr>
                {selectMode && (
                  <th className="w-8 text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border" />
                )}
                <th className="text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border">
                  Name
                </th>
                <th className="text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border">
                  Size
                </th>
                <th className="text-[11px] text-wabi-muted uppercase tracking-[0.05em] text-left px-3 py-2 border-b border-wabi-border">
                  Modified
                </th>
              </tr>
            </thead>
            <tbody>
              {folders.map((folder) => (
                <tr
                  key={folder.id}
                  className={`cursor-pointer hover:bg-wabi-card transition-colors ${isSelected(folder.id) ? 'bg-wabi-accent/10' : ''}`}
                  onClick={() =>
                    handleItemClick({
                      id: folder.id,
                      name: folder.name,
                      kind: 'folder',
                    })
                  }
                  onContextMenu={(e) =>
                    handleContextMenu(e, {
                      id: folder.id,
                      name: folder.name,
                      kind: 'folder',
                    })
                  }
                >
                  {selectMode && (
                    <td className="px-3 py-2.5 border-b border-wabi-border">
                      <input
                        type="checkbox"
                        checked={isSelected(folder.id)}
                        onChange={() => toggleSelect(folder.id)}
                        className="accent-wabi-accent"
                        aria-label={`Select ${folder.name}`}
                      />
                    </td>
                  )}
                  <td className="px-3 py-2.5 text-[13px] text-wabi-text border-b border-wabi-border">
                    <span className="flex items-center gap-2">
                      <FileIcon type="folder" size={18} />
                      {folder.name}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[13px] text-wabi-muted border-b border-wabi-border">
                    —
                  </td>
                  <td className="px-3 py-2.5 text-[13px] text-wabi-muted border-b border-wabi-border">
                    {new Date(folder.updatedAt).toLocaleDateString('en-GB')}
                  </td>
                </tr>
              ))}
              {files.map((file) => (
                <tr
                  key={file.id}
                  className={`cursor-pointer hover:bg-wabi-card transition-colors ${isSelected(file.id) ? 'bg-wabi-accent/10' : ''}`}
                  onClick={() =>
                    handleItemClick({
                      id: file.id,
                      name: file.name,
                      kind: 'file',
                    })
                  }
                  onContextMenu={(e) =>
                    handleContextMenu(e, {
                      id: file.id,
                      name: file.name,
                      kind: 'file',
                    })
                  }
                >
                  {selectMode && (
                    <td className="px-3 py-2.5 border-b border-wabi-border">
                      <input
                        type="checkbox"
                        checked={isSelected(file.id)}
                        onChange={() => toggleSelect(file.id)}
                        className="accent-wabi-accent"
                        aria-label={`Select ${file.name}`}
                      />
                    </td>
                  )}
                  <td className="px-3 py-2.5 text-[13px] text-wabi-text border-b border-wabi-border">
                    <span className="flex items-center gap-2">
                      <FileIcon
                        type={mimeToIconType(file.mimeType)}
                        size={18}
                      />
                      {file.name}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[13px] text-wabi-muted border-b border-wabi-border">
                    {formatBytes(file.sizeBytes)}
                  </td>
                  <td className="px-3 py-2.5 text-[13px] text-wabi-muted border-b border-wabi-border">
                    {new Date(file.updatedAt).toLocaleDateString('en-GB')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {toastEl}
      </main>

      {/* Trash confirmation */}
      {confirmTrashItems && (
        <TrashConfirmDialog
          items={confirmTrashItems}
          onCancel={() => setConfirmTrashItems(null)}
          onConfirm={executeDelete}
        />
      )}

      {/* Context menu */}
      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          items={buildContextMenuItems(ctxMenu.item)}
          onClose={() => setCtxMenu(null)}
        />
      )}

      {/* Move modal */}
      {moveModalItems && (
        <MoveModal
          items={moveModalItems}
          currentFolderId={folderId}
          onClose={() => setMoveModalItems(null)}
          onSuccess={(msg) => {
            showToast(msg, 'success');
            setMoveModalItems(null);
            clearSelection();
          }}
        />
      )}

      {/* Share modal */}
      {shareTarget && (
        <ShareModal
          fileId={shareTarget.id}
          fileName={shareTarget.name}
          onClose={() => setShareTarget(null)}
          onSuccess={(msg) => {
            showToast(msg, 'success');
          }}
        />
      )}

      {/* Upload progress */}
      <UploadProgress items={uploads} />
    </div>
  );
}
