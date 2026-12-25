---
slug: time-series-fundamentals
title: "Time series and forecasting"
summary: "Build a forecast from past observations, compare it with a seasonal baseline and test it at the dates when decisions would have been made."
estimated_minutes: 25
prerequisites: [evaluation-pitfalls, regularised-regression]
problems: [lag-features]
notation: [ml-series-value, ml-forecast, ml-autocorrelation, ml-autoregression, ml-moving-average, covariance, variance, sample-mean, summation, absolute-value]
---

A ferry crew stocks snack boxes before leaving the harbour. Four crossings leave each day at fixed times. A box costs money if it comes back unopened, but running out sends customers away. The crew can adjust the load between trips. Should they pack as many boxes as they sold on the last crossing or as many as they sold on the same crossing yesterday?

Start by checking what sales measure. If the crew took twelve boxes and sold all twelve, demand could have been higher. A model trained on those records may learn the old packing policy. Suppose for now that the crew recorded every request, including unsuccessful ones.

## Pin the prediction to a clock

A **time series** is a sequence of observations in time order. Let $y_t$ be requests on crossing $t$, counting from one. A step here means one scheduled crossing, even across the overnight break. The fourth crossing of one day and the first of the next are neighbours on this clock.

Call the last observed time $t$ the **forecast origin** and the number of steps ahead $h$ the **horizon**. Write $\hat{y}_{t+h\mid t}$ for a forecast of requests on crossing $t+h$ made at the end of crossing $t$. To the right of the bar is the information cutoff. Two forecasts of the same crossing can have different cutoffs. A supplier delivering an entire day's stock at breakfast faces a harder problem than a crew loading one trip at a time.

Consider these three days, in departure order.

```text
Day       First   Second   Third   Fourth
1             8       12      10       16
2            10       14      12       18
3            12       16      14       20
```

Cover day three with a piece of paper. At the end of day two the **naive forecast** carries forward the latest observation. It gives $\hat{y}_{9\mid 8}=18$. A **seasonal naive forecast** copies the latest observed value from the same position in the cycle. With four trips per day it gives $y_5=10$. Each forecast costs one lookup and makes a different assumption about what persists.

```check
question: 'Which observation should the seasonal naive method use for crossing 11 when the origin is 8?'
choices:
  - 'Crossing 7'
  - 'Crossing 8'
  - 'Crossing 10'
answer: 0
explanation: 'Crossing 7 is the previous third trip of a day. Crossing 8 is the latest observation but has a different departure slot. Crossing 10 is still in the future at this origin.'
```

## Separate recurring structure from surprises

The higher fourth crossing is a candidate **seasonal effect**, a pattern that repeats at a known period. The increase of two requests per slot from one day to the next suggests a **trend**, a slower change in level. This short table was constructed with both. In a real harbour a festival lasting three days could look like a permanent rise. More cycles and information about events would help distinguish the two.

Imagine a plot with a fitted trend line. Subtract the line, average the remaining deviations for each departure slot and subtract those averages too. What remains is a **residual**. A repeating rhythm in the residuals suggests a pattern left unexplained. This decomposition can be useful for diagnosis. A centred smoothing window that uses future trips to estimate today's level would be unsafe as a live forecasting feature. Fit the decomposition on the history available at each origin.

A series is **weakly stationary** if it has a constant finite mean and its covariance between two times depends only on their separation. This includes a constant finite variance at separation zero. Individual values can move substantially even when these properties hold. A rising mean or a fixed recurring change in the mean violates this assumption. The seasonal difference $y_t-y_{t-4}$ is exactly two wherever available here. In longer records, inspect whether the differences have steadier level and spread. Differencing can also amplify noise.

For a weakly stationary process with positive variance, the **autocorrelation** at lag $k$ is

$$
\rho_k=\frac{\operatorname{Cov}(y_t,y_{t-k})}{\operatorname{Var}(y_t)}.
$$

A positive value means large deviations tend to pair with large deviations of the same sign. A negative value suggests reversals. This is a linear association. Zero autocorrelation can coexist with dependence in the size of the fluctuations.

Try one common sample estimate on $n$ observations with sample mean $\bar y$. For $1\leq k<n$, divide the sum of paired deviation products by the full sum of squares.

