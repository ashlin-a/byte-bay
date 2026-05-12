import { tokens } from '../lib/tokens';

export interface UploadItem {
  id: string;
  name: string;
  progress: number;
  done: boolean;
  error?: string;
  sizeLabel: string;
}

interface UploadProgressProps {
  items: UploadItem[];
}

export function UploadProgress({ items }: UploadProgressProps) {
  if (items.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex w-[320px] flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className="bg-wabi-surface border-wabi-border rounded-[10px] border px-4 py-3.5 shadow-[0_4px_20px_rgba(42,37,32,0.10)]"
          role="status"
        >
          <span className="sr-only">
            {item.done
              ? `${item.name}: upload complete`
              : item.error
                ? `${item.name}: upload failed`
                : `Uploading ${item.name}: ${item.progress}%`}
          </span>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-wabi-text mr-2 flex-1 truncate text-[13px] font-medium">
              {item.name}
            </span>
            {item.done && (
              <span className="text-wabi-accent shrink-0 text-[12px]">
                ✓ Done
              </span>
            )}
            {item.error && (
              <span className="text-wabi-alt shrink-0 text-[12px]">Failed</span>
            )}
          </div>

          {/* Progress bar */}
          <div className="bg-wabi-border h-1 overflow-hidden rounded-full">
            <div
              className="h-full rounded-full duration-300 motion-safe:transition-all"
              style={{
                width: `${item.progress}%`,
                background: item.error ? tokens.alt : tokens.accent,
              }}
            />
          </div>

          <div className="mt-1.5 flex justify-between">
            <span className="text-wabi-muted text-[11px]">
              {item.sizeLabel}
            </span>
            <span className="text-wabi-muted text-[11px]">
              {item.progress}%
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
