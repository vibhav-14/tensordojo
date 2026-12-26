"use client";

import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera, Spherical, Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { SimClient } from "../engine/client";
import type { Vec3 } from "../engine/faults";
import type { BaseInputs, Channels } from "../engine/model";
import { PaletteContext } from "./palette-context";
import { usePalette, type Palette } from "./palette";
import { createQualityGovernor, QUALITY_LEVELS } from "./quality";

// The scene uses the sims' own axes: x and y on the ground, z up, metres.
const UP = new Vector3(0, 0, 1);

export type CameraView = "orbit" | "follow" | "onboard";

/** Where the moving body is, for the follow view, and what its onboard camera sees. */
export interface BodyPose {
  position: Vec3;
  eye: Vec3;
  lookAt: Vec3;
  up: Vec3;
}

/** The camera moves the page's buttons make; the keyboard's way to orbit and zoom. */
export interface CameraApi {
  orbit(azimuth: number, elevation: number): void;
  zoom(factor: number): void;
  home(): void;
}

export interface StageProps<I extends BaseInputs, K extends string> {
  client: SimClient<I, K>;
  view: CameraView;
  /** Camera position and target of the orbit view. */
  home: { eye: Vec3; target: Vec3 };
  bodyPose: (channels: Channels<K>) => BodyPose;
  cameraRef: Ref<CameraApi>;
  /** The GPU took the drawing context away, which no redraw brings back. */
  onContextLost: () => void;
  children: ReactNode;
}

/** Closest and farthest the orbit camera goes, metres. */
const DISTANCE = { min: 0.8, max: 30 } as const;
/** Elevations stay this far off straight up and down, where orbiting has no defined "left". */
const POLE_MARGIN = 0.05;

/**
 * The shared 3-D scene: camera with orbit, follow and onboard views, lights, ground grid. It
 * draws only when something changed (a new sample, a camera move), so a paused sim costs nothing.
 */
export function Stage<I extends BaseInputs, K extends string>({
  home,
  children,
  onContextLost,
  ...rig
}: StageProps<I, K>) {
  const palette = usePalette();
  const [level, setLevel] = useState(0);
  const quality = QUALITY_LEVELS[level]!;
  const lowerQuality = () => setLevel((n) => Math.min(n + 1, QUALITY_LEVELS.length - 1));
  return (
    <Canvas
      frameloop="demand"
      shadows="percentage"
      dpr={Math.min(window.devicePixelRatio, quality.maxDpr)}
      camera={{ up: UP, position: home.eye as [number, number, number], fov: 45, near: 0.05 }}
      onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onContextLost)}
    >
      <PaletteContext value={palette}>
        <color attach="background" args={[palette.background]} />
        <hemisphereLight args={["white", palette.surface, 1.6]} />
        <directionalLight
          position={[4, -5, 9]}
          intensity={2}
          castShadow={quality.shadows}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
        />
        <Ground palette={palette} />
        <CameraRig home={home} lowerQuality={lowerQuality} {...rig} />
        {children}
      </PaletteContext>
    </Canvas>
  );
}

const GROUND_SIZE = 40;

function Ground({ palette }: { palette: Palette }) {
  return (
    <>
      <mesh receiveShadow position={[0, 0, -0.01]}>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshStandardMaterial color={palette.surface} roughness={1} />
      </mesh>
      {/* gridHelper lies in x-z; turn it onto the ground. Its colours are baked in at creation. */}
      <gridHelper
        key={palette.grid}
        args={[GROUND_SIZE, GROUND_SIZE, palette.gridStrong, palette.grid]}
        rotation-x={Math.PI / 2}
      />
    </>
  );
}

