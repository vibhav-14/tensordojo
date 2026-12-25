---
slug: rotations-and-orientation
title: "Representing rotations"
summary: "Describe 3D orientation with rotation matrices, Euler angles, axis-angle and unit quaternions, convert between them, avoid gimbal lock and interpolate smoothly."
estimated_minutes: 30
prerequisites: [what-is-a-robot, mathematics-for-machine-learning/orthonormal-bases]
notation: [rf-so3, rf-rotation-between-frames, rf-point-in-frame, rf-elementary-rotation, rf-euler-angles, rf-atan2, rf-cross-product, rf-skew-matrix, rf-axis-angle, rf-quaternion, rf-quaternion-product, rf-quaternion-conjugate, rf-slerp, transpose, identity-matrix, determinant, trace, unit-vector, norm-l2, dot-product, matrix-entry, svd]
---

A robot gripper approaching a jar has to be in the right place and also point the right way. Position is easy: three numbers that add like ordinary vectors. Orientation is not. Three numbers can describe it, but not without trouble somewhere, so robotics software uses several representations and converts between them.

## Conventions first

Most rotation bugs are convention bugs, so here are ours. Frames are right-handed: point the fingers of your right hand along $x$, curl them towards $y$, and your thumb points along $z$. Vectors are **columns**, and a matrix acts from the left. A positive angle turns counter-clockwise when the axis points towards you (the right-hand rule).

Take a fixed frame $A$ and a frame $B$ attached to the gripper, sharing an origin. The **rotation matrix** ${}^A\mathbf{R}_B$ has as its columns the three unit axes of $B$, written in the coordinates of $A$. It converts the coordinates of a point from $B$ to $A$:

$${}^A\mathbf{p} = {}^A\mathbf{R}_B\,{}^B\mathbf{p}.$$

The same matrix can be read in two ways. **Passive:** one unchanged point, re-described in another frame, as above. **Active:** a vector physically turned within a single frame, $\mathbf{v}' = \mathbf{R}\mathbf{v}$. The active rotation that carries the axes of $A$ onto the axes of $B$ is exactly ${}^A\mathbf{R}_B$. Unless we say otherwise, "rotate" below is active.

## The rotation group

The columns of a rotation matrix are orthonormal and keep their handedness, so

$$\mathbf{R}^\top\mathbf{R} = \mathbf{I}, \qquad \det\mathbf{R} = +1.$$

The set of all such $3 \times 3$ matrices is called $SO(3)$, the special orthogonal group. "Group" means that the product of two rotations is a rotation, there is an identity, and every rotation has an inverse, here simply $\mathbf{R}^\top$. Determinant $-1$ would be a reflection, which no rigid object can perform. Nine entries with six independent constraints leave three degrees of freedom.

The **elementary rotations** turn about one coordinate axis:

$$\mathbf{R}_x(\alpha) = \begin{bmatrix}1&0&0\\0&\cos\alpha&-\sin\alpha\\0&\sin\alpha&\cos\alpha\end{bmatrix},\quad \mathbf{R}_y(\alpha) = \begin{bmatrix}\cos\alpha&0&\sin\alpha\\0&1&0\\-\sin\alpha&0&\cos\alpha\end{bmatrix},\quad \mathbf{R}_z(\alpha) = \begin{bmatrix}\cos\alpha&-\sin\alpha&0\\\sin\alpha&\cos\alpha&0\\0&0&1\end{bmatrix}.$$

Note where the minus sign sits in $\mathbf{R}_y$.

Order matters. Start with $\mathbf{v} = (0, 0, 1)$. Turning $90°$ about $x$ gives $(0, -1, 0)$, and then $90°$ about $z$ gives $(1, 0, 0)$. That is $\mathbf{R}_z\mathbf{R}_x\mathbf{v}$, with the first rotation on the right. In the other order, the turn about $z$ leaves $\mathbf{v}$ alone and the turn about $x$ then gives $(0, -1, 0)$.

