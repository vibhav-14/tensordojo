import { it } from "vitest";
import { createRng } from "../engine/prng";
import { ARM_DT, ARM_INPUTS, createArm } from "./model";
it("sweep", () => {
  for (const g of [[40,8,8],[60,40,10],[80,60,12],[100,80,15],[60,60,8],[120,150,20]]) {
    const m = createArm(); const rng = createRng(1);
    const inputs = { ...ARM_INPUTS, target: [-0.6, 1.2] as [number,number], gains: { kp: g[0], ki: g[1], kd: g[2] } };
    let peakTorque = 0; const errs: string[] = [];
    for (let i = 0; i < 6 / ARM_DT; i++) { m.step(ARM_DT, inputs, rng); peakTorque = Math.max(peakTorque, Math.abs(m.state.torque[0]));
      if ((i+1) % 500 === 0) errs.push(m.channels().tipError.toExponential(1)); }
    console.log(g.join(","), errs.join(" "), peakTorque.toFixed(1));
  }
});
