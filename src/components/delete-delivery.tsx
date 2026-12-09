"use client";

import { Trash2 } from "lucide-react";
import { deleteDelivery } from "@/app/actions/deliveries";
import { SubmitButton } from "./client";

export function DeleteDeliveryButton({
  id,
  label,
  compact = false,
}: {
  id: number;
  label: string;
  compact?: boolean;
}) {
  return (
    <form
      action={deleteDelivery}
      onSubmit={(e) => {
        if (!confirm(`Удалить поставку «${label}»? Остатки по её позициям уменьшатся.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      {compact ? (
        <SubmitButton className="btn h-9 w-9 px-0 text-muted hover:bg-bad/10 hover:text-[#ff8a8a]">
          <Trash2 size={16} aria-label="Удалить" />
        </SubmitButton>
      ) : (
        <SubmitButton className="btn-danger" pendingText="Удаляем…">
          <Trash2 size={16} /> Удалить поставку
        </SubmitButton>
      )}
    </form>
  );
}
