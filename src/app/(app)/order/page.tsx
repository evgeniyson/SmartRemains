import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getDeliveryIntervals, getProductsEx, getSuppliers } from "@/lib/queries";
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
  const [suppliers, products, intervals] = await Promise.all([
    getSuppliers(),
    getProductsEx(),
    getDeliveryIntervals(),
  ]);
  const initialSupplier = suppliers.find((s) => s.slug === sp.supplier)?.id ?? suppliers[0]?.id ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Операции"
        title="Заявка поставщику"
        subtitle="Приложение подберёт количество по расходу, его можно поправить. Текст заявки соберётся сам."
      />
      <OrderBuilder
        suppliers={suppliers}
        products={products}
        intervals={Object.fromEntries(intervals)}
        initialSupplier={initialSupplier}
      />
    </div>
  );
}
