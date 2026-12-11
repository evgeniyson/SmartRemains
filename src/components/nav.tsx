"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { Icon, type IconName } from "./icons";
import { LogoMark } from "./ui";
import { logout } from "@/app/actions/auth";

type Item = { href: string; label: string; icon: IconName; badge?: number; admin?: boolean };

function sections(alerts: number, countDue: number): { title: string; items: Item[] }[] {
  return [
    {
      title: "Обзор",
      items: [
        { href: "/", label: "Дашборд", icon: "home" },
        { href: "/stock", label: "Остатки", icon: "box", badge: alerts },
        { href: "/consumption", label: "Расход", icon: "chart" },
      ],
    },
    {
      title: "Операции",
      items: [
        { href: "/deliveries", label: "Поставки", icon: "truck" },
        { href: "/count", label: "Пересчёт", icon: "scan", badge: countDue },
        { href: "/order", label: "Заявка", icon: "list" },
      ],
    },
    {
      title: "Управление",
      items: [
        { href: "/history", label: "Журнал", icon: "history" },
        { href: "/products", label: "Товары", icon: "grid", admin: true },
        { href: "/users", label: "Сотрудники", icon: "user", admin: true },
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
    <nav className="flex flex-col gap-6">
      {sections(alerts, countDue).map((s) => {
        const items = s.items.filter((i) => !i.admin || user.role === "admin");
        if (!items.length) return null;
        return (
          <div key={s.title}>
            <p className="eyebrow mb-2 px-3">{s.title}</p>
            <ul className="flex flex-col gap-1.5">
              {items.map((i) => {
                const active = isActive(pathname, i.href);
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-11 items-center gap-2.5 rounded-[11px] border px-3 text-[14px] transition ${
                        active
                          ? "border-accent-line bg-accent-soft text-accent-light"
                          : "border-transparent text-muted hover:bg-panel-2 hover:text-ink"
                      }`}
                    >
                      <Icon name={i.icon} size={20} />
                      <span className="flex-1">{i.label}</span>
                      {i.badge ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-extrabold text-accent-ink tabular-nums">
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
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel p-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-accent-soft text-[13px] font-extrabold text-accent-light">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-bold">{user.name}</p>
        <p className="truncate text-[12px] text-faint">
          {user.role === "admin" ? "Администратор" : "Сотрудник"} · {user.username}
        </p>
      </div>
      <form action={logout}>
        <button
          type="submit"
          title="Выйти"
          aria-label="Выйти"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] text-muted transition hover:bg-panel-2 hover:text-ink"
        >
          <LogOut size={18} strokeWidth={1.75} />
        </button>
      </form>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-1">
      <LogoMark size={34} />
      <span className="text-[19px] font-extrabold tracking-[-0.03em]">SmartRemains</span>
    </Link>
  );
}

export function Sidebar(props: NavProps) {
  return (
    <div className="hidden w-[248px] shrink-0 border-r border-line bg-sidebar lg:block">
      <aside className="sticky top-0 flex h-dvh flex-col gap-7 px-4 py-6">
        <Brand />
        <div className="-mx-1 flex-1 overflow-y-auto px-1">
          <NavList {...props} />
        </div>
        <UserCard user={props.user} />
      </aside>
    </div>
  );
}

const MOBILE: Item[] = [
  { href: "/", label: "Главная", icon: "home" },
  { href: "/stock", label: "Остатки", icon: "box" },
  { href: "/deliveries/new", label: "Поставка", icon: "truck" },
  { href: "/count", label: "Пересчёт", icon: "scan" },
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
          <span className="text-[17px] font-extrabold tracking-[-0.03em]">SmartRemains</span>
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Меню"
          className="flex h-10 w-10 items-center justify-center rounded-[11px] border border-line bg-panel-2 text-muted"
        >
          <Icon name="menu" size={20} />
        </button>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-5">
          {MOBILE.map((i) => {
            const active = isActive(pathname, i.href);
            const dot =
              (i.href === "/stock" && props.alerts > 0) || (i.href === "/count" && props.countDue > 0);
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                    active ? "text-accent-light" : "text-faint"
                  }`}
                >
                  <span
                    className={`relative flex h-8 w-12 items-center justify-center rounded-full border transition ${
                      active ? "border-accent-line bg-accent-soft" : "border-transparent"
                    }`}
                  >
                    <Icon name={i.icon} size={20} />
                    {dot ? (
                      <span className="absolute top-1 right-2 h-2 w-2 rounded-full bg-warn ring-2 ring-sidebar" />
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
              className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-faint"
            >
              <span className="flex h-8 w-12 items-center justify-center">
                <Icon name="more" size={20} />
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
            className="absolute inset-0 bg-[#030609]/75"
            onClick={() => setOpen(false)}
          />
          <div className="motion-enter absolute inset-y-0 right-0 flex w-[86%] max-w-[320px] flex-col gap-6 border-l border-line bg-sidebar p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <Brand />
              <button
                onClick={() => setOpen(false)}
                aria-label="Закрыть"
                className="flex h-10 w-10 items-center justify-center rounded-[11px] text-muted hover:bg-panel-2"
              >
                <Icon name="close" size={20} />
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
