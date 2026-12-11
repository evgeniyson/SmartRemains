import { Database } from "lucide-react";
import { Art, LogoMark } from "./ui";

export function NoDatabase() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-bg p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[url(/ui/backgrounds/aurora.svg)] bg-cover bg-center opacity-70"
      />
      <div className="card relative w-full max-w-md p-7">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LogoMark size={40} />
            <span className="text-[20px] font-extrabold tracking-[-0.03em]">SmartRemains</span>
          </div>
          <Art name="empty" size={56} />
        </div>
        <div className="mb-3 flex items-center gap-2 text-warn">
          <Database size={18} />
          <p className="font-bold">База данных не подключена</p>
        </div>
        <p className="text-[14px] leading-relaxed text-muted">
          В настройках проекта на Vercel нужна переменная <code className="text-ink">DATABASE_URL</code>{" "}
          (строка подключения к Postgres). Проще всего: Vercel → Storage → Create Database → Neon, затем
          Redeploy. Таблицы и каталог товаров создадутся автоматически.
        </p>
      </div>
    </div>
  );
}
