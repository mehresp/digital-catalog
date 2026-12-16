import { redirect } from 'next/navigation';
import { getServices } from '@/infrastructure/config/container';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { repos } = getServices();
  const primaryBusiness = await repos.businesses.findActivePrimary();

  if (primaryBusiness) {
    redirect(`/c/${primaryBusiness.slug}`);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-bold text-slate-900">کاتالوگ دیجیتال مبتنی بر QR</h1>
      <p className="mt-3 text-sm text-slate-600">
        هنوز کسب‌وکار فعالی برای این استقرار راه‌اندازی نشده است. لطفاً اسکریپت{' '}
        <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-xs">
          npm run db:seed
        </code>{' '}
        را اجرا کنید.
      </p>
    </main>
  );
}
