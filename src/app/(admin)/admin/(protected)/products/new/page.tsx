import { requireAdminPageSession } from '@/modules/authentication/presentation/session-cookie';
import { ProductFormClient } from '@/modules/products/presentation/ProductFormClient';

export const dynamic = 'force-dynamic';

export default async function NewProductPage() {
  await requireAdminPageSession();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">افزودن محصول جدید</h1>
        <p className="mt-1 text-sm text-slate-600">
          مشخصات محصول و تصویر آن را وارد کنید تا بلافاصله در کاتالوگ منتشر شود.
        </p>
      </div>

      <ProductFormClient mode="create" />
    </div>
  );
}
