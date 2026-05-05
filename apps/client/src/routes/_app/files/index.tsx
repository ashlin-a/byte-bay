import { createFileRoute } from '@tanstack/react-router';
import { FileBrowser } from '../../../components/FileBrowser';

export const Route = createFileRoute('/_app/files/')({
  component: () => <FileBrowser />,
});
