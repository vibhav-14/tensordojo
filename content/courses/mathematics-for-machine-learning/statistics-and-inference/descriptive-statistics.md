---
slug: descriptive-statistics
title: "Summarising data"
summary: "Describe a dataset by its centre, spread and position, choose robust statistics when outliers are present, and standardise or rescale features with z-scores and min-max scaling."
estimated_minutes: 20
prerequisites: [data-as-matrices, variance-and-moments]
problems: [min-max-normalize]
notation: [sample-mean, sample-variance, sample-median, lower-quartile, upper-quartile, z-score-standardisation, summation]
---

Before any model is fitted, someone has to look at the data. A few numbers (where the values sit, how far they spread, which ones are unusual) tell you whether a feature is on a sensible scale, whether a label column is corrupted, and whether a loss curve is plausible. This lesson collects those numbers and shows how one bad value can distort some of them and not others.

Throughout, a **sample** is a list of numbers $x_1, \dots, x_n$, such as one column of a design matrix. We use a running example: the response times, in milliseconds, of $n = 9$ requests to a model server.

$$12,\ 14,\ 15,\ 15,\ 17,\ 18,\ 20,\ 22,\ 95$$

## Centre: mean, median, mode

The **mean** is the sum divided by the count, $\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i$. For the requests, the sum is $228$ and $\bar{x} = 228 / 9 \approx 25.33$ ms.

The **median** $\tilde{x}$ is the middle value of the sorted data, or the average of the two middle values when $n$ is even. The sorted list above has its fifth entry equal to $17$, so $\tilde{x} = 17$ ms. The **mode** is the most frequent value: here $15$, which appears twice.

Notice that the mean ($25.33$) is higher than every value except one. The single slow request at $95$ ms drags it upward. The median ignores how far away the extreme value is and only cares that it lies on the high side.

## Spread: range, variance, standard deviation, IQR

The **range** is the maximum minus the minimum: $95 - 12 = 83$. It depends only on two points, so it is fragile.

The **sample variance** averages the squared distances from the mean:

$$s^2 = \frac{1}{n-1}\sum_{i=1}^{n}(x_i - \bar{x})^2$$

and the **standard deviation** is $s = \sqrt{s^2}$, in the same unit as the data. For the requests, $s^2 = 692$ and $s \approx 26.31$ ms. (The divisor $n - 1$ rather than $n$ is justified in the next lesson; for now treat it as the standard convention.) Squaring makes the outlier dominate: its squared distance from the mean is $(95 - 25.33)^2 \approx 4853$, out of a total of $5536$.

## Position: quantiles, percentiles, the IQR

The **$p$-th percentile** is a value with about $p\%$ of the data at or below it. Percentiles are the quantiles written in percent. The 25th, 50th and 75th percentiles are the **quartiles** $Q_1$, $\tilde{x}$ (the median) and $Q_3$.

There are several conventions for the in-between cases. We use the common one (linear interpolation, the default in NumPy): with sorted data and zero-based positions $0, \dots, n-1$, the $p$-th percentile sits at position $\frac{p}{100}(n - 1)$, interpolating between neighbours if that is not a whole number.

For the requests, $n - 1 = 8$, so $Q_1$ is at position $2$ and $Q_3$ at position $6$: $Q_1 = 15$ and $Q_3 = 20$. The **interquartile range** is

$$\operatorname{IQR} = Q_3 - Q_1 = 20 - 15 = 5 \text{ ms.}$$

A **box plot** draws a box from $Q_1$ to $Q_3$ with a line at the median, and whiskers out to the most extreme points that are not flagged as outliers. A common rule flags a point as an outlier if it lies more than $1.5 \operatorname{IQR}$ beyond a quartile. Here the upper fence is $20 + 1.5 \cdot 5 = 27.5$, so $95$ is flagged; the lower fence is $7.5$, so nothing is flagged on the low side. A **histogram** counts how many values fall in each bin of a chosen width; too few bins hides structure, too many shows noise.

```check
question: 'The sorted sample is $3, 7, 8, 12, 100$. What is its median?'
answer: "8"
accept: ["8.0"]
explanation: 'With $n = 5$ the median is the third sorted value, $8$. The mean, $26$, is a poor description of the centre because of the value $100$.'
```

