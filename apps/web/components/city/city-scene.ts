import {
  Color,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CAMERA, cameraZoom, LABEL_HEIGHT, PLATE, type CityLayout } from "./layout";
import type { Tower } from "./towers";

/** Seconds of the wave that runs through the city when the scene takes over from the picture. */
const WAVE = { delay: 0.05, hop: 0.7, height: 0.55 } as const;
/** How far a hovered block and a chosen tower rise. */
const LIFT = { block: 0.22, tower: 0.35 } as const;
/** How far the city turns to follow the pointer, radians each way. */
const FOLLOW = 0.1;
/** Pixels a pointer may move and still be a click. */
const CLICK_SLOP = 6;
const RADIANS_PER_PIXEL = 0.006;
/** Share of a gap closed per 60 Hz frame. */
const EASE = 0.16;
const SETTLED = 0.0005;

export interface CityHover {
  index: number;
  x: number;
  y: number;
}

export interface CitySceneOptions {
  stage: HTMLElement;
  labels: readonly HTMLElement[];
  towers: readonly Tower[];
  layout: CityLayout;
  dim: boolean;
  onHover: (hover: CityHover | null) => void;
  /** A block was clicked; `touch` when by a finger, which cannot hover first. */
  onPick: (hover: CityHover, touch: boolean) => void;
  /** The GPU took the drawing context away, which no redraw brings back. */
  onLost: () => void;
}

export interface CityScene {
  raise(tower: number | null): void;
  /** Reads the theme's colours again. */
  repaint(): void;
  dispose(): void;
}

/**
 * The 3-D city. It draws only while something moves, so a page left open costs nothing. Throws
 * if the browser cannot give it a WebGL context.
 */
