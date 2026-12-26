"use client";

import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4, Quaternion, Vector3, type Group, type InstancedMesh, type Mesh } from "three";
import type { SimClient } from "../engine/client";
import type { Vec3 } from "../engine/faults";
import { symmetricEigen } from "../engine/linalg";
import type { BaseInputs, Channels } from "../engine/model";
import { useStagePalette } from "./palette-context";
import type { Tone } from "./palette";

// Overlays read the client's latest sample on each drawn frame and move three.js objects
// directly, so playing a sim never re-renders React.

type Client<K extends string> = Pick<SimClient<BaseInputs, K>, "latest" | "history" | "definition">;

/** Runs `apply` with the latest sample before each drawn frame. */
export function useLatest<K extends string>(
  client: Client<K>,
  apply: (channels: Channels<K>, force: Vec3) => void,
) {
  useFrame(() => {
    const { latest } = client;
    if (latest) apply(latest.channels, latest.force);
  });
}

const Y_AXIS = new Vector3(0, 1, 0);
const X_AXIS = new Vector3(1, 0, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/** Shorter vectors are not drawn: their direction would be noise. */
const MIN_VECTOR = 0.01;

/** An arrow of a changing vector, such as a force. `scale` is metres drawn per unit. */
export function VectorArrow<K extends string>({
  client,
  read,
  tone,
  scale = 1,
}: {
  client: Client<K>;
  read: (channels: Channels<K>, force: Vec3) => { from: Vec3; vector: Vec3 };
  tone: Tone;
  scale?: number;
}) {
  const color = useStagePalette()[tone];
  const group = useRef<Group>(null);
  const shaft = useRef<Mesh>(null);
  const head = useRef<Mesh>(null);
  useLatest(client, (channels, force) => {
    const { from, vector } = read(channels, force);
    const direction = new Vector3(...vector).multiplyScalar(scale);
    const length = direction.length();
    group.current!.visible = length > MIN_VECTOR;
    if (length <= MIN_VECTOR) return;
    group.current!.position.set(...from);
    group.current!.quaternion.setFromUnitVectors(Y_AXIS, direction.divideScalar(length));
    const headLength = Math.min(0.16, length / 2);
    shaft.current!.scale.y = length - headLength;
    shaft.current!.position.y = (length - headLength) / 2;
    head.current!.scale.setScalar(headLength / 0.16);
    head.current!.position.y = length - headLength / 2;
  });
  return (
    <group ref={group} visible={false}>
      <mesh ref={shaft}>
        <cylinderGeometry args={[0.02, 0.02, 1, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh ref={head}>
        <coneGeometry args={[0.06, 0.16, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

const AXES = [
  { axis: X_AXIS, color: "#e5484d" },
  { axis: Y_AXIS, color: "#30a46c" },
  { axis: Z_AXIS, color: "#3e63dd" },
];

/** A coordinate frame: x red, y green, z blue, as every robotics tool draws them. */
export function CoordinateFrame({ size = 0.4 }: { size?: number }) {
  return AXES.map(({ axis, color }) => (
    <mesh
      key={color}
      position={axis.clone().multiplyScalar(size / 2)}
      quaternion={new Quaternion().setFromUnitVectors(Y_AXIS, axis)}
    >
      <cylinderGeometry args={[size / 40, size / 40, size, 8]} />
      <meshStandardMaterial color={color} />
    </mesh>
  ));
}

/** A dot every this many samples, so the spacing of the dots shows the speed. */
const TRAIL_STRIDE = 5;
const TRAIL_DOTS = 100;

/** Where a point has been over the last few seconds, as evenly timed dots. */
export function Trajectory<K extends string>({
  client,
  point,
  tone,
  radius = 0.018,
}: {
  client: Client<K>;
  point: (channels: Channels<K>) => Vec3;
  tone: Tone;
  radius?: number;
}) {
  const color = useStagePalette()[tone];
  const mesh = useRef<InstancedMesh>(null);
  useFrame(() => {
    const { history, definition } = client;
    const matrix = new Matrix4();
    let count = 0;
    // Newest first, on a grid fixed in time so the dots do not crawl along the path. An input
    // change while paused adds a sample off the grid.
    const stride = definition.sampleEvery * TRAIL_STRIDE;
    for (let i = history.length - 1; i >= 0 && count < TRAIL_DOTS; i--) {
      const { step, channels } = history[i]!;
      if (step % stride !== 0) continue;
      matrix.setPosition(...point(channels));
      mesh.current!.setMatrixAt(count++, matrix);
    }
    mesh.current!.count = count;
    mesh.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, TRAIL_DOTS]} frustumCulled={false}>
      <sphereGeometry args={[radius, 8, 6]} />
      <meshBasicMaterial color={color} />
    </instancedMesh>
  );
}

/** How many standard deviations the ellipsoid shows, matching the plots' 2 sigma bands. */
const SIGMAS = 2;

/** The 2 sigma ellipsoid of a 3 x 3 covariance: axes along its eigenvectors. */
export function CovarianceEllipsoid<K extends string>({
  client,
  read,
  tone,
}: {
  client: Client<K>;
  read: (channels: Channels<K>) => { center: Vec3; covariance: readonly (readonly number[])[] };
  tone: Tone;
}) {
  const color = useStagePalette()[tone];
  const mesh = useRef<Mesh>(null);
  useLatest(client, (channels) => {
    const { center, covariance } = read(channels);
    const { values, vectors } = symmetricEigen(covariance);
    const [a, b, c] = values.map((value) => SIGMAS * Math.sqrt(Math.max(0, value)));
    const [x, y, z] = vectors as [number[], number[], number[]];
    const matrix = new Matrix4().set(
      ...([x[0]! * a!, x[1]! * b!, x[2]! * c!, center[0]] as [number, number, number, number]),
      ...([y[0]! * a!, y[1]! * b!, y[2]! * c!, center[1]] as [number, number, number, number]),
      ...([z[0]! * a!, z[1]! * b!, z[2]! * c!, center[2]] as [number, number, number, number]),
      0,
      0,
      0,
      1,
    );
    mesh.current!.matrix.copy(matrix);
    mesh.current!.matrixWorldNeedsUpdate = true;
  });
  return (
    <mesh ref={mesh} matrixAutoUpdate={false}>
      <sphereGeometry args={[1, 32, 20]} />
      <meshStandardMaterial color={color} transparent opacity={0.35} depthWrite={false} />
    </mesh>
  );
}

/** A group whose position and orientation follow the sim. */
export function MovingGroup<K extends string>({
  client,
  place,
  children,
}: {
  client: Client<K>;
  place: (group: Group, channels: Channels<K>) => void;
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  useLatest(client, (channels) => place(group.current!, channels));
  return <group ref={group}>{children}</group>;
}
