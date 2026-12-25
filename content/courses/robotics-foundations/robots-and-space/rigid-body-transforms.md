---
slug: rigid-body-transforms
title: "Frames and rigid-body transforms"
summary: "Attach frames to the world and to robot parts, write poses as homogeneous transforms, and compose and invert them to move points between frames."
estimated_minutes: 25
prerequisites: [rotations-and-orientation]
notation: [rf-se3, rf-pose, rf-transform-composition, rf-point-in-frame, rf-homogeneous-point, rf-rotation-between-frames, rf-so3, rf-elementary-rotation, homogeneous-matrix, matrix-inverse, transpose, zero-vector]
---

At a tea-packing station, a camera spots a tin on the bench and reports where it is: 45 cm in front of the lens and about 22 cm off to one side. The arm cannot use that. Its motors need the tin's position relative to the arm's base, and the floor map of the workshop needs it relative to a corner of the room. All three descriptions are correct. They differ only in the frame they are measured from, and converting between them is one of the most frequent jobs in robot software.

## Frames and poses

A **coordinate frame** is an origin plus three perpendicular unit axes, right-handed. We fix one to anything whose location matters: the world $W$, the arm's base $B$, the camera $C$, the gripper $G$. Coordinates mean nothing without a frame, so we write it: ${}^B\mathbf{p}$ is a point's coordinates measured in frame $B$.

The **pose** of frame $B$ in frame $A$ is its orientation together with its position:

- ${}^A\mathbf{R}_B$, the rotation whose columns are the axes of $B$ written in $A$;
- ${}^A\mathbf{p}_B$, the position of the origin of $B$ written in $A$.

To convert a point from $B$ to $A$, first re-express its offset from $B$'s origin in $A$'s axes, then add where that origin is:

$${}^A\mathbf{p} = {}^A\mathbf{R}_B\,{}^B\mathbf{p} + {}^A\mathbf{p}_B.$$

This is an affine map. Rotate first, then shift; using the other order gives a different answer.

## Homogeneous transforms

As with any affine map, appending a 1 to each point lets one matrix do both steps. Write $\tilde{\mathbf{p}} = (\mathbf{p}, 1)$ and

$${}^A\mathbf{T}_B = \begin{bmatrix}{}^A\mathbf{R}_B & {}^A\mathbf{p}_B\\ \mathbf{0}^\top & 1\end{bmatrix}, \qquad {}^A\tilde{\mathbf{p}} = {}^A\mathbf{T}_B\,{}^B\tilde{\mathbf{p}}.$$

The set of all $4 \times 4$ matrices of this shape, with a rotation in $SO(3)$ in the corner, is the **special Euclidean group** $SE(3)$. These are exactly the motions of a rigid body: distances and handedness are preserved. A pose has 6 degrees of freedom, three for rotation and three for position.

A *direction*, such as "which way the camera looks", should rotate but not shift. Append a 0 instead of a 1 and the translation column drops out automatically.

Put numbers on the station. The arm's base stands at $(2, 1, 0)$ metres in the world, turned $90°$ about the vertical, so ${}^W\mathbf{R}_B = \mathbf{R}_z(90°)$. The camera is mounted on the base at $(0.1, 0, 0.5)$, looking straight down. Its frame follows the usual camera convention, $z$ forward out of the lens; here that is a half turn about $x$, so ${}^B\mathbf{R}_C = \mathbf{R}_x(180°)$:

$${}^B\mathbf{T}_C = \begin{bmatrix}1&0&0&0.1\\0&-1&0&0\\0&0&-1&0.5\\0&0&0&1\end{bmatrix}.$$

The camera reports the tin at ${}^C\mathbf{p} = (0.2, 0.1, 0.45)$. Multiplying, the rotation flips the signs of the last two entries, giving $(0.2, -0.1, -0.45)$, and adding the camera's position gives ${}^B\mathbf{p} = (0.3, -0.1, 0.05)$. The tin is 30 cm in front of the base, 10 cm to its right (the base frame has $y$ pointing left) and 5 cm up.

