import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { signIn } from '../../lib/auth-client';
import { authApi } from '../../lib/api';
import { tokens } from '../../lib/tokens';

export const Route = createFileRoute('/auth/sign-up')({
  component: SignUpPage,
});

function SignUpPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.signUp({ name, email, password });
      const result = await signIn.email({ email, password });
      if (result.error) {
        setError(result.error.message ?? 'Sign in after sign-up failed');
      } else {
        await navigate({ to: '/files' });
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Sign up failed. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-wabi-bg relative flex h-full w-full items-center justify-center overflow-hidden font-sans">
      <div
        className="pointer-events-none absolute"
        style={{
          width: 420,
          height: 420,
          borderRadius: '60% 40% 70% 30% / 50% 60% 40% 60%',
          background: tokens.accent,
          opacity: 0.07,
          top: -80,
          right: -80,
        }}
      />
      <div
        className="pointer-events-none absolute"
        style={{
          width: 300,
          height: 300,
          borderRadius: '40% 60% 30% 70% / 60% 40% 60% 40%',
          background: tokens.alt,
          opacity: 0.06,
          bottom: -60,
          left: -60,
        }}
      />

      <div
        id="main-content"
        className="bg-wabi-surface border-wabi-border w-95 rounded-2xl border px-11 py-12 shadow-[0_4px_32px_rgba(42,37,32,0.08)]"
      >
        <h1 className="text-wabi-text mb-1.5 font-serif text-3xl font-semibold tracking-tight">
          ByteBay
        </h1>
        <p className="text-wabi-muted mb-9 font-sans text-[13px]">
          Your calm corner of the cloud
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <label
            htmlFor="signup-name"
            className="text-wabi-muted mb-1.5 block text-[11px] uppercase tracking-[0.04em]"
          >
            Name
          </label>
          <input
            id="signup-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            required
            autoComplete="name"
            className="border-wabi-border bg-wabi-bg text-wabi-text focus-visible:ring-wabi-accent focus-visible:border-wabi-accent mb-5 w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none transition-colors focus-visible:ring-2"
          />

          <label
            htmlFor="signup-email"
            className="text-wabi-muted mb-1.5 block text-[11px] uppercase tracking-[0.04em]"
          >
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
            className="border-wabi-border bg-wabi-bg text-wabi-text focus-visible:ring-wabi-accent focus-visible:border-wabi-accent mb-5 w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none transition-colors focus-visible:ring-2"
          />

          <label
            htmlFor="signup-password"
            className="text-wabi-muted mb-1.5 block text-[11px] uppercase tracking-[0.04em]"
          >
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            autoComplete="new-password"
            className="border-wabi-border bg-wabi-bg text-wabi-text focus-visible:ring-wabi-accent focus-visible:border-wabi-accent mb-5 w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none transition-colors focus-visible:ring-2"
          />

          {error && (
            <p className="text-wabi-alt mb-3 text-[12px]" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="bg-wabi-text text-wabi-bg focus-visible:ring-wabi-accent mt-1 w-full cursor-pointer rounded-lg border-none py-3 text-sm font-medium transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="text-wabi-muted mt-6 text-center text-[13px]">
          Have an account?{' '}
          <a
            href="/auth/sign-in"
            className="text-wabi-accent cursor-pointer underline"
            onClick={(e) => {
              e.preventDefault();
              navigate({ to: '/auth/sign-in' });
            }}
          >
            Sign in
          </a>
        </p>
      </div>
    </div>
  );
}
