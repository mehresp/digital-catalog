import { EditProductClient } from '@/modules/products/presentation/EditProductClient';

export function generateStaticParams() {
  return [{ id: '__id__' }];
}

export default function EditProductPage() {
  return <EditProductClient />;
}
