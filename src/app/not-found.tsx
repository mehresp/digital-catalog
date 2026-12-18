/* eslint-disable @next/next/no-html-link-for-pages */
export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-semibold text-slate-500">۴۰۴</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">صفحه یا کاتالوگ موردنظر پیدا نشد</h1>
      <p className="mt-3 text-sm text-slate-600">
        ممکن است نشانی واردشده نادرست باشد یا کاتالوگ غیرفعال شده باشد.
      </p>
      <a
        href="/"
        className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
      >
        بازگشت به صفحه اصلی
      </a>
    </main>
  );
}
