import type { ReactNode } from 'react';
import { getServices } from '@/infrastructure/config/container';
import { AdminShell } from '@/modules/authentication/presentation/AdminShell';
import { requireAdminPageSession } from '@/modules/authentication/presentation/session-cookie';

export const dynamic = 'force-dynamic';

export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireAdminPageSession();
  const { repos } = getServices();
  const business = await repos.businesses.findById(auth.user.businessId);

  return (
    <AdminShell
      username={auth.user.username}
      csrfToken={auth.csrfToken}
      businessName={business?.name ?? 'کاتالوگ دیجیتال'}
      catalogSlug={business?.slug ?? null}
    >
      {children}
    </AdminShell>
  );
}
