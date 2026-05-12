import { useState, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { sharedLinksApi, type SharedLink } from '../lib/api';
import { useFocusTrap } from '../lib/focus-trap';

interface ShareModalProps {
  fileId: string;
  fileName: string;
  existingLinks?: SharedLink[];
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

export function ShareModal({
  fileId,
  fileName,
  existingLinks = [],
  onClose,
  onSuccess,
}: ShareModalProps) {
  const [expiresAt, setExpiresAt] = useState('');
  const [maxDownloads, setMaxDownloads] = useState('');
  const [newLink, setNewLink] = useState<SharedLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [links, setLinks] = useState<SharedLink[]>(existingLinks);
  const containerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(containerRef);

  const createMutation = useMutation({
    mutationFn: () =>
      sharedLinksApi.create({
        fileId,
        accessLevel: 'view',
        expiresAt: expiresAt
          ? new Date(expiresAt + 'T23:59:59').toISOString()
          : undefined,
        maxDownloads: maxDownloads ? parseInt(maxDownloads) : undefined,
      }),
    onSuccess: (link) => {
      setNewLink(link);
      setLinks((prev) => [link, ...prev]);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => sharedLinksApi.revoke(id),
    onSuccess: (_, id) => {
      setLinks((prev) => prev.filter((l) => l.id !== id));
      onSuccess('Link revoked');
    },
  });

  const linkUrl = newLink
    ? `${window.location.origin}/share/${newLink.token}`
    : null;

  const handleCopy = async () => {
    if (!linkUrl) return;
    try {
      await navigator.clipboard.writeText(linkUrl);
    } catch {
      // Clipboard API unavailable (non-HTTPS or denied) — select the text instead
      const el = document.querySelector<HTMLSpanElement>('[data-share-url]');
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="bg-wabi-text/60 z-400 fixed inset-0 flex items-center justify-center"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal
      aria-labelledby="share-title"
    >
      <div
        ref={containerRef}
        className="bg-wabi-surface border-wabi-border w-[480px] rounded-2xl border px-10 py-9 shadow-[0_16px_64px_rgba(42,37,32,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="share-title"
          className="text-wabi-text mb-1.5 font-serif text-2xl font-semibold"
        >
          Share {fileName}
        </h2>
        <p className="text-wabi-muted mb-7 text-[13px]">
          Create a link anyone can use to access this file
        </p>

        {/* Existing links */}
        {links.filter((l) => !l.isRevoked).length > 0 && (
          <div className="mb-6">
            {links
              .filter((l) => !l.isRevoked)
              .map((link) => (
                <div
                  key={link.id}
                  className="bg-wabi-bg border-wabi-border mb-2 rounded-lg border px-3.5 py-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-wabi-text text-[12px]">
                      {link.token}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="bg-wabi-accent/20 text-wabi-accent rounded-full px-2 py-0.5 text-[11px]">
                        {link.accessLevel}
                      </span>
                      <button
                        className="text-wabi-alt cursor-pointer border-none bg-transparent text-[11px] hover:underline focus-visible:outline-none"
                        onClick={() => revokeMutation.mutate(link.id)}
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                  <p className="text-wabi-muted mt-1 text-[11px]">
                    {link.expiresAt
                      ? `Expires ${new Date(link.expiresAt).toLocaleDateString('en-GB')}`
                      : 'No expiry'}
                    {link.maxDownloads
                      ? ` · ${link.maxDownloads} max downloads`
                      : ' · No download limit'}
                  </p>
                </div>
              ))}
          </div>
        )}

        <div className="border-wabi-border my-6 border-t" />

        <label className="text-wabi-muted mb-2 block text-[11px] uppercase tracking-[0.06em]">
          Create new link
        </label>

        <div className="mb-4 flex gap-2">
          <div className="border-wabi-border bg-wabi-bg text-wabi-muted flex flex-1 items-center rounded-lg border px-3 py-2.5 text-[13px]">
            View only
          </div>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            placeholder="Expiry (optional)"
            className="border-wabi-border bg-wabi-bg text-wabi-text focus-visible:ring-wabi-accent flex-1 rounded-lg border px-3 py-2.5 text-[13px] outline-none focus-visible:ring-2"
          />
        </div>

        <div className="mb-6 flex gap-2">
          <input
            type="number"
            value={maxDownloads}
            onChange={(e) => setMaxDownloads(e.target.value)}
            placeholder="Max downloads (optional)"
            min="1"
            className="border-wabi-border bg-wabi-bg text-wabi-text focus-visible:ring-wabi-accent flex-1 rounded-lg border px-3 py-2.5 text-[13px] outline-none focus-visible:ring-2"
          />
          <button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
            className="bg-wabi-text text-wabi-bg focus-visible:ring-wabi-accent cursor-pointer rounded-lg border-none px-4 py-2.5 text-[13px] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 disabled:opacity-60"
          >
            {createMutation.isPending ? 'Creating…' : 'Create'}
          </button>
        </div>

        {linkUrl && (
          <div className="bg-wabi-bg border-wabi-border mb-5 flex items-center gap-2 rounded-lg border px-3.5 py-2.5">
            <span
              data-share-url
              className="text-wabi-muted flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[12px]"
            >
              {linkUrl}
            </span>
            <button
              onClick={handleCopy}
              className={`focus-visible:ring-wabi-accent cursor-pointer rounded-md border px-3 py-1.5 text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                copied
                  ? 'border-wabi-accent bg-wabi-accent/15 text-wabi-accent'
                  : 'border-wabi-border text-wabi-muted hover:bg-wabi-card bg-transparent'
              } `}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <span className="sr-only" aria-live="polite">
              {copied ? 'Link copied to clipboard' : ''}
            </span>
          </div>
        )}

        <button
          className="border-wabi-border text-wabi-muted hover:bg-wabi-card focus-visible:ring-wabi-accent w-full cursor-pointer rounded-lg border bg-transparent py-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}