```check
question: 'Frame $B$ sits at $(1, 2, 0)$ in frame $A$ and is rotated $90°$ about $z$. A point has coordinates $(3, 0, 0)$ in $B$. What are its coordinates in $A$?'
choices:
  - '$(4, 2, 0)$'
  - '$(1, 5, 0)$'
  - '$(-2, 4, 0)$'
  - '$(1, -1, 0)$'
answer: 1
explanation: 'Rotate first: $\mathbf{R}_z(90°)(3, 0, 0) = (0, 3, 0)$. Then add the origin of $B$: $(1, 5, 0)$. Skipping the rotation gives $(4, 2, 0)$, shifting before rotating gives $(-2, 4, 0)$, and rotating by $-90°$ gives $(1, -1, 0)$.'
```

## Composing transforms

To go from the camera to the world, go through the base:

$${}^W\mathbf{T}_C = {}^W\mathbf{T}_B\,{}^B\mathbf{T}_C.$$

Read the labels: the two inner $B$s are adjacent and "cancel", leaving $W$ on the outside left and $C$ on the outside right. This is the whole point of the notation. A product such as ${}^B\mathbf{T}_C\,{}^W\mathbf{T}_B$ has mismatched neighbours, $C$ next to $W$, so you can reject it before running anything, even though the matrix shapes are fine.

Block multiplication shows what composition does:

$$\begin{bmatrix}\mathbf{R}_1 & \mathbf{p}_1\\ \mathbf{0}^\top & 1\end{bmatrix}\begin{bmatrix}\mathbf{R}_2 & \mathbf{p}_2\\ \mathbf{0}^\top & 1\end{bmatrix} = \begin{bmatrix}\mathbf{R}_1\mathbf{R}_2 & \mathbf{R}_1\mathbf{p}_2 + \mathbf{p}_1\\ \mathbf{0}^\top & 1\end{bmatrix}.$$

For the station, the camera sits at $(2, 1.1, 0.5)$ in the world, and applying ${}^W\mathbf{T}_C$ to the tin gives $(2.1, 1.3, 0.05)$. Converting in two hops, $C$ to $B$ then $B$ to $W$, gives the same point.

Order matters, and it has a physical meaning. Let $\mathbf{D}$ be a pure step of 0.5 m along $x$. Multiplying on the **right**, ${}^W\mathbf{T}_B\,\mathbf{D}$, takes the step along the base's own $x$ axis; since the base is turned $90°$, it ends at $(2, 1.5, 0)$. Multiplying on the **left**, $\mathbf{D}\,{}^W\mathbf{T}_B$, takes the step along the world's $x$ axis and ends at $(2.5, 1, 0)$. The same rule holds for rotations: on the right they turn about the body's own axes and origin, on the left about the world's, which also swings the body's position round the world origin.

## Inverting a transform

If ${}^A\mathbf{T}_B$ converts from $B$ to $A$, its inverse ${}^B\mathbf{T}_A$ converts back. Write $\mathbf{R}$ for ${}^A\mathbf{R}_B$ and $\mathbf{p}_B$ for ${}^A\mathbf{p}_B$. Solving ${}^A\mathbf{p} = \mathbf{R}\,{}^B\mathbf{p} + \mathbf{p}_{B}$ for ${}^B\mathbf{p}$ gives ${}^B\mathbf{p} = \mathbf{R}^\top{}^A\mathbf{p} - \mathbf{R}^\top\mathbf{p}_B$, so

$$({}^A\mathbf{T}_B)^{-1} = \begin{bmatrix}\mathbf{R}^\top & -\mathbf{R}^\top\mathbf{p}_B\\ \mathbf{0}^\top & 1\end{bmatrix}.$$

Note that the new translation is **not** just $-\mathbf{p}_B$: it must also be re-expressed in the new frame. For the base, the inverse has translation $(-1, 2, 0)$. That is where the world origin lies as seen from the base. The formula is cheaper and more accurate than a general $4 \times 4$ matrix inversion.

