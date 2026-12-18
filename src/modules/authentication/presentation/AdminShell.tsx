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
      <div className="min-h-screen bg-slate-100 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/admin/dashboard" className="text-base font-bold text-slate-900">
                پنل مدیریت | {businessName}
              </Link>
              <nav className="flex flex-wrap items-center gap-1">
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    cleanPathname === item.href || cleanPathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              {catalogSlug ? (
                <a
                  href={`/c/${catalogSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  مشاهده کاتالوگ عمومی
                </a>
              ) : null}
              <span className="hidden text-slate-500 sm:inline" dir="ltr">
                @{username}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
              >
                {loggingOut ? 'خروج...' : 'خروج'}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </AdminAuthContext.Provider>
  );
}
