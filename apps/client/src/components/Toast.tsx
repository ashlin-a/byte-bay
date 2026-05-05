import { useEffect, useState } from 'react';

interface ToastProps {
  message: string;
  onDismiss: () => void;
  duration?: number;
}

export function Toast({ message, onDismiss, duration = 2200 }: ToastProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onDismiss, 200);
    }, duration);
    return () => clearTimeout(timer);
  }, [duration, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`
        absolute bottom-4 left-1/2 -translate-x-1/2
        bg-wabi-text text-wabi-bg px-[18px] py-2 rounded-full
        text-[12.5px] font-sans pointer-events-none whitespace-nowrap
        shadow-[0_4px_20px_rgba(42,37,32,0.18)] z-50
        motion-safe:transition-opacity duration-200
        ${visible ? 'opacity-100' : 'opacity-0'}
      `}
    >
      {message}
    </div>
  );
}

export function useToast() {
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => setToast(msg);
  const clearToast = () => setToast(null);

  const toastEl = toast ? (
    <Toast message={toast} onDismiss={clearToast} />
  ) : null;

  return { showToast, toastEl };
}
