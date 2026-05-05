import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { authClient } from '../lib/auth-client';

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ location }) => {
    const session = await authClient.getSession();
    if (!session.data?.session) {
      throw redirect({
        to: '/auth/sign-in',
        search: { redirect: location.href },
      });
    }
  },
  component: () => <Outlet />,
});
