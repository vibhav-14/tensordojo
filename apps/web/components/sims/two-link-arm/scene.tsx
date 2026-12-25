"use client";

import { useState } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { Plane, Vector3, type Group } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { SceneProps } from "../runner/sim-ui";
import { CoordinateFrame, MovingGroup, Trajectory, VectorArrow } from "../stage/overlays";
import { useStagePalette } from "../stage/palette-context";
import { Stage, type BodyPose } from "../stage/stage";
import { ARM_PARAMS, TARGET_LIMIT, type ArmChannel, type ArmInputs } from "./model";
import type { Channels } from "../engine/model";

const { l1, l2 } = ARM_PARAMS;
/** The links move in two layers, so the arm can fold over itself. */
const LAYER = { first: 0.14, second: 0.26 } as const;
const TARGET_RADIUS = 0.09;
const HOME = { eye: [1.2, -3.6, 3.2], target: [0, 0.2, 0] } as const;

const elbowAt = (c: Channels<ArmChannel>) => [l1 * Math.cos(c.q1), l1 * Math.sin(c.q1)] as const;

/** Over the forearm, looking past the tip. */
function armPose(c: Channels<ArmChannel>): BodyPose {
  const heading = c.q1 + c.q2;
  const ahead = (distance: number, height: number) =>
    [c.tipX + distance * Math.cos(heading), c.tipY + distance * Math.sin(heading), height] as const;
  return {
    position: [c.tipX, c.tipY, LAYER.second],
    eye: ahead(-0.7, 0.75),
    lookAt: ahead(0.3, 0),
    up: [0, 0, 1],
  };
}

function Link({ length }: { length: number }) {
  const { accent, neutral } = useStagePalette();
  return (
    <>
      <mesh castShadow position={[length / 2, 0, 0]}>
        <boxGeometry args={[length, 0.11, 0.08]} />
        <meshStandardMaterial color={accent} />
      </mesh>
      <mesh castShadow rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.1, 0.1, 0.13, 24]} />
        <meshStandardMaterial color={neutral} />
      </mesh>
    </>
  );
}

function Pedestal() {
  const { neutral } = useStagePalette();
  return (
    <mesh castShadow position={[0, 0, LAYER.first / 2]} rotation-x={Math.PI / 2}>
      <cylinderGeometry args={[0.16, 0.2, LAYER.first, 32]} />
      <meshStandardMaterial color={neutral} />
    </mesh>
  );
}

const TABLE = new Plane(new Vector3(0, 0, 1), 0);
const TARGET_SNAP = 0.01;

function Target({
  target: [x, y],
  onMove,
  onDrop,
}: {
  target: ArmInputs["target"];
  onMove: (target: ArmInputs["target"]) => void;
  onDrop: () => void;
}) {
  const { pink } = useStagePalette();
  const controls = useThree((state) => state.controls) as OrbitControls | null;
  const [dragging, setDragging] = useState(false);

  const drag = (active: boolean) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const canvas = event.target as Element;
    if (active) canvas.setPointerCapture(event.pointerId);
    // Otherwise the same drag would also orbit the camera.
    if (controls) controls.enabled = !active;
    setDragging(active);
    if (!active) onDrop();
  };
  const move = (event: ThreeEvent<PointerEvent>) => {
    const point = dragging && event.ray.intersectPlane(TABLE, new Vector3());
    if (!point) return;
    const place = (value: number) =>
      Math.round(Math.min(TARGET_LIMIT, Math.max(-TARGET_LIMIT, value)) / TARGET_SNAP) *
      TARGET_SNAP;
    onMove([place(point.x), place(point.y)]);
  };
  return (
    <mesh
      castShadow
      position={[x, y, TARGET_RADIUS]}
      onPointerDown={drag(true)}
      onPointerMove={move}
      onPointerUp={dragging ? drag(false) : undefined}
      onPointerCancel={dragging ? drag(false) : undefined}
    >
      <sphereGeometry args={[TARGET_RADIUS, 24, 16]} />
      <meshStandardMaterial color={pink} />
    </mesh>
  );
}

/** Everywhere the tip can be: between the folded and the stretched arm. */
function Reach() {
  const { accent } = useStagePalette();
  return (
    <mesh position={[0, 0, 0.002]}>
      <ringGeometry args={[Math.abs(l1 - l2), l1 + l2, 64]} />
      <meshBasicMaterial color={accent} transparent opacity={0.12} />
    </mesh>
  );
}

export default function ArmScene({
  client,
  inputs,
  onAction,
  ...stage
}: SceneProps<ArmInputs, ArmChannel>) {
  const place = (group: Group, x: number, y: number, z: number, heading: number) => {
    group.position.set(x, y, z);
    group.rotation.z = heading;
  };
  return (
    <Stage client={client} home={HOME} bodyPose={armPose} {...stage}>
      <Reach />
      <Target
        target={inputs.target}
        onMove={(target) => client.setInputs({ target })}
        onDrop={onAction}
      />
      <CoordinateFrame />
      <Pedestal />
      <MovingGroup client={client} place={(g, c) => place(g, 0, 0, LAYER.first, c.q1)}>
        <Link length={l1} />
      </MovingGroup>
      <MovingGroup
        client={client}
        place={(g, c) => place(g, ...elbowAt(c), LAYER.second, c.q1 + c.q2)}
      >
        <Link length={l2} />
        <group position={[l2, 0, 0]}>
          <CoordinateFrame size={0.3} />
        </group>
      </MovingGroup>
      <Trajectory client={client} point={(c) => [c.tipX, c.tipY, 0.02]} tone="green" />
      <VectorArrow
        client={client}
        tone="danger"
        scale={0.08}
        read={(c, force) => ({ from: [c.tipX, c.tipY, LAYER.second], vector: force })}
      />
    </Stage>
  );
}
