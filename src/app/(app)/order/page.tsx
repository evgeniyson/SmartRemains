import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProducts, getSuppliers } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import { OrderBuilder } from "./order-builder";

export const metadata: Metadata = { title: "Заявка" };

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const [suppliers, products] = await Promise.all([getSuppliers(), getProducts()]);
  const initialSupplier = suppliers.find((s) => s.slug === sp.supplier)?.id ?? suppliers[0]?.id ?? null;

  return (
    <div>
      <PageHeader
        title="Заявка поставщику"
        subtitle="Отметьте, что нужно заказать: текст заявки соберётся сам, его можно скопировать"
      />
      <OrderBuilder suppliers={suppliers} products={products} initialSupplier={initialSupplier} />
    </div>
  );
}