$$
\hat\rho_k=\frac{\sum_{t=k+1}^{n}(y_t-\bar y)(y_{t-k}-\bar y)}
{\sum_{t=1}^{n}(y_t-\bar y)^2}.
$$

For a short sequence $9,11,9,11$ the deviations from ten are $-1,1,-1,1$. At lag one the three products are all negative one. The denominator is four, so the estimate is $-0.75$. At lag two the two products are positive one, giving $0.5$. Computing a fresh correlation on each pair of shortened arrays would use a different normalisation. With all observations equal the denominator vanishes. Even the perfectly steady seasonal differences in our ferry example have no defined autocorrelation.

## Turn a history into examples

Use $t$ now as the target time of a one-step forecast. A **lag feature** at offset $j$ is $y_{t-j}$. For offsets one and four, the first usable ferry target is crossing five. The first three training rows are

```text
Target time   Lag 1   Lag 4   Target
          5      16       8       10
          6      10      12       14
          7      14      10       12
```

The practice problem returns just the feature columns in the requested order. To train a regressor, drop the same initial rows from the target vector. Keep the time index until you have checked the alignment. If a trip was cancelled, deleting it may shift every subsequent same-slot lookup. Preserve the scheduled positions and handle missing readings explicitly.

```check
question: 'At origin 8, which pair can be supplied directly for the lag-one and lag-four columns of target 10?'
choices:
  - 'The observations from crossings 9 and 6'
  - 'The observations from crossings 8 and 6'
  - 'Neither pair provides both requested observations.'
answer: 2
explanation: 'The required times are 9 and 6. Crossing 9 has not happened. Crossing 8 is available but lies two steps before the target.'
```

## Choose what carries forward

An **autoregression** of order $p$, written $\operatorname{AR}(p)$, uses the last $p$ observations. With intercept $c$, coefficients $\phi_j$ and a new unpredictable error $\varepsilon_t$, the model is

$$
y_t=c+\sum_{j=1}^{p}\phi_j y_{t-j}+\varepsilon_t.
$$

Fit the coefficients by regression on lagged rows. Ridge can stabilise the fit when neighbouring columns are similar. Suppose a fitted first-order model has intercept four and coefficient one half. Starting at eighteen, its next forecast is thirteen. Substituting thirteen as the next input gives a two-step forecast of $10.5$. This **recursive** method propagates mistakes. A **direct** model instead trains a separate prediction of the value two steps ahead from observations available at the origin.

A **moving-average model** of order $q$, written $\operatorname{MA}(q)$, carries earlier shocks forward. For order one with mean $\mu$ and coefficient $\theta$, write $y_t=\mu+\varepsilon_t+\theta\varepsilon_{t-1}$ with independent, zero-mean shocks of equal variance. An isolated shock affects two consecutive values. The shocks are hidden and must be estimated during fitting. A rolling arithmetic mean simply averages observed values. The similar names can conceal very different inputs.

## Replay the loading decisions

Use origins eight through eleven. At each origin issue a one-step forecast, reveal the outcome and move forward one crossing. This **rolling-origin evaluation** gives four absolute errors $|y_{t+1}-\hat y_{t+1\mid t}|$ per method.

```text
Target          9   10   11   12
Actual         12   16   14   20
Last value     18   12   16   14
Same slot      10   14   12   18
```

The last value misses by six, four, two and six, averaging $4.5$ boxes. The same slot misses by two every time. It wins on average, yet every miss is a shortage. The crew might charge more for unfilled requests than for leftovers and select a different packing rule.

```check
question: 'Suppose all four day-three forecasts must be fixed at origin 8. What is the mean absolute error of carrying the last observed count forward for all four?'
choices:
  - '4.5 boxes'
  - '3.5 boxes'
  - '2 boxes'
answer: 1
explanation: 'Four predictions of 18 give errors 6, 2, 4 and 2. Their sum is 14. The rolling last-value method gives 4.5 and the same-slot method gives 2.'
```

With more days, repeat the fitting schedule the service will use. An expanding history retains all earlier trips. A fixed window drops older trips to adapt to changing demand. Choose the window and lags on earlier validation origins, then reserve later dates for a final comparison. A neural forecaster can share patterns across many routes and predict several horizons together. It still needs the same departure clock, honest information cutoff and simple baselines to establish what it adds.
