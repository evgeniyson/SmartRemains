import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getProducts, getSuppliers } from "@/lib/queries";
import { ProductsAdmin } from "./products-admin";

export const metadata: Metadata = { title: "Товары" };

export default async function ProductsPage() {
  await requireAdmin();
  const [suppliers, products] = await Promise.all([getSuppliers(), getProducts({ includeArchived: true })]);
  return <ProductsAdmin suppliers={suppliers} products={products} />;
}
