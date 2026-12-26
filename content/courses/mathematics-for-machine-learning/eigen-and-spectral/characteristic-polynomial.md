---
slug: characteristic-polynomial
title: "Computing eigenvalues"
summary: "Compute eigenvalues from the characteristic polynomial and eigenvectors from null spaces, check them with the trace and determinant, and read complex eigenvalues as rotation."
estimated_minutes: 25
prerequisites: [eigenvectors-intuition, determinants]
labs: [eigen-direction-finder]
notation: [characteristic-polynomial, eigenvalue-sum-trace, eigenvalue-product-determinant]
---

The previous lesson defined eigenvectors and found them by inspection. This lesson gives a procedure that works for any small matrix: first find the eigenvalues, then, for each one, find the eigenvectors.

## Step one: find the eigenvalues

From the last lesson, $\lambda$ is an eigenvalue of $\mathbf{A}$ exactly when $(\mathbf{A} - \lambda\mathbf{I})\mathbf{v} = \mathbf{0}$ has a non-zero solution $\mathbf{v}$. A square matrix has a non-zero vector in its null space exactly when it is singular, and singular means determinant zero. So the eigenvalues are the numbers $\lambda$ satisfying

$$\det(\mathbf{A} - \lambda\mathbf{I}) = 0$$

The left side, as a function of $\lambda$, is a polynomial of degree $n$ called the **characteristic polynomial**, written $p(\lambda)$. Its roots are the eigenvalues.

For a $2 \times 2$ matrix with entries $a, b, c, d$ (rows $(a, b)$ and $(c, d)$), expand the determinant:

$$p(\lambda) = (a - \lambda)(d - \lambda) - bc = \lambda^2 - (a + d)\lambda + (ad - bc)$$

That is the whole shortcut:

$$p(\lambda) = \lambda^2 - \operatorname{tr}(\mathbf{A})\,\lambda + \det(\mathbf{A})$$

## Step two: find the eigenvectors

For each eigenvalue $\lambda$, solve $(\mathbf{A} - \lambda\mathbf{I})\mathbf{v} = \mathbf{0}$, the null space computation from the vector-spaces module. By construction the matrix $\mathbf{A} - \lambda\mathbf{I}$ is singular, so there is always at least one non-zero solution. Eliminate, read off a basis for the null space, and that basis is a set of eigenvectors.

### Worked example

Let

$$\mathbf{A} = \begin{pmatrix} 5 & 2 \\ 1 & 4 \end{pmatrix}$$

The trace is $5 + 4 = 9$ and the determinant is $5\cdot 4 - 2\cdot 1 = 18$, so

$$p(\lambda) = \lambda^2 - 9\lambda + 18 = (\lambda - 3)(\lambda - 6)$$

The eigenvalues are $\lambda_1 = 6$ and $\lambda_2 = 3$.

For $\lambda = 6$:

$$\mathbf{A} - 6\mathbf{I} = \begin{pmatrix} -1 & 2 \\ 1 & -2 \end{pmatrix}$$

Both rows say $-x + 2y = 0$, so $x = 2y$ and $E_6$ is spanned by $(2, 1)$. Check: $\mathbf{A}(2, 1) = (12, 6) = 6\,(2, 1)$.

For $\lambda = 3$:

$$\mathbf{A} - 3\mathbf{I} = \begin{pmatrix} 2 & 2 \\ 1 & 1 \end{pmatrix}$$

Both rows say $x + y = 0$, so $E_3$ is spanned by $(1, -1)$. Check: $\mathbf{A}(1, -1) = (3, -3) = 3\,(1, -1)$.

```check
question: 'A $2 \times 2$ matrix has trace $7$ and determinant $10$. What is its larger eigenvalue?'
answer: "5"
accept: ["5.0"]
explanation: 'The characteristic polynomial is $\lambda^2 - 7\lambda + 10 = (\lambda - 2)(\lambda - 5)$, so the eigenvalues are $2$ and $5$. Note that they add to the trace and multiply to the determinant.'
```

## Two free checks: trace and determinant

