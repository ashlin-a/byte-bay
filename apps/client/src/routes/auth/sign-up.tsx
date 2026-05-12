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
    <div className="w-full h-full bg-wabi-bg flex items-center justify-center font-sans relative overflow-hidden">
      <div
        className="absolute pointer-events-none"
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
        className="absolute pointer-events-none"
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
        className="bg-wabi-surface border border-wabi-border rounded-2xl px-11 py-12 w-95 shadow-[0_4px_32px_rgba(42,37,32,0.08)]"
      >
        <h1 className="font-serif text-3xl text-wabi-text tracking-tight mb-1.5 font-semibold">
          ByteBay
        </h1>
        <p className="text-[13px] text-wabi-muted mb-9 font-sans">
          Your calm corner of the cloud
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <label
            htmlFor="signup-name"
            className="block text-[11px] text-wabi-muted mb-1.5 uppercase tracking-[0.04em]"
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
            className="w-full px-3.5 py-2.5 border border-wabi-border rounded-lg bg-wabi-bg text-wabi-text text-sm mb-5 outline-none focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:border-wabi-accent transition-colors"
          />

          <label
            htmlFor="signup-email"
            className="block text-[11px] text-wabi-muted mb-1.5 uppercase tracking-[0.04em]"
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
            className="w-full px-3.5 py-2.5 border border-wabi-border rounded-lg bg-wabi-bg text-wabi-text text-sm mb-5 outline-none focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:border-wabi-accent transition-colors"
          />

          <label
            htmlFor="signup-password"
            className="block text-[11px] text-wabi-muted mb-1.5 uppercase tracking-[0.04em]"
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
            className="w-full px-3.5 py-2.5 border border-wabi-border rounded-lg bg-wabi-bg text-wabi-text text-sm mb-5 outline-none focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:border-wabi-accent transition-colors"
          />

          {error && (
            <p className="text-[12px] text-wabi-alt mb-3" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-wabi-text text-wabi-bg border-none rounded-lg text-sm font-medium cursor-pointer mt-1 disabled:opacity-60 disabled:cursor-not-allowed hover:opacity-90 transition-opacity focus-visible:ring-2 focus-visible:ring-wabi-accent focus-visible:outline-none"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="text-center mt-6 text-[13px] text-wabi-muted">
          Have an account?{' '}
          <a
            href="/auth/sign-in"
            className="text-wabi-accent underline cursor-pointer"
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
