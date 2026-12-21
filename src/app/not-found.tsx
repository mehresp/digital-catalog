/* eslint-disable @next/next/no-html-link-for-pages */
export default function NotFoundPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-6 text-center text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[380px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(37,99,235,0.28),transparent_75%)]"
      />
      <div className="relative w-full max-w-lg rounded-3xl border border-slate-800 bg-[#0b1222]/90 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
        <span className="inline-flex items-center justify-center rounded-2xl border border-blue-500/35 bg-blue-500/12 px-5 py-2 text-3xl font-extrabold tracking-widest text-sky-300 shadow-[0_0_28px_-8px_rgba(56,189,248,0.65)]">
          ۴۰۴
        </span>
        <h1 className="mt-5 text-2xl font-extrabold text-white">
          صفحه یا کاتالوگ موردنظر پیدا نشد
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          ممکن است نشانی واردشده نادرست باشد یا کاتالوگ غیرفعال شده باشد.
        </p>
        <a
          href="/"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(37,99,235,0.8)] transition hover:bg-blue-500"
        >
          بازگشت به صفحه اصلی
        </a>
      </div>
    </main>
  );
}
