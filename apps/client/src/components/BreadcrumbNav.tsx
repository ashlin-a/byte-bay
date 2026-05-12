import { useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { foldersApi, type Folder } from '../lib/api';

interface BreadcrumbNavProps {
  folderId?: string;
}

function useBreadcrumbs(folderId?: string) {
  const { data: folder, isLoading: folderLoading } = useQuery<Folder>({
    queryKey: ['folder', folderId],
    queryFn: () => foldersApi.get(folderId!),
    enabled: !!folderId,
  });

  const { data: parentFolder, isLoading: parentLoading } = useQuery<Folder>({
    queryKey: ['folder', folder?.parentFolderId],
    queryFn: () => foldersApi.get(folder!.parentFolderId!),
    enabled: !!folder?.parentFolderId,
  });

  const crumbs: Array<{ id?: string; name: string }> = [{ name: 'Home' }];
  if (parentFolder)
    crumbs.push({ id: parentFolder.id, name: parentFolder.name });
  if (folder) crumbs.push({ id: folder.id, name: folder.name });

  return { crumbs, isLoading: folderLoading || parentLoading };
}

export function BreadcrumbNav({ folderId }: BreadcrumbNavProps) {
  const navigate = useNavigate();
  const { crumbs, isLoading } = useBreadcrumbs(folderId);

  if (isLoading && folderId) {
    return (
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-[13px] text-wabi-muted"
      >
        <span className="opacity-50">…</span>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1.5 text-[13px] text-wabi-muted"
    >
      <ol className="flex items-center gap-1.5 list-none m-0 p-0">
        {crumbs.map((crumb, i) => {
          const isLast = i === crumbs.length - 1;
          return (
            <li key={crumb.id ?? 'home'} className="flex items-center gap-1.5">
              {i > 0 && (
                <span className="text-wabi-border" aria-hidden>
                  /
                </span>
              )}
              {isLast ? (
                <span className="text-wabi-text" aria-current="page">
                  {crumb.name}
                </span>
              ) : (
                <button
                  className="text-wabi-accent hover:underline cursor-pointer border-none bg-transparent text-[13px] p-0 focus-visible:outline-none focus-visible:underline"
                  onClick={() => {
                    if (crumb.id) {
                      navigate({
                        to: '/files/$folderId',
                        params: { folderId: crumb.id },
                      });
                    } else {
                      navigate({ to: '/files' });
                    }
                  }}
                >
                  {crumb.name}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
