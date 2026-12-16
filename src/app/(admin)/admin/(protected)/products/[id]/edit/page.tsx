import { notFound } from 'next/navigation';
import { getServices } from '@/infrastructure/config/container';
import { requireAdminPageSession } from '@/modules/authentication/presentation/session-cookie';
import { ProductFormClient } from '@/modules/products/presentation/ProductFormClient';

export const dynamic = 'force-dynamic';

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAdminPageSession();
  const { id } = await params;
  const { productService } = getServices();

  let product;
  try {
    product = await productService.getById(id, auth.user.businessId);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">ویرایش محصول</h1>
        <p className="mt-1 text-sm text-slate-600">{product.name}</p>
      </div>

      <ProductFormClient mode="edit" initialProduct={product} />
    </div>
  );
}
