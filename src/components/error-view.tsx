"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

/** Экран ошибки: чаще всего это временный сбой связи с базой, помогает повтор. */
export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  const [busy, setBusy] = useState(false);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4">
      <div className="card flex max-w-md flex-col items-center px-6 py-10 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-warn-soft text-warn">
          <Icon name="warning" size={22} />
        </div>
        <p className="text-[18px] font-bold tracking-[-0.025em]">Не удалось загрузить страницу</p>
        <p className="mt-1.5 text-[14px] text-muted">
          Скорее всего, на секунду пропала связь с сервером. Нажмите «Обновить» — обычно этого достаточно.
        </p>
        <button
          type="button"
          className="btn-primary mt-5"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            retry();
            setTimeout(() => setBusy(false), 1500);
          }}
        >
          <Icon name="refresh" size={16} className={busy ? "animate-spin" : ""} /> Обновить
        </button>
        {digest ? <p className="mt-5 font-mono text-[11px] text-faint">Код ошибки: {digest}</p> : null}
      </div>
    </div>
  );
}
