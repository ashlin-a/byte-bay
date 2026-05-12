import { useEffect, useRef, useState } from 'react';
import { tokens } from '../lib/tokens';

export type ToastType = 'info' | 'success' | 'error';

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  duration: number;
}

interface ToastCardProps {
  item: ToastItem;
  onDismiss: (id: string) => void;
}

function ToastCard({ item, onDismiss }: ToastCardProps) {
  const [show, setShow] = useState(false);
  const dismissedRef = useRef(false);

  const dismiss = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setShow(false);
    setTimeout(() => onDismiss(item.id), 280);
  };

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShow(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const t = setTimeout(dismiss, item.duration);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isError = item.type === 'error';
  const color = isError ? tokens.alt : tokens.accent;

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className="relative w-[320px] bg-wabi-surface border border-wabi-border rounded-[10px] shadow-[0_4px_24px_rgba(42,37,32,0.13)] overflow-hidden"
      style={{
        transition: 'opacity 280ms ease, transform 280ms ease',
        opacity: show ? 1 : 0,
        transform: show ? 'translateX(0)' : 'translateX(1.25rem)',
      }}
    >
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-[10px]"
        style={{ background: color }}
      />

      <div className="pl-[18px] pr-3 py-3 flex items-start gap-2">
        <span className="flex-1 text-[13px] text-wabi-text font-sans leading-snug">
          {item.message}
        </span>
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="shrink-0 text-wabi-muted hover:text-wabi-text transition-colors cursor-pointer border-none bg-transparent p-0 text-[18px] leading-none mt-[-1px]"
        >
          ×
        </button>
      </div>

      <div className="h-[2px] bg-wabi-border">
        <div
          className="h-full origin-left"
          style={{
            background: color,
            animationName: 'toast-progress',
            animationTimingFunction: 'linear',
            animationFillMode: 'forwards',
            animationDuration: `${item.duration}ms`,
          }}
        />
      </div>
    </div>
  );
}

export function useToast() {
  const [items, setItems] = useState<ToastItem[]>([]);

  const DURATION: Record<ToastType, number> = {
    error: 5000,
    success: 2500,
    info: 3500,
  };

  const showToast = (
    message: string,
    type: ToastType = 'info',
    duration = DURATION[type],
  ) => {
    setItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), message, type, duration },
    ]);
  };

  const dismiss = (id: string) =>
    setItems((prev) => prev.filter((t) => t.id !== id));

  const toastEl =
    items.length > 0 ? (
      <div className="fixed bottom-6 right-6 flex flex-col gap-2 z-[60] pointer-events-none">
        {items.map((item) => (
          <div key={item.id} className="pointer-events-auto">
            <ToastCard item={item} onDismiss={dismiss} />
          </div>
        ))}
      </div>
    ) : null;

  return { showToast, toastEl };
}
