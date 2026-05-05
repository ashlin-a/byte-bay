import { createFileRoute } from '@tanstack/react-router';
import { FileBrowser } from '../../../components/FileBrowser';

export const Route = createFileRoute('/_app/files/$folderId')({
  component: FolderPage,
});

function FolderPage() {
  const { folderId } = Route.useParams();
  return <FileBrowser folderId={folderId} />;
}
