import { redirect } from 'next/navigation';
import { getAdminSessionFromRequest } from '@/modules/authentication/presentation/session-cookie';
import { LoginForm } from '@/modules/authentication/presentation/LoginForm';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const session = await getAdminSessionFromRequest();
  if (session) {
    redirect('/admin/dashboard');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-bold text-slate-900">ورود مدیر کاتالوگ</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            برای مدیریت محصولات، تنظیمات و دریافت QR وارد شوید.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