```check
question: 'In frame $A$, the axes of frame $B$ are: $x_B = (0, 1, 0)$, $y_B = (-1, 0, 0)$, $z_B = (0, 0, 1)$. A point has coordinates $(2, 0, 0)$ in $B$. What are its coordinates in $A$?'
choices:
  - '$(0, 2, 0)$'
  - '$(0, -2, 0)$'
  - '$(2, 0, 0)$'
  - '$(-2, 0, 0)$'
answer: 0
explanation: 'The columns of ${}^A\mathbf{R}_B$ are the axes of $B$, so the point is $2x_B = (0, 2, 0)$. Using the transpose by mistake gives $(0, -2, 0)$, which converts from $A$ to $B$ instead.'
```

## Euler angles and gimbal lock

Any orientation can be built from three elementary rotations. This course uses roll $\phi$, pitch $\theta$ and yaw $\psi$, written $(\phi, \theta, \psi)$, combined as

$$\mathbf{R} = \mathbf{R}_z(\psi)\,\mathbf{R}_y(\theta)\,\mathbf{R}_x(\phi).$$

This product has two equivalent readings. **Extrinsic** (fixed axes): roll about the fixed $x$, then pitch about the fixed $y$, then yaw about the fixed $z$. **Intrinsic** (axes that move with the body): yaw about $z$, then pitch about the new $y$, then roll about the newest $x$. Other orders are also in use, so a triple of angles means nothing until you know the order and whether it is intrinsic or extrinsic.

For example, $\phi = 90°$, $\theta = 0$, $\psi = 90°$ gives

$$\mathbf{R} = \mathbf{R}_z(90°)\,\mathbf{R}_x(90°) = \begin{bmatrix}0&0&1\\1&0&0\\0&1&0\end{bmatrix}.$$

It sends the $x$ axis to $y$, $y$ to $z$ and $z$ to $x$. Keep this matrix in mind; we will meet it again in every representation.

Going back from a matrix to angles uses $\operatorname{atan2}(y, x)$, the angle of the point $(x, y)$ with the quadrant taken into account. With $R_{ij}$ the entry in row $i$, column $j$, and pitch chosen between $-90°$ and $90°$:

$$\theta = \operatorname{atan2}\!\left(-R_{31}, \sqrt{R_{11}^2 + R_{21}^2}\right),\quad \phi = \operatorname{atan2}(R_{32}, R_{33}),\quad \psi = \operatorname{atan2}(R_{21}, R_{11}).$$

The last two formulas fail when $\cos\theta = 0$, because their arguments all vanish. At $\theta = 90°$ the roll axis has been tipped into line with the yaw axis, pointing the opposite way, and the matrix depends only on the difference $\phi - \psi$. So $(\phi, \psi) = (10°, 30°)$ and $(30°, 50°)$ give the very same orientation. At $\theta = -90°$ only the sum $\phi + \psi$ matters. This is **gimbal lock**: one of the three parameters has stopped doing anything new.

The robot itself is not stuck. The orientation is perfectly ordinary; the coordinates are bad there. But software that controls or interpolates the three angles can demand huge, sudden changes in roll and yaw when pitch passes near $\pm 90°$. Every three-number description of orientation has a trouble spot of this kind somewhere.

```check
question: 'With $\mathbf{R} = \mathbf{R}_z(\psi)\mathbf{R}_y(\theta)\mathbf{R}_x(\phi)$ and $\theta = 90°$, which pair $(\phi, \psi)$ gives the same orientation as $(\phi, \psi) = (40°, 15°)$?'
choices:
  - '$(15°, 40°)$'
  - '$(50°, 5°)$'
  - '$(60°, 35°)$'
  - '$(20°, 35°)$'
answer: 2
explanation: 'At pitch $+90°$ only $\phi - \psi$ matters, and here it is $25°$. The pair $(60°, 35°)$ also has difference $25°$. The other differences are $-25°$, $45°$ and $-15°$. The pairs with the same sum, such as $(50°, 5°)$, would match only at pitch $-90°$.'
```

## Axis-angle and Rodrigues

