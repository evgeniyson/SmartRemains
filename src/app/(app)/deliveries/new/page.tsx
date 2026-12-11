import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProducts, getSuppliers } from "@/lib/queries";
import { DeliveryForm } from "@/components/delivery-form";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Новая поставка" };

export default async function NewDeliveryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const [suppliers, products] = await Promise.all([getSuppliers(), getProducts()]);
  const initialSupplier = suppliers.find((s) => s.slug === sp.supplier)?.id ?? null;

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Операции · поставки" title="Новая поставка" subtitle="Выберите поставщика и укажите, сколько чего привезли" />
      <DeliveryForm suppliers={suppliers} products={products} initialSupplier={initialSupplier} />
    </div>
  );
}
