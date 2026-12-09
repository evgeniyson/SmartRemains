import { Database } from "lucide-react";
import { LogoMark } from "./ui";

export function NoDatabase() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="card w-full max-w-md p-7">
        <div className="mb-6 flex items-center gap-3">
          <LogoMark size={40} />
          <span className="text-[20px] font-semibold">SmartRemains</span>
        </div>
        <div className="mb-3 flex items-center gap-2 text-warn">
          <Database size={18} />
          <p className="font-medium">База данных не подключена</p>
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