Every rotation is a single turn by some angle $\theta$ about some unit axis $\hat{\boldsymbol{\omega}}$. (Here $\theta$ is the total angle, not pitch.) The product $\hat{\boldsymbol{\omega}}\theta$ packs this into three numbers. In software, $\theta$ is usually in radians.

The **cross product** $\mathbf{a} \times \mathbf{b}$ of two 3D vectors is perpendicular to both, in the direction given by the right-hand rule. Its length is $\|\mathbf{a}\|\,\|\mathbf{b}\|$ times the sine of the angle between them.

To get the matrix, define the **skew matrix** of the axis, which performs a cross product:

$$[\hat{\boldsymbol{\omega}}]_\times = \begin{bmatrix}0&-\omega_z&\omega_y\\\omega_z&0&-\omega_x\\-\omega_y&\omega_x&0\end{bmatrix}, \qquad [\hat{\boldsymbol{\omega}}]_\times\mathbf{v} = \hat{\boldsymbol{\omega}} \times \mathbf{v}.$$

**Rodrigues' formula** is then

$$\mathbf{R} = \mathbf{I} + \sin\theta\,[\hat{\boldsymbol{\omega}}]_\times + (1 - \cos\theta)\,[\hat{\boldsymbol{\omega}}]_\times^2.$$

With $\hat{\boldsymbol{\omega}} = (1, 1, 1)/\sqrt{3}$ and $\theta = 120°$ it returns the matrix above, the one that cycles the three axes.

In reverse, $\cos\theta = (\operatorname{tr}\mathbf{R} - 1)/2$, and for $0 < \theta < 180°$ the axis is

$$\hat{\boldsymbol{\omega}} = \frac{(R_{32} - R_{23},\; R_{13} - R_{31},\; R_{21} - R_{12})}{2\sin\theta}.$$

At $\theta = 0$ any axis will do. Near $180°$ the division is unreliable and libraries use a different branch.

## Unit quaternions

A quaternion is four numbers $\mathbf{q} = (w, x, y, z)$: a scalar part $w$ and a vector part $(x, y, z)$. A rotation by $\theta$ about $\hat{\boldsymbol{\omega}}$ is the **unit** quaternion

$$\mathbf{q} = \left(\cos\tfrac{\theta}{2},\; \hat{\boldsymbol{\omega}}\sin\tfrac{\theta}{2}\right), \qquad \|\mathbf{q}\| = 1.$$

Our running example is $\mathbf{q} = (0.5, 0.5, 0.5, 0.5)$, since $\cos 60° = 0.5$ and $\sin 60°/\sqrt{3} = 0.5$. Some libraries, SciPy among them, store the scalar last, as $(x, y, z, w)$. Check before passing four numbers between programs.

Quaternions multiply by the Hamilton product, written $\otimes$ here. It is not the Kronecker product, which uses the same symbol in the maths course. Writing $\mathbf{q}_1 = (w_1, \mathbf{u}_1)$ and $\mathbf{q}_2 = (w_2, \mathbf{u}_2)$:

$$\mathbf{q}_1 \otimes \mathbf{q}_2 = (w_1 w_2 - \mathbf{u}_1\cdot\mathbf{u}_2,\;\; w_1\mathbf{u}_2 + w_2\mathbf{u}_1 + \mathbf{u}_1 \times \mathbf{u}_2).$$

