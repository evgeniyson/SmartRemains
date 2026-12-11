// 3D-сцена маскота. Модуль грузится динамически (import()), поэтому three.js
// попадает в отдельный чанк и скачивается только на главной, когда браузер свободен.
import {
  AnimationMixer,
  Box3,
  Clock,
  DirectionalLight,
  Group,
  Mesh,
  ACESFilmicToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const MODEL_URL = "/ui/models/parcel-pulse.glb";
const FOV = 28;
// Ракурс 3/4 спереди-справа, как на превью из кита.
const VIEW_DIR = new Vector3(0.6, 0.62, 1).normalize();

type Options = {
  /** Первый кадр отрисован: можно прятать картинку-заглушку. */
  onReady: () => void;
  /** 3D не тянет или WebGL-контекст потерян: вернуть картинку. */
  onFail: () => void;
};

export async function mountMascot(container: HTMLElement, { onReady, onFail }: Options): Promise<() => void> {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return () => {}; // WebGL недоступен: остаётся картинка
  }

  let disposed = false;
  const cleanups: (() => void)[] = [];
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    for (const fn of cleanups.reverse()) fn();
    renderer.dispose();
    renderer.domElement.remove();
  };

  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "absolute inset-0 block h-full w-full opacity-0 transition-opacity duration-500";
    // Вертикальный свайп по коробке листает страницу, горизонтальный — крутит её.
    canvas.style.touchAction = "pan-y";
    canvas.style.cursor = "grab";

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.55;
    room.dispose();
    pmrem.dispose();
    cleanups.push(() => env.dispose());

    // Ключевой свет сверху-справа: верх и бок светлее лица, коробка читается объёмной.
    const key = new DirectionalLight(0xfff4e6, 2.1);
    key.position.set(2.2, 4.5, 1.6);
    // Голубая контровая подсветка — связывает коробку с фоном блока.
    const rim = new DirectionalLight(0x00b4f0, 3);
    rim.position.set(-3.5, 1.2, -2);
    scene.add(key, rim);

    const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
    if (disposed) return dispose;

    const model = gltf.scene;
    cleanups.push(() =>
      model.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          const mats: Material[] = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      }),
    );

    // Центрируем по рамке: анимация двигает дочерний узел, смещение — на корне сцены.
    const box = new Box3().setFromObject(model);
    const center = box.getCenter(new Vector3());
    const radius = box.getSize(new Vector3()).length() / 2;
    model.position.sub(center);
    const pivot = new Group();
    pivot.add(model);
    scene.add(pivot);

    const camera = new PerspectiveCamera(FOV, 1, 0.05, 50);
    // Запас по высоте на покачивание из анимации Idle_Float.
    const dist = (radius * 1.12) / Math.sin((FOV * Math.PI) / 360);
    camera.position.copy(VIEW_DIR).multiplyScalar(dist);
    camera.lookAt(0, 0, 0);

    const mixer = new AnimationMixer(model);
    const clip = gltf.animations.find((a) => a.name === "Idle_Float") ?? gltf.animations[0];
    if (clip) mixer.clipAction(clip).play();
    cleanups.push(() => mixer.stopAllAction());

    // --- Размер ---
    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    cleanups.push(() => ro.disconnect());

    // --- Взаимодействие ---
    // Мышь над блоком: коробка поворачивается к курсору.
    // Перетаскивание (палец или мышь): крутится вокруг оси и пружинит обратно.
    // Тап без перетаскивания: делает оборот.
    let yaw = 0;
    let pitch = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let drag: { id: number; x: number; yaw: number; moved: boolean } | null = null;

    const area = container.closest("section") ?? container;
    const onHover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || drag) return;
      const r = container.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(r.width * 2, 240);
      const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(r.height * 2, 240);
      targetYaw = clamp(dx, -1, 1) * 0.55;
      targetPitch = clamp(dy, -1, 1) * 0.28;
    };
    const onLeave = () => {
      if (drag) return;
      targetYaw = 0;
      targetPitch = 0;
    };
    const onDown = (e: PointerEvent) => {
      drag = { id: e.pointerId, x: e.clientX, yaw: targetYaw, moved: false };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      targetYaw = drag.yaw + dx * 0.014;
      targetPitch = 0;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const tapped = !drag.moved && e.type === "pointerup";
      drag = null;
      canvas.style.cursor = "grab";
      // Возвращаемся к ближайшему «лицом вперёд», чтобы не раскручиваться назад на несколько оборотов.
      const turns = Math.round(yaw / (Math.PI * 2));
      yaw -= turns * Math.PI * 2;
      targetYaw = 0;
      if (tapped) yaw -= Math.PI * 2;
    };
    area.addEventListener("pointermove", onHover as EventListener);
    area.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    cleanups.push(() => {
      area.removeEventListener("pointermove", onHover as EventListener);
      area.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    });

    // --- Отрисовка: только когда блок на экране и вкладка открыта ---
    const clock = new Clock();
    const fail = () => {
      canvas.style.opacity = "0";
      onFail();
      dispose();
    };
    // Слабое устройство определяем по факту, а не по числу ядер (Safari на iPhone его занижает):
    // если после разогрева кадры идут медленнее ~24 в секунду — возвращаем картинку.
    const WARMUP = 20;
    const SAMPLE = 60;
    let frames = 0;
    let sampled = 0;
    const frame = () => {
      const raw = clock.getDelta();
      if (frames < WARMUP + SAMPLE) {
        frames++;
        if (frames > WARMUP) sampled += raw;
        if (frames === WARMUP + SAMPLE && sampled / SAMPLE > 1 / 24) return fail();
      }
      const dt = Math.min(raw, 0.1);
      mixer.update(dt);
      const k = 1 - Math.exp(-dt * (drag ? 18 : 5));
      yaw += (targetYaw - yaw) * k;
      pitch += (targetPitch - pitch) * k;
      pivot.rotation.set(pitch, yaw, 0);
      renderer.render(scene, camera);
    };

    let onScreen = true;
    const sync = () => {
      const run = onScreen && !document.hidden && !disposed;
      if (run) clock.getDelta(); // сброс, чтобы после паузы не было рывка
      renderer.setAnimationLoop(run ? frame : null);
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    io.observe(container);
    document.addEventListener("visibilitychange", sync);
    cleanups.push(() => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      fail();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    cleanups.push(() => canvas.removeEventListener("webglcontextlost", onContextLost));

    container.appendChild(canvas);
    frame();
    requestAnimationFrame(() => {
      if (disposed) return;
      canvas.style.opacity = "1";
      onReady();
    });
    sync();
  } catch {
    dispose(); // что-то пошло не так — тихо остаёмся на картинке
  }
  return dispose;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
