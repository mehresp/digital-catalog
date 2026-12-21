'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await adminFetch('/api/admin/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      router.replace('/admin/dashboard');
      router.refresh();
    } catch (error) {
      if (error instanceof AdminApiClientError) {
        if (error.status === 429 && error.retryAfterSeconds) {
          setErrorMessage(
            `${error.message} (${error.retryAfterSeconds} ثانیه دیگر دوباره تلاش کنید.)`,
          );
        } else {
          setErrorMessage(error.message);
        }
      } else {
        setErrorMessage('امکان برقراری ارتباط با سرور وجود ندارد.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {errorMessage}
        </div>
      ) : null}

      <div>
        <label htmlFor="username" className="block text-sm font-medium text-slate-300">
          نام کاربری
        </label>
        <input
          id="username"
          name="username"
          type="text"
          dir="ltr"
          required
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mt-1.5 block w-full rounded-xl border border-slate-700/90 bg-[#060a14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/25"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-slate-300">
          گذرواژه
        </label>
        <input
          id="password"
          name="password"
          type="password"
          dir="ltr"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 block w-full rounded-xl border border-slate-700/90 bg-[#060a14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/25"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-2 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(37,99,235,0.35)] transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'در حال ورود...' : 'ورود به پنل مدیریت'}
      </button>
    </form>
  );
}