As with matrices, $\mathbf{q}_1 \otimes \mathbf{q}_2$ means "$\mathbf{q}_2$ first, then $\mathbf{q}_1$" about fixed axes. Multiplying the quarter turn about $z$ by the quarter turn about $x$ gives $(0.5, 0.5, 0.5, 0.5)$, as it should. To rotate a vector, put it in the vector part and sandwich it: $(0, \mathbf{v}') = \mathbf{q} \otimes (0, \mathbf{v}) \otimes \mathbf{q}^*$, where the **conjugate** $\mathbf{q}^* = (w, -x, -y, -z)$ is the inverse of a unit quaternion.

The matching matrix is

$$\mathbf{R} = \begin{bmatrix}1 - 2(y^2 + z^2) & 2(xy - wz) & 2(xz + wy)\\ 2(xy + wz) & 1 - 2(x^2 + z^2) & 2(yz - wx)\\ 2(xz - wy) & 2(yz + wx) & 1 - 2(x^2 + y^2)\end{bmatrix}.$$

Every term that contains components of $\mathbf{q}$ is a product of two of them, so flipping all four signs changes nothing: $\mathbf{q}$ and $-\mathbf{q}$ give the same rotation. To go back, when $w$ is not close to zero, take $w = \tfrac12\sqrt{1 + \operatorname{tr}\mathbf{R}}$, $x = (R_{32} - R_{23})/4w$, $y = (R_{13} - R_{31})/4w$ and $z = (R_{21} - R_{12})/4w$. Robust code solves for whichever component is largest first.

```check
question: 'Using the order $(w, x, y, z)$, which quaternion is a $180°$ turn about the $z$ axis?'
choices:
  - '$(0, 0, 0, 1)$'
  - '$(1, 0, 0, 0)$'
  - '$(0, 0, 0, 180)$'
  - '$(-1, 0, 0, 0)$'
answer: 0
explanation: 'Half of $180°$ is $90°$, so $w = \cos 90° = 0$ and the vector part is the $z$ axis times $\sin 90° = 1$. Both $(1, 0, 0, 0)$ and its negative are the identity rotation, and $(0, 0, 0, 180)$ is not a unit quaternion.'
```

## Interpolation and numerical drift

To turn the gripper smoothly from $\mathbf{q}_0$ to $\mathbf{q}_1$, use **spherical linear interpolation**. Let $\cos\Omega = \mathbf{q}_0 \cdot \mathbf{q}_1$. If this is negative, negate $\mathbf{q}_1$ and recompute $\Omega$ first, so that the motion takes the short way round. Then, for $t$ from 0 to 1,

$$\operatorname{slerp}(\mathbf{q}_0, \mathbf{q}_1, t) = \frac{\sin((1 - t)\Omega)}{\sin\Omega}\,\mathbf{q}_0 + \frac{\sin(t\Omega)}{\sin\Omega}\,\mathbf{q}_1.$$

It follows one fixed axis at constant angular speed: a third of the way from no rotation to a $90°$ turn is exactly $30°$. Blending the components linearly and renormalising gives about $29.3°$ instead. That shortcut is fine for tiny steps, and is also the fallback when $\Omega$ is near zero.

Finally, floating-point error creeps in when thousands of small rotations are multiplied together. A quaternion is repaired by dividing by its length. A drifted matrix $\mathbf{M}$ can be repaired with the singular value decomposition (SVD), which writes any square matrix as an orthogonal matrix, a stretch along the axes and another orthogonal matrix, $\mathbf{M} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$. Dropping the stretch leaves $\mathbf{U}\mathbf{V}^\top$, which is the nearest rotation when the drift is small. In general the nearest one also needs a sign flip in the last column of $\mathbf{U}$ if $\det(\mathbf{U}\mathbf{V}^\top) = -1$.

| Representation | Numbers | Good for | Watch out for |
|---|---|---|---|
| Matrix | 9 | applying and composing | drift, redundancy |
| Euler angles | 3 | human-readable limits and displays | order, gimbal lock |
| Axis-angle | 3 | small errors and velocities | wrap-around at $180°$ |
| Unit quaternion | 4 | storing and interpolating | component order, $\pm\mathbf{q}$ |

## Summary

- A rotation matrix has orthonormal columns and determinant $+1$; composition order matters.
- Euler angles need a stated order, and lose a degree of freedom at pitch $\pm 90°$ in ours.
- Axis-angle and Rodrigues' formula describe any rotation as one turn about one axis.
- Unit quaternions use half angles, and $\mathbf{q}$ and $-\mathbf{q}$ are the same rotation.
- Interpolate with slerp, and repair numerical drift after long chains of products.
