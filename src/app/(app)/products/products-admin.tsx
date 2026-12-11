"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { ArchiveRestore, ArrowRightLeft, Loader2, Trash2 } from "lucide-react";
import { Icon } from "@/components/icons";
import type { Product, Supplier } from "@/lib/queries";
import { fmtQty, plural, UNITS } from "@/lib/format";
import { deleteProducts, moveProducts, restoreProducts, saveProduct, type BulkResult } from "@/app/actions/admin";
import { SupplierChips } from "@/components/supplier-chips";
import { Modal } from "@/components/modal";
import { SubmitButton } from "@/components/client";
import { EmptyState, Notice, PageHeader, ProductThumb } from "@/components/ui";

type Dialog = { kind: "move" | "delete"; ids: number[] } | null;
type Flash = { kind: "ok" | "error"; text: string } | null;

const iconBtn = "btn h-9 w-9 shrink-0 px-0 text-muted hover:bg-panel-2 hover:text-ink";

export function ProductsAdmin({ suppliers, products }: { suppliers: Supplier[]; products: Product[] }) {
  const [supplier, setSupplier] = useState<number | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  const [highlight, setHighlight] = useState<Set<number>>(() => new Set());
  const [pendingTarget, setPendingTarget] = useState<number | "delete" | null>(null);
  const [pending, startTransition] = useTransition();

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const active = products.filter((p) => !p.archived);
  const deleted = products.filter((p) => p.archived);
  const pool = showDeleted ? deleted : active;
  const visible = pool.filter((p) => (supplier ? p.supplier_id === supplier : true));
  const counts = new Map(suppliers.map((s) => [s.id, active.filter((p) => p.supplier_id === s.id).length]));
  const picked = [...selected].filter((id) => byId.has(id));

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 6000);
    return () => clearTimeout(t);
  }, [flash]);
  useEffect(() => {
    if (!highlight.size) return;
    const t = setTimeout(() => setHighlight(new Set()), 2600);
    return () => clearTimeout(t);
  }, [highlight]);

  const toggle = (id: number) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setGroup = (ids: number[], on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const openDialog = (kind: "move" | "delete", ids: number[]) => {
    setDialogError(null);
    setDialog({ kind, ids });
  };

  const run = (target: number | "delete" | "restore", action: () => Promise<BulkResult>, ids: number[]) => {
    setPendingTarget(target === "restore" ? null : target);
    startTransition(async () => {
      const res = await action();
      setPendingTarget(null);
      if (!res.ok) {
        if (target === "restore") setFlash({ kind: "error", text: res.error });
        else setDialogError(res.error);
        return;
      }
      setDialog(null);
      setFlash({ kind: "ok", text: res.message });
      if (target !== "delete") setHighlight(new Set(ids));
      stopSelecting();
    });
  };

  return (
    <div className={selecting ? "pb-20 lg:pb-0" : ""}>
      <PageHeader
        eyebrow="Управление"
        title="Товары"
        subtitle="Названия, единицы, минимумы. Позиции можно переносить к другому поставщику и удалять"
        actions={
          showDeleted ? null : selecting ? (
            <button className="btn-ghost" onClick={stopSelecting}>
              <Icon name="check" size={16} /> Готово
            </button>
          ) : (
            <>
              <button className="btn-ghost" onClick={() => setSelecting(true)} disabled={!active.length}>
                <Icon name="list" size={16} /> Выбрать
              </button>
              <button className="btn-primary" onClick={() => setEditing("new")}>
                <Icon name="plus" size={16} /> Добавить позицию
              </button>
            </>
          )
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <SupplierChips suppliers={suppliers} value={supplier} onChange={setSupplier} counts={showDeleted ? undefined : counts} />
        {deleted.length || showDeleted ? (
          <div className="flex w-fit rounded-[12px] border border-line bg-field p-1">
            {[
              { on: false, label: "В каталоге", n: active.length },
              { on: true, label: "Удалённые", n: deleted.length },
            ].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => {
                  setShowDeleted(t.on);
                  stopSelecting();
                }}
                className={`flex h-9 items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-bold ${
                  showDeleted === t.on ? "bg-accent-soft text-accent-light ring-1 ring-accent-line" : "text-muted"
                }`}
              >
                {t.label} <span className="text-[12px] font-medium tabular-nums opacity-70">{t.n}</span>
              </button>
            ))}
          </div>
        ) : null}
        {flash ? <Notice kind={flash.kind}>{flash.text}</Notice> : null}
        {showDeleted ? (
          <p className="text-[13px] text-muted">
            Удалённые позиции не видны в остатках, пересчёте, заявках и новых поставках. Записи о них в журнале и
            прошлых поставках сохранены.
          </p>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          art="empty"
          title={showDeleted ? "Удалённых позиций нет" : "Здесь пока пусто"}
          text={
            showDeleted
              ? "Всё, что удалите из каталога, появится здесь — отсюда позицию можно вернуть."
              : "У этого поставщика нет позиций. Добавьте новую или перенесите сюда существующие."
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          {suppliers
            .map((s) => ({ ...s, items: visible.filter((p) => p.supplier_id === s.id) }))
            .filter((g) => g.items.length)
            .map((g) => {
              const ids = g.items.map((p) => p.id);
              const allOn = ids.every((id) => selected.has(id));
              return (
                <section key={g.id}>
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <h2 className="text-[16px] font-bold tracking-[-0.02em]">
                      {g.name} <span className="ml-1 text-[13px] font-medium text-faint tabular-nums">{g.items.length}</span>
                    </h2>
                    {selecting ? (
                      <button
                        type="button"
                        className="text-[13px] font-bold text-accent-light hover:underline"
                        onClick={() => setGroup(ids, !allOn)}
                      >
                        {allOn ? "Снять выбор" : "Выбрать все"}
                      </button>
                    ) : null}
                  </div>
                  <div className="card overflow-hidden">
                    <ul className="divide-y divide-line">
                      {g.items.map((p) =>
                        selecting ? (
                          <li key={p.id}>
                            <label
                              className={`flex cursor-pointer items-center gap-3 px-3 py-2 select-none md:px-5 ${
                                selected.has(p.id) ? "bg-accent/[0.08]" : "hover:bg-panel-2/50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selected.has(p.id)}
                                onChange={() => toggle(p.id)}
                                className="h-5 w-5 shrink-0 accent-accent"
                                aria-label={p.name}
                              />
                              <ProductThumb src={p.image} alt={p.name} size={40} />
                              <ProductInfo p={p} />
                            </label>
                          </li>
                        ) : (
                          <li
                            key={p.id}
                            className={`flex items-center gap-2 px-3 py-2 transition-colors duration-700 sm:gap-3 md:px-5 ${
                              highlight.has(p.id) ? "bg-accent/[0.12]" : ""
                            }`}
                          >
                            <ProductThumb src={p.image} alt={p.name} size={40} />
                            <ProductInfo p={p} />
                            {showDeleted ? (
                              <button
                                className="btn-ghost h-9 shrink-0 px-3 text-[13px]"
                                disabled={pending}
                                onClick={() => run("restore", () => restoreProducts([p.id]), [p.id])}
                              >
                                <ArchiveRestore size={15} /> Вернуть
                              </button>
                            ) : (
                              <div className="flex shrink-0 items-center">
                                <button
                                  className={iconBtn}
                                  onClick={() => setEditing(p)}
                                  aria-label={`Изменить: ${p.name}`}
                                  title="Изменить"
                                >
                                  <Icon name="edit" size={16} />
                                </button>
                                <button
                                  className={iconBtn}
                                  onClick={() => openDialog("move", [p.id])}
                                  aria-label={`Перенести: ${p.name}`}
                                  title="Перенести к другому поставщику"
                                >
                                  <ArrowRightLeft size={16} />
                                </button>
                                <button
                                  className={`${iconBtn} hover:!text-bad`}
                                  onClick={() => openDialog("delete", [p.id])}
                                  aria-label={`Удалить: ${p.name}`}
                                  title="Удалить"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            )}
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                </section>
              );
            })}
        </div>
      )}

      {selecting ? (
        <div className="fixed inset-x-0 bottom-16 z-20 border-t border-line bg-panel/95 px-4 py-3 backdrop-blur lg:sticky lg:bottom-4 lg:mt-4 lg:rounded-[18px] lg:border lg:px-5">
          <div className="mx-auto flex max-w-[1400px] items-center gap-2">
            <p className="flex-1 text-[14px] text-muted">
              Выбрано: <span className="font-bold text-ink tabular-nums">{picked.length}</span>
            </p>
            <button className="btn-ghost px-3 sm:px-4" disabled={!picked.length} onClick={() => openDialog("move", picked)}>
              <ArrowRightLeft size={16} /> Перенести
            </button>
            <button className="btn-danger px-3 sm:px-4" disabled={!picked.length} onClick={() => openDialog("delete", picked)}>
              <Trash2 size={16} /> Удалить
            </button>
          </div>
        </div>
      ) : null}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Новая позиция" : "Изменить позицию"}
      >
        {editing !== null ? (
          <ProductForm
            key={editing === "new" ? "new" : editing.id}
            product={editing === "new" ? null : editing}
            suppliers={suppliers}
            defaultSupplier={supplier ?? suppliers[0]?.id}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={dialog !== null}
        onClose={() => !pending && setDialog(null)}
        title={dialogTitle(dialog, byId)}
      >
        {dialog ? (
          <div className="flex flex-col gap-4">
            <PickedList items={dialog.ids.map((id) => byId.get(id)).filter((p): p is Product => !!p)} />
            {dialog.kind === "move" ? (
              <MoveChoices
                suppliers={suppliers}
                counts={counts}
                items={dialog.ids.map((id) => byId.get(id)).filter((p): p is Product => !!p)}
                pendingTarget={pendingTarget}
                disabled={pending}
                onPick={(sid) => run(sid, () => moveProducts(dialog.ids, sid), dialog.ids)}
              />
            ) : (
              <DeleteConfirm
                items={dialog.ids.map((id) => byId.get(id)).filter((p): p is Product => !!p)}
                pending={pendingTarget === "delete"}
                onCancel={() => setDialog(null)}
                onConfirm={() => run("delete", () => deleteProducts(dialog.ids), dialog.ids)}
              />
            )}
            {dialogError ? <Notice kind="error">{dialogError}</Notice> : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function dialogTitle(dialog: Dialog, byId: Map<number, Product>) {
  if (!dialog) return "";
  const n = dialog.ids.length;
  const one = n === 1 ? byId.get(dialog.ids[0])?.name : null;
  if (dialog.kind === "move") return one ? `Перенести «${one}»` : `Перенести ${n} ${plural(n, "позицию", "позиции", "позиций")}`;
  return one ? `Удалить «${one}»?` : `Удалить ${n} ${plural(n, "позицию", "позиции", "позиций")}?`;
}

function ProductInfo({ p }: { p: Product }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="truncate text-[14px]">{p.name}</p>
      <p className="truncate text-[12px] text-faint tabular-nums">
        {p.unit} · мин. {p.min_stock ? fmtQty(p.min_stock) : "—"} · на складе {fmtQty(p.stock)}
      </p>
    </div>
  );
}

function PickedList({ items }: { items: Product[] }) {
  if (items.length <= 1) return null;
  const shown = items.slice(0, 5);
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((p) => (
        <span key={p.id} className="rounded-full border border-line bg-panel-2 px-2.5 py-1 text-[12.5px]">
          {p.name}
        </span>
      ))}
      {items.length > shown.length ? (
        <span className="px-1 py-1 text-[12.5px] text-faint">и ещё {items.length - shown.length}</span>
      ) : null}
    </div>
  );
}

function MoveChoices({
  suppliers,
  counts,
  items,
  pendingTarget,
  disabled,
  onPick,
}: {
  suppliers: Supplier[];
  counts: Map<number, number>;
  items: Product[];
  pendingTarget: number | "delete" | null;
  disabled: boolean;
  onPick: (supplierId: number) => void;
}) {
  const from = new Set(items.map((p) => p.supplier_id));
  return (
    <div>
      <p className="mb-2.5 text-[13px] text-muted">
        К какому поставщику перенести? Позиция встанет в конец его списка, остаток и история сохранятся.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {suppliers.map((s) => {
          const here = from.size === 1 && from.has(s.id);
          return (
            <button
              key={s.id}
              type="button"
              disabled={disabled || here}
              onClick={() => onPick(s.id)}
              className="btn-ghost h-12 justify-between px-3.5 text-left"
            >
              <span className="truncate">{s.name}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-faint">
                {pendingTarget === s.id ? (
                  <Loader2 size={15} className="animate-spin text-accent-light" />
                ) : here ? (
                  "сейчас здесь"
                ) : (
                  <span className="tabular-nums">{counts.get(s.id) ?? 0}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DeleteConfirm({
  items,
  pending,
  onCancel,
  onConfirm,
}: {
  items: Product[];
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const withStock = items.filter((p) => p.stock > 0);
  return (
    <>
      <p className="text-[14px] text-muted">
        {items.length === 1 ? "Позиция пропадёт" : "Позиции пропадут"} из остатков, пересчёта, заявок и новых поставок.
        Журнал и прошлые поставки не изменятся, вернуть можно в «Удалённых». Позиция без единой поставки и
        пересчёта удаляется насовсем.
      </p>
      {withStock.length ? (
        <Notice kind="warn">
          На складе ещё есть:{" "}
          {withStock
            .slice(0, 4)
            .map((p) => `${p.name} — ${fmtQty(p.stock)} ${p.unit}`)
            .join(", ")}
          {withStock.length > 4 ? ` и ещё ${withStock.length - 4}` : ""}. Этот остаток перестанет учитываться.
        </Notice>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel} disabled={pending}>
          Отмена
        </button>
        <button type="button" className="btn-danger" onClick={onConfirm} disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Удалить
        </button>
      </div>
    </>
  );
}

function ProductForm({
  product,
  suppliers,
  defaultSupplier,
  onDone,
}: {
  product: Product | null;
  suppliers: Supplier[];
  defaultSupplier?: number;
  onDone: () => void;
}) {
  const [state, action] = useActionState(saveProduct, null);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} className="flex flex-col gap-4">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <div>
        <label className="label" htmlFor="pf-name">
          Название (как в заявке)
        </label>
        <input id="pf-name" name="name" className="field" defaultValue={product?.name ?? ""} required autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="pf-supplier">
          Поставщик
        </label>
        <select
          id="pf-supplier"
          name="supplier_id"
          className="field"
          defaultValue={product?.supplier_id ?? defaultSupplier}
        >
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="pf-unit">
            Единица
          </label>
          <input
            id="pf-unit"
            name="unit"
            className="field"
            list="units"
            defaultValue={product?.unit ?? "шт"}
            maxLength={12}
          />
          <datalist id="units">
            {UNITS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="pf-min">
            Минимум
          </label>
          <input
            id="pf-min"
            name="min_stock"
            className="field"
            inputMode="decimal"
            defaultValue={product?.min_stock ? String(product.min_stock).replace(".", ",") : ""}
            placeholder="0"
          />
        </div>
      </div>
      {state?.error ? <Notice kind="error">{state.error}</Notice> : null}
      <SubmitButton className="btn-primary w-full" pendingText="Сохраняем…">
        {product ? "Сохранить" : "Добавить"}
      </SubmitButton>
    </form>
  );
}
