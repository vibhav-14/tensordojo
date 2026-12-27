A model should predict house prices from `latitude` and `longitude`. Floating-point values are not a good way to represent them, because being further north does not make a house steadily cheaper. Buckets are a big improvement: the model learns a separate weight for each bucket.

Real-world locations, however, exist in two dimensions. Therefore, you should represent location as a two-dimensional **feature cross**: you cross the latitude buckets with the longitude buckets to create a grid of cells. The model will learn separate weights for each of the cells.

Create the buckets and the cross, find the best weights, and predict.

## Formula

The bucket boundaries of one coordinate are

$$t,\; t + r,\; t + 2r,\; \dots \quad \text{as long as they are less than } T$$

where $r$ is the resolution. $t$ and $T$ are the smallest and largest **training** value of that coordinate, with the decimals cut off: 33.7 becomes 33, and $-118.7$ becomes $-118$. The bucket of a value is the number of boundaries that are less than or equal to it.

The model is linear in the one-hot vector of cells, so its prediction for a location is simply the weight $w_c$ of its cell $c$. The best weights minimise the squared loss on the training set:

$$\sum_i \left(w_{c(i)} - y_i\right)^2$$

## Input

- `train_locations`, `train_labels`: the training set. Each location is `[latitude, longitude]`.
- `test_locations`: the locations to predict.
- `resolution`: $r$, in degrees.

## Output

A list with the prediction for each test location.

## Rules

1. The boundaries come from the training set only. Test locations can lie outside its range, and the same bucket rule applies to them.
2. A cell without training examples learns nothing. Predict the mean of all training labels there.

## Examples

```text
train_locations = [[33.2, -118.4], [33.9, -118.9], [35.5, -120.6]]
train_labels = [10, 14, 39]
test_locations = [[33.5, -118.1], [33.5, -120.3]]
resolution = 1
Output: [12.0, 21.0]
```

The latitude boundaries are 33 and 34, and the longitude boundaries are $-120$ and $-119$. The first test location shares its cell with the first two training locations, so it gets $(10 + 14)/2$. The second one is in an empty cell and gets the overall mean 21.

```text
train_locations = [[10.2, 10.3], [10.8, 10.3], [11.4, 11.9]]
train_labels = [1, 5, 9]
test_locations = [[10.6, 10.1]]
resolution = 0.5
Output: [5.0]
```

With a resolution of 0.5 the boundaries are 10 and 10.5 on both axes. The two training locations below 11 are now in different cells, and the test location is in the cell of the second.

## Constraints

- 1 to 2,000 training locations and 1 to 2,000 test locations.
- Latitudes are between $-90$ and 90, longitudes between $-180$ and 180.
- The resolution is 2, 1, 0.5, 0.25 or 0.125.
- If all training values of a coordinate have the same whole part, there are no boundaries, and the coordinate has a single bucket.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Machine Learning Education · [Representation with a Feature Cross](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/cc/exercises/representation_with_a_feature_cross.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2020 Google LLC. The explanation, the buckets and the feature cross are Google's. Google trains the weights step by step, hashes the cells and adds a bias. TensorDojo asks for the exact best weight of each cell, without hashing or bias. Rule 2, the examples and the tests are new.
