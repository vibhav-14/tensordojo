/** Every simulation, for the index page and the page metadata. Holds no code of the sims. */
export const SIMS = [
  {
    key: "two-link-arm",
    title: "Two-link arm",
    summary:
      "Move a target and watch inverse kinematics pick the joint angles and a PID controller drive the arm there.",
    tryThis: [
      "Move the target, then switch the elbow. The tip goes to the same point through different joint angles.",
      "Drag the target beyond the ring. The arm can only point at it, fully stretched.",
      "Add an encoder bias. Each joint settles exactly that far off, because the controller trusts the reading.",
    ],
  },
  {
    key: "kalman-1d",
    title: "1-D Kalman filter",
    summary:
      "A cart on a rail with a noisy position sensor. Tune Q and R, break the sensor, and see when the filter's confidence is earned.",
    tryThis: [
      "Set the measurement noise √R far below its true 0.5 m. The estimate chases every reading and the truth leaves the band.",
      "Raise the dropout to 100 %. The band widens until readings return.",
      "Add a bias. The filter stays confident and is wrong by the bias: it cannot see it.",
    ],
  },
  {
    key: "quadrotor-attitude",
    title: "Quadrotor attitude control",
    summary:
      "A drone holds its height while a cascaded rate and attitude controller tracks tilt steps. Tune the gains, send a gust, lose a motor.",
    tryThis: [
      "Raise the attitude gain. The steps get faster, then start to overshoot and ring.",
      "Add a gyro bias. The drone holds the wrong angle until you raise the attitude loop's Ki.",
      "Lose a motor. Three rotors cannot balance thrust and torque with this controller.",
    ],
  },
] as const satisfies readonly {
  key: string;
  title: string;
  summary: string;
  /** Short experiments for the sim's page. */
  tryThis: readonly string[];
}[];

export type SimKey = (typeof SIMS)[number]["key"];
