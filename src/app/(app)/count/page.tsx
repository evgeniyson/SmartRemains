import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProducts, getSupplierCounts, getSuppliers } from "@/lib/queries";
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
  const [suppliers, products, counts] = await Promise.all([getSuppliers(), getProducts(), getSupplierCounts()]);
  const due = counts.filter((c) => c.days_ago === null || c.days_ago > 0).map((c) => c.supplier_id);
  const initialSupplier =
    suppliers.find((s) => s.slug === sp.supplier)?.id ??
    suppliers.find((s) => due.includes(s.id))?.id ??
    suppliers[0]?.id ??
    null;

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow="Операции"
        title="Пересчёт"
        subtitle="Раз в день внесите, сколько осталось на складе. Разница с прошлым пересчётом — это расход на кухню. Пустые поля не меняются."
      />
      <CountForm suppliers={suppliers} products={products} counts={counts} initialSupplier={initialSupplier} />
    </div>
  );
}