Inverses give relative poses. Suppose the gripper currently points down (its pointing axis is its $z$ axis), with ${}^B\mathbf{R}_G = \mathbf{R}_x(180°)$ and its origin at $(0.25, -0.05, 0.2)$ in the base. Where is the tin as seen from the gripper?

$${}^G\tilde{\mathbf{p}} = ({}^B\mathbf{T}_G)^{-1}\,{}^B\tilde{\mathbf{p}}.$$

The offset in the base frame is $(0.05, -0.05, -0.15)$, and undoing the rotation gives $(0.05, 0.05, 0.15)$: the tin is 15 cm ahead along the gripper's pointing axis and slightly off to the side.

```check
question: 'You know ${}^W\mathbf{T}_B$ (base in world) and ${}^W\mathbf{T}_O$ (an object in world). Which expression is the pose of the object in the base frame, ${}^B\mathbf{T}_O$?'
choices:
  - '${}^W\mathbf{T}_B\,{}^W\mathbf{T}_O$'
  - '${}^W\mathbf{T}_O\,({}^W\mathbf{T}_B)^{-1}$'
  - '$({}^W\mathbf{T}_B)^{-1}\,{}^W\mathbf{T}_O$'
  - '$({}^W\mathbf{T}_O)^{-1}\,{}^W\mathbf{T}_B$'
answer: 2
explanation: 'The inverse of ${}^W\mathbf{T}_B$ is ${}^B\mathbf{T}_W$, and ${}^B\mathbf{T}_W\,{}^W\mathbf{T}_O = {}^B\mathbf{T}_O$, with matching inner labels. The fourth expression is ${}^O\mathbf{T}_B$, the base seen from the object. In the first two, the adjacent labels do not match.'
```

## Transform trees

A robot has many frames, but you do not store a transform for every pair. Store one per frame, relative to a **parent**, forming a tree: here $B$ is a child of $W$, and $C$ and $G$ are children of $B$. The pose of any frame relative to any other follows from the path between them: go up to the common ancestor using the stored transforms, inverting where the direction demands it, and come down the other side.

Each edge has one owner. A fixed mounting, like the camera, is measured once by calibration. A joint edge is recomputed continually from encoder readings. A frame must not have two parents, or two sources could disagree about where it is. In a moving system, each edge also carries a time stamp, so that a camera image is combined with where the arm was when the image was taken, not where it is now.

## Habits that prevent mistakes

- Put both frames in every variable name, in a fixed order. A common pattern is `T_world_base` for ${}^W\mathbf{T}_B$, so that `T_world_base @ T_base_camera` visibly chains.
- State which way $z$ points for each frame. Camera and body frames often follow different conventions.
- Keep one unit, usually metres and radians, and convert at the edges.
- Test with a case you can picture, such as one point directly in front of the camera.

Small angular errors matter: a $1°$ error in the camera's mounting can displace a point 1 m away by about 1.7 cm, enough to miss a narrow tin lid.

```check
question: 'A camera direction $\mathbf{d}$ is written with a fourth component of 0 and multiplied by ${}^B\mathbf{T}_C$. What happens?'
choices:
  - 'It is rotated and translated, like a point.'
  - 'It is translated but not rotated.'
  - 'It is rotated by ${}^B\mathbf{R}_C$ and not translated.'
  - 'The result is always the zero vector.'
answer: 2
explanation: 'The translation column is multiplied by the fourth component, which is 0, so only ${}^B\mathbf{R}_C\mathbf{d}$ remains, and the fourth component stays 0. The rotation is untouched, so a non-zero direction stays non-zero and keeps its length.'
```

With frames, rotations and transforms in hand, you can describe any arrangement of rigid parts. Kinematics, the next module, chains one transform per joint to find where an arm's hand is.

## Summary

- A pose is a rotation and a position of one frame as seen from another.
- A homogeneous transform applies both at once; points get a 1 appended and directions a 0.
- Transforms compose by multiplication, with matching inner frame labels.
- The inverse transposes the rotation and uses $-\mathbf{R}^\top\mathbf{p}_B$ as the translation.
- A transform tree stores one transform per frame, relative to its parent.
