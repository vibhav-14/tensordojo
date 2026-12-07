---
slug: floating-point
title: "Floating-point numbers and numerical stability"
summary: "See how floating-point numbers are stored, what rounding, overflow, underflow and cancellation do to a computation, compare FP32, FP16, BF16 and FP8, and apply the standard stabilisation tricks."
estimated_minutes: 20
prerequisites: [number-systems, asymptotic-notation]
problems: [stable-softmax]
notation: [machine-epsilon, floating-point-rounding]
---

On paper the real numbers have no gaps. In a computer every number is stored in a fixed number of bits, so only finitely many values exist, and everything else is rounded to the nearest one. Most of the time the rounding is invisible. When it is not, a model can produce `inf`, `nan` or quietly wrong answers. This lesson explains what is stored, where the error comes from and the habits that keep it under control.

## How a float is stored

A floating-point number has three fields: a **sign** $s$, an **exponent** $e$ and a **mantissa** (fraction) $m$. A normal value is

$$(-1)^s \times 1.m \times 2^{e - \text{bias}}$$

For FP32 (IEEE binary32) there is $1$ sign bit, $8$ exponent bits and $23$ mantissa bits, with bias $127$. The exponent sets the magnitude. The mantissa sets the precision: after the leading $1$ there are only $23$ binary digits, about seven decimal digits.

Because the mantissa has a fixed length, the gap between neighbouring floats grows with the magnitude. Near $1$ the gap is $2^{-23} \approx 1.19 \times 10^{-7}$ in FP32. That gap is the **machine epsilon** $\varepsilon_{\text{mach}}$. Rounding to the nearest float is written $\operatorname{fl}(x)$, and for a value in the normal range

$$\operatorname{fl}(x) = x(1 + \delta), \qquad |\delta| \le \tfrac{1}{2}\varepsilon_{\text{mach}}$$

The **relative** error of a single rounding is small and bounded; the absolute error is not. Near $10^8$ in FP32 the gap between floats is $8$, so adding $1$ to such a number changes nothing: in FP32, $(10^8 + 1) - 10^8$ evaluates to $0$, not $1$. The same effect in FP64 happens at $10^{16}$, where the gap is $2$.

## Formats compared

| Format | Bits (sign / exponent / mantissa) | $\varepsilon_{\text{mach}}$ | Largest value |
|---|---|---|---|
| FP64 | $1 / 11 / 52$ | $2.2 \times 10^{-16}$ | $1.8 \times 10^{308}$ |
| FP32 | $1 / 8 / 23$ | $1.2 \times 10^{-7}$ | $3.4 \times 10^{38}$ |
| FP16 | $1 / 5 / 10$ | $9.8 \times 10^{-4}$ | $65{,}504$ |
| BF16 | $1 / 8 / 7$ | $7.8 \times 10^{-3}$ | about $3.4 \times 10^{38}$ |
| FP8 (E4M3) | $1 / 4 / 3$ | $0.125$ | $448$ |
| FP8 (E5M2) | $1 / 5 / 2$ | $0.25$ | $57{,}344$ |

BF16 keeps FP32's exponent, so it has FP32's range with only about two or three decimal digits. FP16 has more digits but a small range: its largest value is $65{,}504$, and the smallest positive normal value is about $6.1 \times 10^{-5}$. The two FP8 variants trade range against precision. Lower precision means less memory and faster arithmetic on hardware that supports it, at the cost of larger rounding errors, so training typically keeps some quantities, such as accumulated sums and a master copy of the weights, in higher precision.

```check
question: 'Compared with FP16, what is the main difference of BF16?'
choices:
  - 'BF16 has the same exponent range as FP32 but fewer mantissa bits than FP16'
  - 'BF16 has more mantissa bits than FP16 but a smaller range'
  - 'BF16 stores integers only'
  - 'BF16 has no rounding error'
answer: 0
explanation: 'BF16 uses $8$ exponent bits like FP32 and only $7$ mantissa bits, against $5$ and $10$ for FP16. It trades precision for range. Every floating-point format rounds.'
```

## Rounding, overflow and underflow

- **Rounding.** Most decimal fractions have no finite binary expansion, so they are stored approximately. Arithmetic then rounds every result: $\operatorname{fl}(a + b) = (a + b)(1 + \delta)$.
- **Overflow.** A result above the largest value becomes `inf`. In FP32, $e^{88} \approx 1.65 \times 10^{38}$ is fine but $e^{89}$ overflows. In FP16 the limit comes much sooner: $e^{11} \approx 59{,}874$ fits, $e^{12} \approx 162{,}755$ does not.
- **Underflow.** A result too close to zero becomes $0$ (after a range of reduced-precision "subnormal" values). A product of $400$ probabilities of $0.1$ is $10^{-400}$, which is $0$ in FP64.
- **Not a number.** `inf - inf` and $0/0$ produce `nan`, which then spreads through every later operation.

