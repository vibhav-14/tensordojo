"use client";

import type { Vec3 } from "../engine/faults";
import type { Channels } from "../engine/model";
import type { SceneProps } from "../runner/sim-ui";
import { CoordinateFrame, MovingGroup, Trajectory, VectorArrow } from "../stage/overlays";
import { useStagePalette } from "../stage/palette-context";
import { Stage, type BodyPose } from "../stage/stage";
import { QUAD, ROTORS, type QuadChannel, type QuadInputs } from "./model";
import { fromEuler, rotate, type Quaternion } from "./rotation";

/** A real 40 cm drone would be a speck next to the path it flies. */
const DRAWN_SCALE = 3;
const ARM = QUAD.arm * DRAWN_SCALE;
const ROTOR_RADIUS = 0.27;
const HOME = { eye: [4.4, -5, 4.2], target: [0, 0.6, 1.9] } as const;

type Drone = Channels<QuadChannel>;
const positionOf = (c: Drone): Vec3 => [c.x, c.y, c.z];
const attitudeOf = (c: Drone): Quaternion => [c.qw, c.qx, c.qy, c.qz];

/** From the nose, looking forward. */
function dronePose(c: Drone): BodyPose {
  const from = (offset: Vec3): Vec3 => {
    const [x, y, z] = rotate(attitudeOf(c), offset);
    return [c.x + x, c.y + y, c.z + z];
  };
  return {
    position: positionOf(c),
    eye: from([0.3, 0, 0.1]),
    lookAt: from([3, 0, -0.4]),
    up: rotate(attitudeOf(c), [0, 0, 1]),
  };
}

function Airframe({ lostMotor }: { lostMotor: number | null }) {
  const { neutral, gridStrong, accent, danger } = useStagePalette();
  return (
    <>
      <mesh castShadow>
        <boxGeometry args={[0.36, 0.22, 0.12]} />
        <meshStandardMaterial color={neutral} />
      </mesh>
      {[1, -1].map((side) => (
        <mesh key={side} castShadow rotation-z={(side * Math.PI) / 4}>
          <boxGeometry args={[2 * Math.SQRT2 * ARM, 0.05, 0.04]} />
          <meshStandardMaterial color={gridStrong} />
        </mesh>
      ))}
      {ROTORS.map(({ name, x, y }, i) => (
        <mesh key={name} castShadow position={[x * ARM, y * ARM, 0.06]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[ROTOR_RADIUS, ROTOR_RADIUS, 0.015, 32]} />
          <meshStandardMaterial
            color={i === lostMotor ? danger : accent}
            transparent
            opacity={0.55}
          />
        </mesh>
      ))}
    </>
  );
}

function SetpointRing() {
  const { amber } = useStagePalette();
  return (
    <mesh>
      <torusGeometry args={[ARM * Math.SQRT2 + ROTOR_RADIUS + 0.08, 0.015, 8, 64]} />
      <meshBasicMaterial color={amber} />
    </mesh>
  );
}

/** Metres drawn per newton of thrust and of wind. */
const FORCE_SCALE = 0.2;
const THRUSTS = ["thrust1", "thrust2", "thrust3", "thrust4"] as const;

export default function QuadrotorScene({
  client,
  inputs,
  view,
  cameraRef,
  onContextLost,
}: SceneProps<QuadInputs, QuadChannel>) {
  // Seen from the nose, the drone's own parts would only block the view.
  const onboard = view === "onboard";
  return (
    <Stage
      client={client}
      home={HOME}
      bodyPose={dronePose}
      view={view}
      cameraRef={cameraRef}
      onContextLost={onContextLost}
    >
      <CoordinateFrame size={0.8} />
      <MovingGroup
        client={client}
        place={(group, c) => {
          group.position.set(c.x, c.y, c.z);
          group.quaternion.set(c.qx, c.qy, c.qz, c.qw);
        }}
      >
        {onboard ? null : (
          <>
            <Airframe lostMotor={inputs.lostMotor} />
            <CoordinateFrame size={0.45} />
          </>
        )}
        {ROTORS.map(({ name, x, y }, i) => (
          <VectorArrow
            key={name}
            client={client}
            tone="accent"
            scale={FORCE_SCALE}
            read={(c) => ({
              from: [x * ARM, y * ARM, 0.08],
              vector: [0, 0, c[THRUSTS[i]!]],
            })}
          />
        ))}
      </MovingGroup>
      <MovingGroup
        client={client}
        place={(group, c) => {
          const [w, x, y, z] = fromEuler(c.rollTarget, c.pitchTarget, 0);
          group.position.set(c.x, c.y, c.z);
          group.quaternion.set(x, y, z, w);
        }}
      >
        {onboard ? null : <SetpointRing />}
      </MovingGroup>
      <Trajectory client={client} point={positionOf} tone="green" radius={0.025} />
      <VectorArrow
        client={client}
        tone="danger"
        scale={FORCE_SCALE * 2}
        read={(c, force) => ({ from: [c.x, c.y, c.z + 0.3], vector: force })}
      />
    </Stage>
  );
}
