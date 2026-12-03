import { createProduct } from "../actions";
import { ProductForm } from "../product-form";

export default function NewProduct() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Novo produto</h1>
      <p className="text-sm text-gray-600">O produto nasce como rascunho. Depois de criar, cadastre variantes, imagens e o PDF, e então publique.</p>
      <div className="card"><ProductForm action={createProduct} isNew /></div>
    </div>
  );
}
