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
            className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[500] focus:bg-wabi-surface focus:border focus:border-wabi-border focus:px-4 focus:py-2 focus:rounded-lg focus:text-[13px] focus:text-wabi-text focus:shadow-md focus:ring-2 focus:ring-wabi-accent focus:outline-none"
          >
            Skip to main content
          </a>
          <Outlet />
        </>
      </QueryClientProvider>
    </ErrorBoundary>
  ),
});
