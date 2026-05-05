interface ActionItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
  onClick: () => void;
}

interface ActionBarProps {
  selectionCount: number;
  selectMode: boolean;
  hasClipboard: boolean;
  onToggleSelectMode: () => void;
  onSelectAll: () => void;
  onCopy: () => void;
  onMove: () => void;
  onPaste: () => void;
  onRename: () => void;
  onDelete: () => void;
}

export function ActionBar({
  selectionCount,
  selectMode,
  hasClipboard,
  onToggleSelectMode,
  onSelectAll,
  onCopy,
  onMove,
  onPaste,
  onRename,
  onDelete,
}: ActionBarProps) {
  const hasSelection = selectionCount > 0;

  const actions: Array<ActionItem | { divider: true }> = [
    {
      id: 'select',
      label: selectMode ? 'Cancel' : 'Select',
      icon: (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      ),
      active: selectMode,
      onClick: onToggleSelectMode,
    },
    {
      id: 'selectAll',
      label: 'Select all',
      icon: (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
        </svg>
      ),
      onClick: onSelectAll,
    },
    { divider: true },
    {
      id: 'copy',
      label: 'Copy',
      icon: (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
        </svg>
      ),
      disabled: !hasSelection,
      onClick: onCopy,
    },
    {
      id: 'move',
      label: 'Move',
      icon: (
        <svg
          width="14"
          height="14"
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
      disabled: !hasSelection,
      onClick: onMove,
    },
    {
      id: 'paste',
      label: 'Paste',
      icon: (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" />
        </svg>
      ),
      disabled: !hasClipboard,
      onClick: onPaste,
    },
    { divider: true },
    {
      id: 'rename',
      label: 'Rename',
      icon: (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4z" />
        </svg>
      ),
      disabled: selectionCount !== 1,
      onClick: onRename,
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: (
        <svg
          width="14"
          height="14"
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
      disabled: !hasSelection,
      danger: true,
      onClick: onDelete,
    },
  ];

  return (
    <div
      role="toolbar"
      aria-label="File actions"
      className="flex items-center gap-0.5 px-5 py-1.5 border-b border-wabi-border bg-wabi-surface shrink-0"
    >
      {actions.map((action, i) => {
        if ('divider' in action) {
          return (
            <div
              key={i}
              className="w-px h-4.5 bg-wabi-border mx-1 shrink-0"
              aria-hidden
            />
          );
        }
        const isDisabled = action.disabled ?? false;
        return (
          <button
            key={action.id}
            disabled={isDisabled}
            aria-pressed={action.active}
            className={`
              flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border-none text-[12px] font-sans
              cursor-pointer transition-colors duration-150
              disabled:pointer-events-none
              focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none
              ${
                action.active
                  ? 'bg-wabi-accent/20 text-wabi-accent'
                  : action.danger
                    ? isDisabled
                      ? 'text-wabi-border bg-transparent'
                      : 'text-wabi-alt hover:bg-wabi-alt/10 bg-transparent'
                    : isDisabled
                      ? 'text-wabi-border bg-transparent'
                      : 'text-wabi-muted hover:bg-wabi-card bg-transparent'
              }
            `}
            onClick={action.onClick}
            title={action.label}
          >
            {action.icon}
            <span>{action.label}</span>
          </button>
        );
      })}

      {hasSelection && (
        <span
          className="ml-auto text-[11px] text-wabi-muted"
          aria-live="polite"
        >
          {selectionCount} selected
        </span>
      )}
    </div>
  );
}
