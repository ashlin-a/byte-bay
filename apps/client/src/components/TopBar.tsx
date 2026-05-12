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
    <header className="border-wabi-border bg-wabi-surface flex h-14 shrink-0 items-center gap-4 border-b px-7">
      <button
        className="text-wabi-text shrink-0 cursor-pointer border-none bg-transparent p-0 font-serif text-[22px] font-semibold tracking-tight focus-visible:underline focus-visible:outline-none"
        onClick={() => navigate({ to: '/files' })}
        aria-label="ByteBay home"
      >
        ByteBay
      </button>

      <div className="ml-auto flex items-center gap-2">
        {/* Nav links */}
        <button
          className="text-wabi-muted hover:text-wabi-text focus-visible:ring-wabi-accent cursor-pointer rounded border-none bg-transparent px-2 py-1 text-[13px] focus-visible:outline-none focus-visible:ring-2"
          onClick={() => navigate({ to: '/audit' })}
        >
          Audit
        </button>
        <button
          className="text-wabi-muted hover:text-wabi-text focus-visible:ring-wabi-accent cursor-pointer rounded border-none bg-transparent px-2 py-1 text-[13px] focus-visible:outline-none focus-visible:ring-2"
          onClick={() => navigate({ to: '/trash' })}
        >
          Trash
        </button>

        {/* Avatar + dropdown */}
        <div className="relative">
          <button
            ref={avatarButtonRef}
            className="bg-wabi-accent focus-visible:ring-wabi-accent flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none text-[13px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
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
              className="bg-wabi-surface border-wabi-border absolute right-0 top-10 z-50 min-w-40 rounded-xl border py-1 shadow-[0_8px_32px_rgba(42,37,32,0.12)]"
            >
              {user && (
                <div className="border-wabi-border border-b px-4 py-2">
                  <p className="text-wabi-text truncate text-[13px] font-medium">
                    {user.name}
                  </p>
                  <p className="text-wabi-muted truncate text-[11px]">
                    {user.email}
                  </p>
                </div>
              )}
              <button
                role="menuitem"
                className="text-wabi-alt hover:bg-wabi-card focus-visible:bg-wabi-card w-full cursor-pointer border-none bg-transparent px-4 py-2.5 text-left text-[13px] transition-colors focus-visible:outline-none"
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
