"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Boxes,
  ClipboardList,
  History,
  LayoutGrid,
  LogOut,
  Menu,
  PackagePlus,
  ScanLine,
  Send,
  Tags,
  TrendingDown,
  Users,
  X,
} from "lucide-react";
import { LogoMark } from "./ui";
import { logout } from "@/app/actions/auth";

type Item = { href: string; label: string; icon: React.ElementType; badge?: number; admin?: boolean };

function sections(alerts: number, countDue: number): { title: string; items: Item[] }[] {
  return [
    {
      title: "Обзор",
      items: [
        { href: "/", label: "Дашборд", icon: LayoutGrid },
        { href: "/stock", label: "Остатки", icon: Boxes, badge: alerts },
        { href: "/consumption", label: "Расход", icon: TrendingDown },
      ],
    },
    {
      title: "Операции",
      items: [
        { href: "/deliveries", label: "Поставки", icon: PackagePlus },
        { href: "/count", label: "Пересчёт", icon: ScanLine, badge: countDue },
        { href: "/order", label: "Заявка", icon: Send },
      ],
    },
    {
      title: "Управление",
      items: [
        { href: "/history", label: "Журнал", icon: History },
        { href: "/products", label: "Товары", icon: Tags, admin: true },
        { href: "/users", label: "Сотрудники", icon: Users, admin: true },
      ],
    },
  ];
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

type NavProps = {
  user: { name: string; username: string; role: string };
  alerts: number;
  /** Сколько поставщиков сегодня ещё не пересчитаны. */
  countDue: number;
};

function NavList({ user, alerts, countDue, onNavigate }: NavProps & { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-5">
      {sections(alerts, countDue).map((s) => {
        const items = s.items.filter((i) => !i.admin || user.role === "admin");
        if (!items.length) return null;
        return (
          <div key={s.title}>
            <p className="mb-1.5 px-3 text-[12px] font-medium text-faint">{s.title}</p>
            <ul className="flex flex-col gap-0.5">
              {items.map((i) => {
                const active = isActive(pathname, i.href);
                const Icon = i.icon;
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      className={`flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition ${
                        active ? "bg-panel-3 text-ink" : "text-muted hover:bg-panel-2 hover:text-ink"
                      }`}
                    >
                      <Icon size={17} strokeWidth={1.8} />
                      <span className="flex-1">{i.label}</span>
                      {i.badge ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-accent px-1.5 text-[11px] font-semibold text-white tabular-nums">
                          {i.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function UserCard({ user }: { user: NavProps["user"] }) {
  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel-2 p-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-[13px] font-semibold text-[#93b8ff]">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium">{user.name}</p>
        <p className="truncate text-[12px] text-faint">
          {user.role === "admin" ? "Администратор" : "Сотрудник"} · {user.username}
        </p>
      </div>
      <form action={logout}>
        <button
          type="submit"
          title="Выйти"
          aria-label="Выйти"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-muted transition hover:bg-panel-3 hover:text-ink"
        >
          <LogOut size={17} />
        </button>
      </form>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3 px-1">
      <LogoMark size={38} />
      <span className="text-[19px] font-semibold tracking-tight">SmartRemains</span>
    </Link>
  );
}

export function Sidebar(props: NavProps) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col p-3 lg:flex">
      <div className="card flex h-full flex-col gap-7 p-4">
        <Brand />
        <div className="flex-1 overflow-y-auto">
          <NavList {...props} />
        </div>
        <UserCard user={props.user} />
      </div>
    </aside>
  );
}

const MOBILE: Item[] = [
  { href: "/", label: "Главная", icon: LayoutGrid },
  { href: "/stock", label: "Остатки", icon: Boxes },
  { href: "/deliveries/new", label: "Поставка", icon: PackagePlus },
  { href: "/count", label: "Пересчёт", icon: ScanLine },
];

export function MobileNav(props: NavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <LogoMark size={30} />
          <span className="text-[17px] font-semibold tracking-tight">SmartRemains</span>
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Меню"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-panel-2 text-muted"
        >
          <Menu size={19} />
        </button>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-5">
          {MOBILE.map((i) => {
            const active = isActive(pathname, i.href);
            const Icon = i.icon;
            const dot =
              (i.href === "/stock" && props.alerts > 0) || (i.href === "/count" && props.countDue > 0);
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${
                    active ? "text-ink" : "text-faint"
                  }`}
                >
                  <span
                    className={`relative flex h-8 w-12 items-center justify-center rounded-full transition ${
                      active ? "bg-accent-soft text-[#8cb4ff]" : ""
                    }`}
                  >
                    <Icon size={20} strokeWidth={1.9} />
                    {dot ? (
                      <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-warn ring-2 ring-panel" />
                    ) : null}
                  </span>
                  {i.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              onClick={() => setOpen(true)}
              className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] text-faint"
            >
              <span className="flex h-8 w-12 items-center justify-center">
                <ClipboardList size={20} strokeWidth={1.9} />
              </span>
              Ещё
            </button>
          </li>
        </ul>
      </nav>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Закрыть меню"
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[86%] max-w-[320px] flex-col gap-6 border-l border-line bg-panel p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <Brand />
              <button
                onClick={() => setOpen(false)}
                aria-label="Закрыть"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-panel-2"
              >
                <X size={19} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavList {...props} onNavigate={() => setOpen(false)} />
            </div>
            <UserCard user={props.user} />
          </div>
        </div>
      ) : null}
    </>
  );
}
