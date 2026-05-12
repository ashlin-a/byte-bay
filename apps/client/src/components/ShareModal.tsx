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
      className="fixed inset-0 bg-wabi-text/60 flex items-center justify-center z-[400]"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal
      aria-labelledby="share-title"
    >
      <div
        ref={containerRef}
        className="bg-wabi-surface border border-wabi-border rounded-2xl px-10 py-9 w-[480px] shadow-[0_16px_64px_rgba(42,37,32,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="share-title"
          className="font-serif text-2xl text-wabi-text mb-1.5 font-semibold"
        >
          Share {fileName}
        </h2>
        <p className="text-[13px] text-wabi-muted mb-7">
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
                  className="bg-wabi-bg border border-wabi-border rounded-lg px-3.5 py-3 mb-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-wabi-text">
                      {link.token}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] px-2 py-0.5 bg-wabi-accent/20 text-wabi-accent rounded-full">
                        {link.accessLevel}
                      </span>
                      <button
                        className="text-[11px] text-wabi-alt border-none bg-transparent cursor-pointer hover:underline focus-visible:outline-none"
                        onClick={() => revokeMutation.mutate(link.id)}
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-wabi-muted mt-1">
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

        <div className="border-t border-wabi-border my-6" />

        <label className="block text-[11px] text-wabi-muted mb-2 uppercase tracking-[0.06em]">
          Create new link
        </label>

        <div className="flex gap-2 mb-4">
          <div className="flex-1 px-3 py-2.5 border border-wabi-border rounded-lg bg-wabi-bg text-[13px] text-wabi-muted flex items-center">
            View only
          </div>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            placeholder="Expiry (optional)"
            className="flex-1 px-3 py-2.5 border border-wabi-border rounded-lg bg-wabi-bg text-[13px] text-wabi-text outline-none focus-visible:ring-2 focus-visible:ring-wabi-accent"
          />
        </div>

        <div className="flex gap-2 mb-6">
          <input
            type="number"
            value={maxDownloads}
            onChange={(e) => setMaxDownloads(e.target.value)}
            placeholder="Max downloads (optional)"
            min="1"
            className="flex-1 px-3 py-2.5 border border-wabi-border rounded-lg bg-wabi-bg text-[13px] text-wabi-text outline-none focus-visible:ring-2 focus-visible:ring-wabi-accent"
          />
          <button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
            className="px-4 py-2.5 bg-wabi-text text-wabi-bg border-none rounded-lg text-[13px] cursor-pointer disabled:opacity-60 hover:opacity-90 transition-opacity focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
          >
            {createMutation.isPending ? 'Creating…' : 'Create'}
          </button>
        </div>

        {linkUrl && (
          <div className="flex items-center gap-2 bg-wabi-bg border border-wabi-border rounded-lg px-3.5 py-2.5 mb-5">
            <span
              data-share-url
              className="flex-1 text-[12px] text-wabi-muted font-mono overflow-hidden text-ellipsis whitespace-nowrap"
            >
              {linkUrl}
            </span>
            <button
              onClick={handleCopy}
              className={`
                px-3 py-1.5 rounded-md text-[12px] border cursor-pointer transition-colors
                focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none
                ${
                  copied
                    ? 'border-wabi-accent bg-wabi-accent/15 text-wabi-accent'
                    : 'border-wabi-border bg-transparent text-wabi-muted hover:bg-wabi-card'
                }
              `}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <span className="sr-only" aria-live="polite">
              {copied ? 'Link copied to clipboard' : ''}
            </span>
          </div>
        )}

        <button
          className="w-full py-2.5 border border-wabi-border rounded-lg bg-transparent text-wabi-muted text-[13px] cursor-pointer hover:bg-wabi-card transition-colors focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}
