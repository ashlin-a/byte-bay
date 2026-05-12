import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { signOut, useSession } from '../lib/auth-client';
import { useState, useRef, useEffect } from 'react';

export function TopBar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        avatarButtonRef.current?.focus();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const menuItems = menuRef.current
          ? Array.from(
              menuRef.current.querySelectorAll<HTMLElement>(
                '[role="menuitem"]',
              ),
            )
          : [];
        if (menuItems.length === 0) return;
        const idx = menuItems.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'ArrowDown') {
          menuItems[(idx + 1) % menuItems.length]?.focus();
        } else {
          menuItems[(idx - 1 + menuItems.length) % menuItems.length]?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const user = session?.user;
  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '?';

  const handleSignOut = async () => {
    await signOut();
    queryClient.clear();
    navigate({ to: '/auth/sign-in' });
  };

  return (
    <header className="flex items-center gap-4 px-7 h-14 border-b border-wabi-border bg-wabi-surface shrink-0">
      <button
        className="font-serif text-[22px] text-wabi-text font-semibold tracking-tight border-none bg-transparent cursor-pointer p-0 shrink-0 focus-visible:outline-none focus-visible:underline"
        onClick={() => navigate({ to: '/files' })}
        aria-label="ByteBay home"
      >
        ByteBay
      </button>

      <div className="ml-auto flex items-center gap-2">
        {/* Nav links */}
        <button
          className="text-[13px] text-wabi-muted hover:text-wabi-text border-none bg-transparent cursor-pointer px-2 py-1 rounded focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
          onClick={() => navigate({ to: '/audit' })}
        >
          Audit
        </button>
        <button
          className="text-[13px] text-wabi-muted hover:text-wabi-text border-none bg-transparent cursor-pointer px-2 py-1 rounded focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
          onClick={() => navigate({ to: '/trash' })}
        >
          Trash
        </button>

        {/* Avatar + dropdown */}
        <div className="relative">
          <button
            ref={avatarButtonRef}
            className="w-8 h-8 rounded-full bg-wabi-accent flex items-center justify-center text-white text-[13px] font-semibold cursor-pointer border-none shrink-0 focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:ring-offset-2 focus-visible:outline-none"
            onClick={() => setMenuOpen((p) => !p)}
            aria-label={`User menu for ${user?.name ?? 'user'}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            {initials}
          </button>

          {menuOpen && (
            <div
              ref={menuRef}
              role="menu"
              className="absolute right-0 top-10 bg-wabi-surface border border-wabi-border rounded-xl shadow-[0_8px_32px_rgba(42,37,32,0.12)] py-1 min-w-[160px] z-50"
            >
              {user && (
                <div className="px-4 py-2 border-b border-wabi-border">
                  <p className="text-[13px] text-wabi-text font-medium truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-wabi-muted truncate">
                    {user.email}
                  </p>
                </div>
              )}
              <button
                role="menuitem"
                className="w-full text-left px-4 py-2.5 text-[13px] text-wabi-alt border-none bg-transparent cursor-pointer hover:bg-wabi-card transition-colors focus-visible:bg-wabi-card focus-visible:outline-none"
                onClick={handleSignOut}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