function CameraRig<I extends BaseInputs, K extends string>({
  client,
  view,
  home,
  bodyPose,
  cameraRef,
  lowerQuality,
}: Omit<StageProps<I, K>, "children" | "onContextLost"> & { lowerQuality: () => void }) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const set = useThree((state) => state.set);
  const followed = useRef(new Vector3());
  const lowerRef = useRef(lowerQuality);
  useEffect(() => void (lowerRef.current = lowerQuality));
  const judgeFrame = useMemo(() => createQualityGovernor(() => lowerRef.current()), []);

  const controls = useMemo(() => {
    const orbit = new OrbitControls(camera);
    orbit.minDistance = DISTANCE.min;
    orbit.maxDistance = DISTANCE.max;
    orbit.maxPolarAngle = Math.PI / 2;
    // The wheel scrolls the page until the scene is clicked; see the pointer handlers below.
    orbit.enableZoom = false;
    return orbit;
  }, [camera]);

  useEffect(() => {
    controls.connect(canvas);
    const redraw = () => invalidate();
    const allowZoom = () => (controls.enableZoom = true);
    const denyZoom = () => (controls.enableZoom = false);
    controls.addEventListener("change", redraw);
    canvas.addEventListener("pointerdown", allowZoom);
    canvas.addEventListener("pointerleave", denyZoom);
    // Lets a scene switch orbiting off while it drags something.
    set({ controls });
    return () => {
      controls.removeEventListener("change", redraw);
      canvas.removeEventListener("pointerdown", allowZoom);
      canvas.removeEventListener("pointerleave", denyZoom);
      controls.dispose();
    };
  }, [canvas, controls, invalidate, set]);

  // OrbitControls takes every touch, which on a phone traps the page under the scene. Up and
  // down scroll the page instead, unless the touch has just grabbed something in the scene.
  useEffect(() => {
    canvas.style.touchAction = "pan-y";
    const holdPage = (event: TouchEvent) => {
      if (view !== "onboard" && !controls.enabled) event.preventDefault();
    };
    canvas.addEventListener("touchstart", holdPage, { passive: false });
    return () => canvas.removeEventListener("touchstart", holdPage);
  }, [canvas, controls, view]);

  useEffect(() => client.onFrame(() => invalidate()), [client, invalidate]);

  const pose = () => (client.latest ? bodyPose(client.latest.channels) : null);

  const goHome = () => {
    camera.up.copy(UP);
    camera.position.set(...home.eye);
    controls.target.set(...home.target);
    if (view === "follow") {
      followed.current.set(...(pose()?.position ?? home.target));
      const shift = followed.current.clone().sub(controls.target);
      camera.position.add(shift);
      controls.target.add(shift);
    }
    controls.enabled = view !== "onboard";
    if (view !== "onboard") controls.update();
    invalidate();
  };
  // Every view starts from a fresh, known camera.
  useEffect(goHome, [view, controls]);

  useImperativeHandle(cameraRef, () => {
    const move = (change: (offset: Spherical) => void) => {
      if (view === "onboard") return;
      // three's spherical angles are about y, so turn the offset into a y-up frame and back.
      const { x, y, z } = camera.position.clone().sub(controls.target);
      const offset = new Spherical().setFromCartesianCoords(x, z, -y);
      change(offset);
      offset.phi = Math.min(Math.PI / 2, Math.max(POLE_MARGIN, offset.phi));
      offset.radius = Math.min(DISTANCE.max, Math.max(DISTANCE.min, offset.radius));
      const moved = new Vector3().setFromSpherical(offset);
      camera.position.set(moved.x, -moved.z, moved.y).add(controls.target);
      controls.update();
      invalidate();
    };
    return {
      orbit: (azimuth, elevation) =>
        move((offset) => {
          offset.theta += azimuth;
          offset.phi -= elevation;
        }),
      zoom: (factor) => move((offset) => (offset.radius *= factor)),
      home: goHome,
    };
  });

  useFrame((_, delta) => {
    const { playing, speed } = client.getSnapshot();
    const { dt, sampleEvery } = client.definition;
    if (playing) judgeFrame(delta, (dt * sampleEvery) / speed);
    const body = view === "orbit" ? null : pose();
    if (!body) return;
    if (view === "follow") {
      const position = new Vector3(...body.position);
      const shift = position.clone().sub(followed.current);
      camera.position.add(shift);
      controls.target.add(shift);
      followed.current.copy(position);
      return;
    }
    camera.up.set(...body.up);
    camera.position.set(...body.eye);
    if (camera instanceof PerspectiveCamera) camera.lookAt(...body.lookAt);
  });

  return null;
}
