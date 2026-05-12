import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { tokens } from '../lib/tokens';

export interface ContextMenuItem {
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  divider?: boolean;
  onClick: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', keyHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', keyHandler);
    };
  }, [onClose]);

  // Adjust position if near right/bottom edge
  const adjustedX = Math.min(x, window.innerWidth - 200);
  const adjustedY = Math.min(y, window.innerHeight - items.length * 44);

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label="Context menu"
      className="fixed bg-wabi-surface border border-wabi-border rounded-[10px] shadow-[0_8px_32px_rgba(42,37,32,0.14)] py-1 z-[200] min-w-[176px]"
      style={{ top: adjustedY, left: adjustedX }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        const menuItems = ref.current
          ? Array.from(
              ref.current.querySelectorAll<HTMLElement>('[role="menuitem"]'),
            )
          : [];
        if (menuItems.length === 0) return;
        const idx = menuItems.indexOf(document.activeElement as HTMLElement);
        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            menuItems[(idx + 1) % menuItems.length]?.focus();
            break;
          case 'ArrowUp':
            e.preventDefault();
            menuItems[(idx - 1 + menuItems.length) % menuItems.length]?.focus();
            break;
          case 'Home':
            e.preventDefault();
            menuItems[0]?.focus();
            break;
          case 'End':
            e.preventDefault();
            menuItems[menuItems.length - 1]?.focus();
            break;
          case 'Tab':
            onClose();
            break;
        }
      }}
    >
      {items.map((item, i) => {
        if (item.divider) {
          return (
            <div
              key={i}
              className="border-t border-wabi-border my-1"
              aria-hidden
            />
          );
        }
        return (
          <button
            key={i}
            role="menuitem"
            className={`
              w-full flex items-center gap-2.5 px-4 py-[9px] text-[13px] font-sans
              text-left cursor-pointer border-none bg-transparent
              hover:bg-wabi-card transition-colors focus-visible:bg-wabi-card focus-visible:outline-none
              ${item.danger ? 'text-wabi-alt' : 'text-wabi-text'}
            `}
            style={item.danger ? { color: tokens.alt } : undefined}
            onClick={() => {
              item.onClick();
              onClose();
            }}
          >
            {item.icon && (
              <span
                className="text-wabi-muted shrink-0"
                style={{ color: item.danger ? tokens.alt : tokens.muted }}
              >
                {item.icon}
              </span>
            )}
            {item.label}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