For any $n \times n$ matrix, counting eigenvalues with multiplicity (and allowing complex ones),

$$\sum_{i=1}^n \lambda_i = \operatorname{tr}(\mathbf{A}), \qquad \prod_{i=1}^n \lambda_i = \det(\mathbf{A})$$

In the example, $6 + 3 = 9$ and $6 \cdot 3 = 18$. The $2 \times 2$ case is just the polynomial above read as "sum and product of roots". These identities are the quickest sanity check on a hand computation. They also explain why a singular matrix, with $\det = 0$, always has $0$ as an eigenvalue.

## Triangular matrices

If $\mathbf{A}$ is triangular (all zeros above or below the diagonal), then $\mathbf{A} - \lambda\mathbf{I}$ is triangular too and its determinant is the product of its diagonal entries. So the eigenvalues are simply the diagonal entries. For

$$\mathbf{T} = \begin{pmatrix} 2 & 7 & 1 \\ 0 & 3 & 5 \\ 0 & 0 & -1 \end{pmatrix}$$

the eigenvalues are $2$, $3$ and $-1$ with no computation. The sum $4$ equals the trace and the product $-6$ equals the determinant.

```check
question: 'What are the eigenvalues of $\begin{pmatrix} 3 & 8 \\ 0 & -2 \end{pmatrix}$?'
choices:
  - '$3$ and $-2$'
  - '$8$ and $0$'
  - '$3$ and $8$'
  - '$1$ and $-6$'
answer: 0
explanation: 'The matrix is upper triangular, so the eigenvalues are the diagonal entries $3$ and $-2$. Check: their sum $1$ is the trace and their product $-6$ is the determinant. The pair $1$ and $-6$ is the trace and determinant themselves, not the eigenvalues.'
```

## Multiplicity: when roots repeat

A root can appear more than once in $p(\lambda)$. Two numbers describe an eigenvalue $\lambda_0$:

- its **algebraic multiplicity**: how many times $(\lambda - \lambda_0)$ divides $p(\lambda)$, the multiplicity of the root;
- its **geometric multiplicity**: the dimension of the eigenspace $E_{\lambda_0}$, the number of independent eigenvectors.

Always $1 \le \text{geometric} \le \text{algebraic}$. Often they are equal, but not always. Take

$$\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 0 & 2 \end{pmatrix}$$

Then $p(\lambda) = (\lambda - 2)^2$, so $\lambda = 2$ has algebraic multiplicity $2$. But $\mathbf{A} - 2\mathbf{I} = \begin{pmatrix} 0 & 1 \\ 0 & 0 \end{pmatrix}$ has rank $1$, so its null space has dimension $2 - 1 = 1$. The geometric multiplicity is $1$: only the line spanned by $(1, 0)$ is an eigenvector line. The matrix is a shear, and it is missing an eigenvector. The next lesson shows why that matters.

```check
question: 'For $\begin{pmatrix} 2 & 1 \\ 0 & 2 \end{pmatrix}$, what is the geometric multiplicity of the eigenvalue $2$?'
answer: "1"
accept: ["1.0", "one"]
explanation: '$\mathbf{A} - 2\mathbf{I}$ has rank $1$, so by rank-nullity its null space $E_2$ has dimension $2 - 1 = 1$. The algebraic multiplicity is $2$, because $p(\lambda) = (\lambda - 2)^2$.'
```

## Complex eigenvalues are rotation

Not every real polynomial has real roots. Take

$$\mathbf{B} = \begin{pmatrix} 1 & -2 \\ 2 & 1 \end{pmatrix}$$

Its trace is $2$ and determinant is $1 + 4 = 5$, so $p(\lambda) = \lambda^2 - 2\lambda + 5$. The quadratic formula gives

$$\lambda = \frac{2 \pm \sqrt{4 - 20}}{2} = 1 \pm 2i$$

The discriminant $\operatorname{tr}^2 - 4\det$ decides the case for $2 \times 2$ matrices: positive means two real eigenvalues, zero means one repeated, and negative means a **complex conjugate pair**. A real matrix always has its complex eigenvalues in conjugate pairs, because the polynomial's coefficients are real.