```check
question: 'In FP16, whose largest value is $65{,}504$, what is the largest integer $n$ for which $e^{n}$ is still finite?'
answer: "11"
accept: ["11.0", "eleven"]
explanation: 'We have $e^{11} \approx 59{,}874 < 65{,}504$, while $e^{12} \approx 162{,}755 > 65{,}504$ overflows to infinity. This is why softmax on raw FP16 logits breaks for logits above about $11$.'
```

## Non-associativity and cancellation

Real addition is associative; floating-point addition is not, because each step rounds. In FP64, with gap $2$ at $10^{16}$:

$$(10^{16} + 1) + 1 = 10^{16}, \qquad 10^{16} + (1 + 1) = 10{,}000{,}000{,}000{,}000{,}002$$

Each lone $1$ is lost on its own, but the combined $2$ is large enough to register. The consequence for ML is that the order of summation matters: the result of a sum over a batch can differ slightly between runs on parallel hardware.

**Catastrophic cancellation** happens when two nearly equal numbers are subtracted. Their leading digits agree and cancel, leaving only the rounding noise of the last digits. Take $f(x) = (\sqrt{1 + x} - 1)/x$, which tends to $\tfrac12$ as $x \to 0$. At $x = 10^{-16}$, in FP64, $1 + x$ rounds to exactly $1$, so the numerator is $0$ and the program returns $0$, which is entirely wrong. Multiplying top and bottom by $\sqrt{1 + x} + 1$ gives the identical function $f(x) = 1/(\sqrt{1 + x} + 1)$, which returns $0.5$. Same function, different formula, and rewriting before computing is the standard cure.

## Stabilisation habits

**Subtract the max (softmax and log-sum-exp).** Softmax is unchanged when a constant is subtracted from every logit. With $m = \max_i x_i$,

$$\operatorname{LSE}(\mathbf{x}) = \log\sum_i e^{x_i} = m + \log\sum_i e^{x_i - m}$$

Now every exponent is at most $0$, so nothing overflows and the largest term is exactly $1$, so the sum cannot underflow to $0$. For $\mathbf{x} = (1000, 1001, 1002)$ the naive formula overflows to `inf`, while the shifted one gives $1002 + \ln(e^{-2} + e^{-1} + 1) \approx 1002.41$. The practice problem below asks you to apply this to softmax.

**Work in log space.** Multiply probabilities by adding their logarithms. The product of $400$ probabilities of $0.1$ underflows, but the sum $400\ln 0.1 \approx -921$ is perfectly representable. This is why losses are written as log-likelihoods.

**Compensated (Kahan) summation.** A running sum loses the low-order bits of each addend. Kahan summation keeps those bits in a correction term:

```python
import numpy as np

def kahan_sum(values):
    total = np.float32(0)
    compensation = np.float32(0)
    for v in values:
        y = v - compensation
        t = total + y
        compensation = (t - total) - y   # what was lost in total + y
        total = t
    return total
```

Adding the FP32 value of $0.1$ two million times with a plain FP32 loop gives about $197{,}025$ instead of $200{,}000$, an error of over one per cent. The Kahan version returns $200{,}000$. (NumPy's own `np.sum` uses pairwise summation, which is already much more accurate than a plain loop.)

**Other habits.** Compare floats with a tolerance (`np.allclose`), not with `==`. Rewrite formulas to avoid subtracting near-equal values. Prefer library routines such as `log1p` and `expm1` for tiny arguments. Use loss scaling when training in FP16, since gradients below about $6 \times 10^{-8}$ underflow to zero.

```check
question: 'Why is $\log\sum_i e^{x_i}$ computed as $m + \log\sum_i e^{x_i - m}$ with $m = \max_i x_i$?'
choices:
  - 'It makes every exponent at most $0$, which prevents overflow, and the largest term equals $1$, which prevents the sum from underflowing to $0$'
  - 'It changes the value of the result so that the sum is always $1$'
  - 'It removes the need to compute any exponentials'
  - 'It makes the result exact in floating point'
answer: 0
explanation: 'The two expressions are equal in exact arithmetic, since $e^{x_i} = e^{m}e^{x_i - m}$. The rewrite keeps the intermediate numbers in a safe range. Exponentials are still computed, and the result is still rounded.'
```

## Summary

- A float is a sign, an exponent and a mantissa. The relative rounding error is at most about $\varepsilon_{\text{mach}}/2$: $2^{-24}$ in FP32, $2^{-53}$ in FP64.
- FP16 has a small range (maximum $65{,}504$), BF16 has FP32's range with few digits, and FP8 is coarse in both.
- Overflow gives `inf`, underflow gives $0$, and $0/0$ gives `nan`. Addition is not associative, and subtracting nearly equal numbers cancels the leading digits.
- Stabilise by subtracting the maximum before exponentiating, working with logarithms, rewriting formulas to avoid cancellation, and using compensated summation.
