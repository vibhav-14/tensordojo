"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { InstancedMesh } from "three";
import { Matrix4 } from "three";
import type { SimClient } from "../engine/client";
import type { Channels } from "../engine/model";
import type { SceneProps } from "../runner/sim-ui";
import { CoordinateFrame, CovarianceEllipsoid, MovingGroup, VectorArrow } from "../stage/overlays";
import { useStagePalette } from "../stage/palette-context";
import { Stage, type BodyPose } from "../stage/stage";
import type { KalmanChannel, KalmanInputs } from "./model";

const HOME = { eye: [0, -6.5, 3.6], target: [0, 0, 0.3] } as const;
const RAIL_LENGTH = 12;
const CART = { length: 0.6, width: 0.4, height: 0.3, centre: 0.4 } as const;
/** Half thickness of the ellipsoid off the position-velocity plane, where it has no meaning. */
const ELLIPSOID_SIGMA_Z = 0.04;

const cartPose = ({ position }: Channels<KalmanChannel>): BodyPose => ({
  position: [position, 0, CART.centre],
  eye: [position - 0.9, 0, 1.2],
  lookAt: [position + 2, 0, 0.3],
  up: [0, 0, 1],
});

function Rail() {
  const { neutral } = useStagePalette();
  return [-0.12, 0.12].map((y) => (
    <mesh key={y} castShadow receiveShadow position={[0, y, 0.18]}>
      <boxGeometry args={[RAIL_LENGTH, 0.05, 0.06]} />
      <meshStandardMaterial color={neutral} />
    </mesh>
  ));
}

function CartBody() {
  const { accent } = useStagePalette();
  return (
    <mesh castShadow>
      <boxGeometry args={[CART.length, CART.width, CART.height]} />
      <meshStandardMaterial color={accent} />
    </mesh>
  );
}

function EstimateOutline() {
  const { amber } = useStagePalette();
  return (
    <mesh>
      <boxGeometry args={[CART.length * 1.05, CART.width * 1.1, CART.height * 1.1]} />
      <meshBasicMaterial color={amber} wireframe />
    </mesh>
  );
}

const SHOWN_READINGS = 5;
const READING_HEIGHT = 0.85;

/** The last few readings, as balls above the rail; the newest is the biggest. */
function Readings({ client }: { client: SimClient<KalmanInputs, KalmanChannel> }) {
  const { pink } = useStagePalette();
  const mesh = useRef<InstancedMesh>(null);
  useFrame(() => {
    const matrix = new Matrix4();
    let count = 0;
    for (let i = client.history.length - 1; i >= 0 && count < SHOWN_READINGS; i--) {
      const reading = client.history[i]!.channels.measurement;
      if (Number.isNaN(reading)) continue;
      const size = 1 - count / SHOWN_READINGS;
      matrix.makeScale(size, size, size).setPosition(reading, 0, READING_HEIGHT);
      mesh.current!.setMatrixAt(count++, matrix);
    }
    mesh.current!.count = count;
    mesh.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, SHOWN_READINGS]} frustumCulled={false}>
      <sphereGeometry args={[0.07, 16, 12]} />
      <meshStandardMaterial color={pink} />
    </instancedMesh>
  );
}

export default function KalmanScene({
  client,
  view,
  cameraRef,
  onContextLost,
}: SceneProps<KalmanInputs, KalmanChannel>) {
  return (
    <Stage
      client={client}
      home={HOME}
      bodyPose={cartPose}
      view={view}
      cameraRef={cameraRef}
      onContextLost={onContextLost}
    >
      <Rail />
      <CoordinateFrame size={0.6} />
      <MovingGroup
        client={client}
        place={(group, c) => group.position.set(c.position, 0, CART.centre)}
      >
        <CartBody />
      </MovingGroup>
      <MovingGroup
        client={client}
        place={(group, c) => group.position.set(c.estimate, 0, CART.centre)}
      >
        <EstimateOutline />
      </MovingGroup>
      <CovarianceEllipsoid
        client={client}
        tone="amber"
        read={(c) => ({
          center: [c.estimate, 0, CART.centre],
          covariance: [
            [c.ppp, c.ppv, 0],
            [c.ppv, c.pvv, 0],
            [0, 0, ELLIPSOID_SIGMA_Z ** 2],
          ],
        })}
      />
      <Readings client={client} />
      <VectorArrow
        client={client}
        tone="danger"
        scale={0.4}
        read={(c, force) => ({ from: [c.position, 0, 1.1], vector: force })}
      />
    </Stage>
  );
}
