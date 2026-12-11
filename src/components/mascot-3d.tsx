"use client";

import { useEffect, useRef, useState } from "react";

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/**
 * 3D только там, где оно не помешает работе: без «меньше движения», экономии трафика и не на слабых
 * Android (deviceMemory есть только в Chrome). Скорость на остальных проверяет сама сцена.
 */
function canUse3D() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Nav;
  if (nav.connection?.saveData) return false;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false;
  return typeof ResizeObserver !== "undefined" && typeof IntersectionObserver !== "undefined";
}

/** Запуск после загрузки страницы, когда браузер свободен: цифры на дашборде важнее коробки. */
function whenIdle(fn: () => void) {
  let idle = 0;
  let timer = 0;
  const schedule = () => {
    if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(fn, { timeout: 2500 });
    else timer = window.setTimeout(fn, 400);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idle) window.cancelIdleCallback(idle);
    if (timer) window.clearTimeout(timer);
  };
}

/**
 * Маскот-коробка. Сразу показывается картинка (она же остаётся, если 3D не подходит),
 * а 3D-модель подгружается следом и плавно её подменяет.
 */
export function Mascot3D({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canUse3D()) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const stopIdle = whenIdle(() => {
      import("./mascot-scene")
        .then(({ mountMascot }) =>
          mountMascot(el, {
            onReady: () => !cancelled && setLive(true),
            onFail: () => !cancelled && setLive(false),
          }),
        )
        .then((d) => {
          if (cancelled) d();
          else dispose = d;
        })
        .catch(() => {}); // не загрузилось — остаётся картинка
    });
    return () => {
      cancelled = true;
      stopIdle();
      dispose?.();
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className={`relative shrink-0 select-none ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/ui/models/parcel-preview.webp"
        alt=""
        draggable={false}
        className={`motion-float absolute inset-[6%] h-[88%] w-[88%] object-contain transition-opacity duration-500 ${
          live ? "opacity-0" : "opacity-100"
        }`}
      />
    </div>
  );
}
