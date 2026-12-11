import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDelivery, getProducts, getSuppliers } from "@/lib/queries";
import { fmtDayLong } from "@/lib/format";
import { DeliveryForm } from "@/components/delivery-form";
import { DeleteDeliveryButton } from "@/components/delete-delivery";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Поставка" };

export default async function EditDeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const delivery = Number(id) ? await getDelivery(Number(id)) : null;
  if (!delivery) notFound();
  const [suppliers, products] = await Promise.all([getSuppliers(), getProducts({ includeArchived: true })]);
  const supplier = suppliers.find((s) => s.id === delivery.supplier_id);

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow="Операции · поставки"
        title="Изменить поставку"
        subtitle={`${supplier?.name ?? ""} · ${fmtDayLong(delivery.delivered_on)}`}
        actions={<DeleteDeliveryButton id={delivery.id} label={`${supplier?.name}, ${fmtDayLong(delivery.delivered_on)}`} />}
      />
      <DeliveryForm suppliers={suppliers} products={products} initial={delivery} />
    </div>
  );
}
