import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../lib/query-client';
import { ErrorBoundary } from '../components/ErrorBoundary';

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <>
          <a
            href="#main-content"
            className="focus:z-500 focus:bg-wabi-surface focus:border-wabi-border focus:text-wabi-text focus:ring-wabi-accent sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:border focus:px-4 focus:py-2 focus:text-[13px] focus:shadow-md focus:outline-none focus:ring-2"
          >
            Skip to main content
          </a>
          <Outlet />
        </>
      </QueryClientProvider>
    </ErrorBoundary>
  ),
});