A complex eigenvalue is not an error. It is the algebra's way of saying "this map rotates". Write $\lambda = a + bi$ with modulus $r = \sqrt{a^2 + b^2}$ and angle $\theta$, the angle of the point $(a, b)$ in the plane (so $\tan\theta = b/a$ only when $a > 0$). In a suitable basis the matrix acts on the plane as a rotation by $\theta$ combined with a scaling by $r$. For $\mathbf{B}$, the scale is $\sqrt{1 + 4} = \sqrt 5 \approx 2.24$ and the angle is $\arctan 2 \approx 63.4^\circ$: each application of $\mathbf{B}$ turns the plane by about $63^\circ$ and stretches it by $2.24$. A pure rotation by $90^\circ$ has $p(\lambda) = \lambda^2 + 1$ and eigenvalues $\pm i$: modulus $1$, so no scaling, and angle $90^\circ$.

```check
question: 'The matrix $\begin{pmatrix} 1.5 & -2 \\ 2 & 1.5 \end{pmatrix}$ has eigenvalues $1.5 \pm 2i$. By what factor does each application of the matrix scale lengths of vectors in the plane (the modulus of the eigenvalue)?'
answer: "2.5"
accept: ["5/2", "2.50"]
explanation: 'The modulus is $|1.5 + 2i| = \sqrt{1.5^2 + 2^2} = \sqrt{6.25} = 2.5$. The matrix is a rotation by $\arctan(2/1.5) \approx 53^\circ$ combined with a stretch by $2.5$.'
```

Use the lab to compare, with **Characteristic polynomial** as the picture. The lab accepts entries between $-3$ and $3$, so enter $\begin{pmatrix} 2.5 & 1 \\ 0.5 & 2 \end{pmatrix}$ and find the curve's two roots, $3$ and $1.5$. Enter $\mathbf{B}$ and the curve lifts off the axis: no real roots. Pick **Shear** and it touches the axis at the repeated root $1$.

```lab
key: eigen-direction-finder
```

## Why software does not use the polynomial

The characteristic polynomial is the right tool for a $2 \times 2$ or $3 \times 3$ matrix on paper, and a poor one for real computation:

- No formula in radicals exists for the roots of a general polynomial of degree five or more, so for $n \ge 5$ eigenvalues can only be found by iteration anyway.
- Roots of a polynomial can be very sensitive to small changes in its coefficients, so forming $p(\lambda)$ in floating point first can wreck accuracy that the matrix itself would have supported.
- The determinant expansion costs far more than iterative methods that work on the matrix directly.

Numerical libraries use iterative algorithms that work on the matrix itself, such as the QR algorithm. Power iteration, in a later lesson of this module, is the simplest member of that family.

## Where this shows up in ML

- **Covariance matrices.** PCA needs the eigenvalues of a symmetric matrix, and libraries compute them with specialised iterative routines rather than the polynomial.
- **Trace and determinant as summaries.** The trace of a covariance matrix is the total variance, and the sum-equals-trace identity says that the eigenvalues divide up exactly that total.
- **Rotation in sequence models.** Complex eigenvalues of a recurrent update correspond to oscillating hidden states, which the dynamics lesson at the end of this module returns to.

## Summary

- Eigenvalues are the roots of $p(\lambda) = \det(\mathbf{A} - \lambda\mathbf{I})$. For $2 \times 2$: $\lambda^2 - \operatorname{tr}(\mathbf{A})\lambda + \det(\mathbf{A})$.
- Eigenvectors for $\lambda$ are the non-zero vectors of $\mathcal{N}(\mathbf{A} - \lambda\mathbf{I})$.
- The eigenvalues sum to the trace and multiply to the determinant. For triangular matrices they are the diagonal entries.
- Geometric multiplicity (independent eigenvectors) is at most algebraic multiplicity (root count).
- A conjugate pair $a \pm bi$ means, in a suitable basis, rotation by the angle $\theta$ of the point $(a, b)$ and scaling by $\sqrt{a^2 + b^2}$.
- Practical software iterates on the matrix instead of solving the polynomial.
