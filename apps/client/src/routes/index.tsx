import { createFileRoute, redirect } from '@tanstack/react-router';
import { authClient } from '../lib/auth-client';

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (session.data?.session) {
      throw redirect({ to: '/files' });
    }
    throw redirect({ to: '/auth/sign-in' });
  },
});
