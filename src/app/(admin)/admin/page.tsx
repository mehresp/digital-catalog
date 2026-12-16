import { redirect } from 'next/navigation';
import { getAdminSessionFromRequest } from '@/modules/authentication/presentation/session-cookie';

export const dynamic = 'force-dynamic';

export default async function AdminIndexPage() {
  const session = await getAdminSessionFromRequest();
  if (session) {
    redirect('/admin/dashboard');
  }
  redirect('/admin/login');
}