export function createCityScene(options: CitySceneOptions): CityScene {
  const { stage, labels, towers, layout, dim, onHover, onPick, onLost } = options;
  const { blocks, view } = layout;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "absolute inset-0 size-full";

  const scene = new Scene();
  const camera = new PerspectiveCamera(CAMERA.fov, 1, 1, 200);
  const sky = new HemisphereLight("#ffffff", "#6a62e0", 1.9);
  const sun = new DirectionalLight("#fff4d6", 2.6);
  sun.position.set(9, 15, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  scene.add(sky, sun);

  const plateGeometry = new RoundedBoxGeometry(PLATE.size, PLATE.height, PLATE.size, 3, 0.12);
  const plateMaterial = new MeshStandardMaterial({ roughness: 0.9 });
  for (const { x, z } of layout.towers) {
    const plate = new Mesh(plateGeometry, plateMaterial);
    plate.position.set(x, -PLATE.height / 2 - 0.03, z);
    plate.receiveShadow = true;
    scene.add(plate);
  }
  const { size } = layout;
  const blockGeometry = new RoundedBoxGeometry(size, size, size, 3, size * 0.1);
  const blockMaterial = new MeshStandardMaterial({ roughness: 0.45 });
  const mesh = new InstancedMesh(blockGeometry, blockMaterial, blocks.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const lifts = blocks.map(() => 0);
  const matrix = new Matrix4();
  const point = new Vector3();
  const raycaster = new Raycaster();
  let raised: number | null = null;
  let hovered = -1;
  let turn = 0;
  let spin = 0;
  let follow = 0;
  let followTarget = 0;
  let drag: { x: number; moved: number } | null = null;
  let start: number | null = null;
  let last = 0;
  let frame = 0;
  let width = 0;
  let height = 0;

  function invalidate() {
    if (frame === 0) frame = requestAnimationFrame(draw);
  }

  function repaint() {
    const style = getComputedStyle(document.documentElement);
    const token = (name: string) => new Color(style.getPropertyValue(name).trim());
    const unlit = token("--city-unlit");
    plateMaterial.color = token("--city-plate");
    blocks.forEach(({ block, tower }, i) => {
      const color = new Color(towers[tower]!.color);
      mesh.setColorAt(i, dim && !block.solved ? unlit.clone().lerp(color, 0.08) : color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }

  /** Moves the blocks towards where they belong; true while any still has some way to go. */
  function moveBlocks(seconds: number, ease: number): boolean {
    let moving = false;
    blocks.forEach(({ center: [x, y, z], tower }, i) => {
      const target = (raised === tower ? LIFT.tower : 0) + (hovered === i ? LIFT.block : 0);
      lifts[i]! += (target - lifts[i]!) * ease;
      if (Math.abs(target - lifts[i]!) > SETTLED) moving = true;
      // The wave starts at the back and rolls towards the viewer.
      const wave = (seconds - (x + z + 8) * WAVE.delay) / WAVE.hop;
      if (wave < 1) moving = true;
      const hop = wave > 0 && wave < 1 ? Math.sin(wave * Math.PI) * WAVE.height : 0;
      mesh.setMatrixAt(i, matrix.makeTranslation(x, y + lifts[i]! + hop, z));
    });
    mesh.instanceMatrix.needsUpdate = true;
    // The raycaster tests this sphere first, and three.js does not grow it when blocks move.
    mesh.boundingSphere = null;
    return moving;
  }

  function placeLabels() {
    const placed: { left: number; top: number; right: number }[] = [];
    labels
      .map((label, i) => {
        const { x, z, top } = layout.towers[i]!;
        point.set(x, top + LABEL_HEIGHT, z);
        const depth = point.distanceTo(camera.position);
        point.project(camera);
        return {
          label,
          depth,
          chosen: raised === i,
          x: ((point.x + 1) / 2) * width,
          y: ((1 - point.y) / 2) * height,
        };
      })
      .sort((a, b) => Number(b.chosen) - Number(a.chosen) || a.depth - b.depth)
      .forEach(({ label, x, y }) => {
        const half = label.offsetWidth / 2;
        const left = Math.max(0, Math.min(width - 2 * half, x - half));
        const hidden = placed.some(
          (other) =>
            left < other.right + 6 &&
            left + 2 * half + 6 > other.left &&
            Math.abs(y - other.top) < 28,
        );
        label.style.left = `${left + half}px`;
        label.style.top = `${y}px`;
        label.style.opacity = hidden ? "0" : "1";
        if (!hidden) placed.push({ left, right: left + 2 * half, top: y });
      });
  }

  function draw(now: number) {
    frame = 0;
    if (width === 0 || height === 0) return;
    start ??= now;
    const ticks = last === 0 ? 1 : Math.min(4, (now - last) / (1000 / 60));
    last = now;
    const ease = 1 - (1 - EASE) ** ticks;

    // While dragging, the pointer turns the city; the spin only has to fade if it stops.
    if (!drag) turn += spin * ticks;
    spin *= 0.93 ** ticks;
    follow += (followTarget - follow) * ease;
    const yaw = CAMERA.yaw + turn + follow;
    const { distance } = view;
    camera.position.set(
      Math.sin(yaw) * Math.cos(CAMERA.pitch) * distance,
      Math.sin(CAMERA.pitch) * distance + view.target,
      Math.cos(yaw) * Math.cos(CAMERA.pitch) * distance,
    );
    camera.lookAt(0, view.target, 0);
    camera.updateMatrixWorld();

    const moving = moveBlocks((now - start) / 1000, ease);
    renderer.render(scene, camera);
    placeLabels();

    const turning = Math.abs(spin) > SETTLED || Math.abs(followTarget - follow) > SETTLED;
    if (moving || turning) invalidate();
    else last = 0;
  }

  function pick(event: PointerEvent): CityHover | null {
    const box = stage.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    raycaster.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const index = raycaster.intersectObject(mesh)[0]?.instanceId;
    return index === undefined ? null : { index, x, y };
  }

  function setHover(hover: CityHover | null) {
    hovered = hover?.index ?? -1;
    canvas.style.cursor = hover ? "pointer" : "grab";
    onHover(hover);
    invalidate();
  }

  const listeners = new AbortController();
  const listen = (type: string, handler: (event: PointerEvent) => void) =>
    canvas.addEventListener(type, handler as EventListener, { signal: listeners.signal });

  listen("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    drag = { x: event.clientX, moved: 0 };
    canvas.setPointerCapture(event.pointerId);
  });
  listen("pointermove", (event) => {
    if (!event.isPrimary) return;
    if (drag) {
      const dx = event.clientX - drag.x;
      drag = { x: event.clientX, moved: drag.moved + Math.abs(dx) };
      spin = -dx * RADIANS_PER_PIXEL;
      turn += spin;
      if (drag.moved > CLICK_SLOP) setHover(null);
      invalidate();
      return;
    }
    if (event.pointerType === "touch") return;
    followTarget = -((event.offsetX / width) * 2 - 1) * FOLLOW;
    setHover(pick(event));
  });
  listen("pointerup", (event) => {
    if (!event.isPrimary) return;
    const clicked = drag !== null && drag.moved <= CLICK_SLOP;
    drag = null;
    if (clicked) spin = 0;
    const hover = clicked ? pick(event) : null;
    if (hover) onPick(hover, event.pointerType === "touch");
    if (event.pointerType === "touch") setHover(hover);
    invalidate();
  });
  listen("pointercancel", () => {
    drag = null;
    spin = 0;
    invalidate();
  });
  listen("pointerleave", (event) => {
    if (drag || event.pointerType === "touch") return;
    followTarget = 0;
    setHover(null);
  });
  listen("webglcontextlost", () => onLost());

  const resize = new ResizeObserver(() => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.zoom = cameraZoom(camera.aspect);
    camera.updateProjectionMatrix();
    // Setting the size wiped the canvas, so waiting for the next frame would show it empty.
    cancelAnimationFrame(frame);
    draw(performance.now());
  });
  resize.observe(stage);
  canvas.style.touchAction = "pan-y";
  canvas.style.cursor = "grab";
  repaint();
  stage.append(canvas);

  return {
    raise(tower) {
      raised = tower;
      invalidate();
    },
    repaint,
    dispose() {
      cancelAnimationFrame(frame);
      listeners.abort();
      resize.disconnect();
      canvas.remove();
      for (const item of [plateGeometry, plateMaterial, blockGeometry, blockMaterial, mesh]) {
        item.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
