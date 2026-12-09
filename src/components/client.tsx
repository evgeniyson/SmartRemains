"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText,
  disabled,
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled}>
      {pending ? <Loader2 size={16} className="animate-spin" /> : null}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

const dateTimeFmt = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Время в часовом поясе устройства. На сервере рендерится пусто, чтобы не было сдвига. */
export function LocalTime({ iso, relative = false }: { iso: string; relative?: boolean }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const d = new Date(iso);
    const now = new Date();
    let t: string;
    if (relative) {
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      if (sameDay(d, now)) t = `сегодня, ${timeFmt.format(d)}`;
      else if (sameDay(d, yesterday)) t = `вчера, ${timeFmt.format(d)}`;
      else t = dateTimeFmt.format(d);
    } else {
      t = dateTimeFmt.format(d);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(t);
  }, [iso, relative]);
  return (
    <time dateTime={iso} className="tabular-nums">
      {text || " "}
    </time>
  );
}

/** Сегодняшняя дата устройства, 'YYYY-MM-DD'. */
export function localTodayIso() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
