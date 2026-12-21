'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { adminFetch } from '@/shared/http/admin-client';

interface AdminAuthContextValue {
  username: string;
  csrfToken: string;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminShell');
  }
  return ctx;
}

const NAV_ITEMS = [
  { href: '/admin/dashboard', label: 'داشبورد' },
  { href: '/admin/products', label: 'محصولات' },
  { href: '/admin/settings', label: 'تنظیمات و قالب' },
];

export function AdminShell({
  username,
  csrfToken,
  businessName,
  catalogSlug,
  children,
}: {
  username: string;
  csrfToken: string;
  businessName: string;
  catalogSlug: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const cleanPathname = pathname.replace(/\/+$/, '') || '/';
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await adminFetch('/api/admin/auth/logout', {
        method: 'POST',
        csrfToken,
      });
    } finally {
      router.replace('/admin/login');
      router.refresh();
    }
  }

  return (
    <AdminAuthContext.Provider value={{ username, csrfToken }}>
      <div className="min-h-screen bg-[#f3f6fb] bg-tech-grid-light text-slate-900">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#070b16]/95 text-white backdrop-blur-xl">
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-gradient-to-l from-transparent via-blue-500 to-transparent"
          />
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <Link
                href="/admin/dashboard"
                className="flex items-center gap-2.5 text-sm font-bold text-white transition hover:text-sky-200 sm:text-base"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-500/40 bg-blue-600/20 text-sky-300 shadow-[0_0_16px_-4px_rgba(37,99,235,0.8)]">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" />
                    <path d="m3 7 9 5 9-5M12 22V12" />
                  </svg>
                </span>
                <span className="truncate">پنل مدیریت | {businessName}</span>
              </Link>

              <nav className="flex flex-wrap items-center gap-1" aria-label="منوی مدیریت">
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    cleanPathname === item.href || cleanPathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-[0_0_16px_rgba(37,99,235,0.4)]'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              {catalogSlug ? (
                <a
                  href={`/c/${catalogSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 font-semibold text-blue-300 transition hover:bg-blue-500/20 hover:text-blue-200"
                >
                  <span>مشاهده کاتالوگ عمومی</span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7M7 7h10v10" />
                  </svg>
                </a>
              ) : null}
              <span
                className="hidden rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 font-mono text-xs text-slate-300 sm:inline"
                dir="ltr"
              >
                @{username}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-1.5 font-semibold text-rose-300 transition hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-60"
              >
                {loggingOut ? 'خروج...' : 'خروج'}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </AdminAuthContext.Provider>
  );
}
