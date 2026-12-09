import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProducts, getSuppliers } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import { CountForm } from "./count-form";

export const metadata: Metadata = { title: "Пересчёт" };

export default async function CountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const [suppliers, products] = await Promise.all([getSuppliers(), getProducts()]);
  const initialSupplier = suppliers.find((s) => s.slug === sp.supplier)?.id ?? suppliers[0]?.id ?? null;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Пересчёт"
        subtitle="Внесите фактические остатки. Пустые поля не меняются, поэтому можно пересчитать только часть позиций."
      />
      <CountForm suppliers={suppliers} products={products} initialSupplier={initialSupplier} />
    </div>
  );
}
