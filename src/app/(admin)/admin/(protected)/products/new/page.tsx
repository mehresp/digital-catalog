import { ProductFormClient } from '@/modules/products/presentation/ProductFormClient';

export default function NewProductPage() {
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