## Robust statistics

A statistic is **robust** if a few extreme values cannot move it far. Remove the slow request and recompute on the remaining $8$ values:

| statistic | with $95$ | without |
|---|---|---|
| mean | $25.33$ | $16.63$ |
| median | $17$ | $16$ |
| standard deviation | $26.31$ | $3.29$ |
| IQR | $5$ | $3.75$ |

One value shifted the mean by almost $9$ ms and multiplied the standard deviation by eight. The median moved by $1$ and the IQR by $1.25$. The median can tolerate corruption of up to almost half the data before it can be made arbitrary; the mean can be dragged anywhere by a single value.

Robust does not mean better. If the slow requests are real and you are budgeting server capacity, the mean (total time over count) is exactly the right summary because the totals add up. Choose the statistic that answers your question, and report both when they disagree sharply.

```check
question: 'The largest of nine values is replaced by a much larger number. Which of these changes the least?'
choices:
  - 'the range'
  - 'the standard deviation'
  - 'the interquartile range'
  - 'the variance'
answer: 2
explanation: 'The quartiles are determined by values near positions $2$ and $6$ of the sorted data, and the replaced value is at position $8$, so $Q_1$ and $Q_3$ do not move. The range, variance and standard deviation all grow with the extreme value.'
```

## Standardising and rescaling features

Features measured in different units live on different scales: a column of ages in the tens next to a column of incomes in the tens of thousands. Distance-based methods and gradient descent then behave as if the large-scale feature mattered more. Two rescalings are standard.

**Standardisation** replaces each value by its **z-score**,

$$z = \frac{x - \bar{x}}{s},$$

the number of standard deviations from the mean. The standardised column has mean $0$ and standard deviation $1$. For the slow request, $z = (95 - 25.33)/26.31 \approx 2.65$, and the fastest request has $z \approx -0.51$. A z-score above about $2$ or $3$ in absolute value is a common, rough flag for an unusual point, but remember that the outlier itself inflated $s$ and so shrinks its own z-score.

**Min-max scaling** maps the smallest value to $0$ and the largest to $1$:

$$x' = \frac{x - x_{\min}}{x_{\max} - x_{\min}}.$$

On the requests, $14$ becomes $\frac{14 - 12}{83} \approx 0.024$ and $22$ becomes $\approx 0.12$: the ordinary values are squeezed into the bottom $12\%$ of the interval because of the one outlier. Without it, the same two values become $0.2$ and $1.0$. If a column is constant, $x_{\max} = x_{\min}$ and the formula divides by zero; the usual convention, followed by the practice problem, is to map every value of such a column to $0$. Min-max scaling is easy to interpret but sensitive to extremes; standardisation is the usual default, and a robust variant subtracts the median and divides by the IQR.

```check
question: 'A feature has minimum $10$ and maximum $50$. What does min-max scaling give for the value $20$?'
answer: "0.25"
accept: ["1/4", ".25", "0.250"]
explanation: 'Compute $\frac{20 - 10}{50 - 10} = \frac{10}{40} = 0.25$.'
```

A caution that matters in practice: compute $\bar{x}$, $s$, $x_{\min}$ and $x_{\max}$ on the **training** data only, then apply those same numbers to validation and test data. Computing them on the full dataset leaks information about the held-out rows into training.

```check
question: 'A feature has mean $20$ and sample standard deviation $5$. What is the z-score of the value $30$?'
answer: "2"
accept: ["2.0", "+2"]
explanation: 'Compute $z = \frac{30 - 20}{5} = 2$: the value is two standard deviations above the mean.'
```

## Where this shows up

- **Feature preprocessing:** standardising or min-max scaling inputs before gradient descent or nearest-neighbour search. The practice problem implements min-max scaling.
- **Normalisation layers** inside networks apply the same subtract-mean, divide-by-spread idea to activations.
- **Data auditing:** quartiles, histograms and outlier fences are the first pass over a new dataset, catching unit errors, sentinel values such as $-999$ and duplicated rows.
- **Latency and error reporting:** teams report the median and high percentiles such as the 95th or 99th, because averages hide the slow tail that users feel.
