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
    <div className="fixed bottom-6 right-6 w-[320px] flex flex-col gap-2 z-50">
      {items.map((item) => (
        <div
          key={item.id}
          className="bg-wabi-surface border border-wabi-border rounded-[10px] px-4 py-3.5 shadow-[0_4px_20px_rgba(42,37,32,0.10)]"
          role="status"
        >
          <span className="sr-only">
            {item.done
              ? `${item.name}: upload complete`
              : item.error
                ? `${item.name}: upload failed`
                : `Uploading ${item.name}: ${item.progress}%`}
          </span>
          <div className="flex justify-between items-center mb-2">
            <span className="text-[13px] text-wabi-text font-medium truncate flex-1 mr-2">
              {item.name}
            </span>
            {item.done && (
              <span className="text-[12px] text-wabi-accent shrink-0">
                ✓ Done
              </span>
            )}
            {item.error && (
              <span className="text-[12px] text-wabi-alt shrink-0">Failed</span>
            )}
          </div>

          {/* Progress bar */}
          <div className="h-1 rounded-full bg-wabi-border overflow-hidden">
            <div
              className="h-full rounded-full motion-safe:transition-all duration-300"
              style={{
                width: `${item.progress}%`,
                background: item.error ? tokens.alt : tokens.accent,
              }}
            />
          </div>

          <div className="flex justify-between mt-1.5">
            <span className="text-[11px] text-wabi-muted">
              {item.sizeLabel}
            </span>
            <span className="text-[11px] text-wabi-muted">
              {item.progress}%
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
