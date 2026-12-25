---
slug: nearest-neighbours
title: "k-nearest neighbours and the curse of dimensionality"
summary: "Predict from nearby examples, choose a distance and diagnose when neighbourhoods lose meaning."
estimated_minutes: 20
prerequisites: [softmax-regression, mathematics-for-machine-learning/norms-and-distances]
problems: [cosine-similarity-matrix, knn-predict]
labs: [decision-boundary]
notation: [ml-knn-neighbourhood, norm-l2, dot-product]
---

A bicycle repair cooperative has records of diagnosed faults along with measurements from each bike. For a new bike, it could find the previous bikes with the most similar measurements and see which fault was most frequent among them. This is an instance-based approach. The model retains its training examples and does most of its work when a new query arrives.

## Pick the neighbourhood before voting

Write $\mathbf x$ for the query and $\mathbf x_i$ for training point $i$. Choose a distance and compute it from the query to every training point. For a neighbourhood size $k$ between one and the number of stored rows, $\mathcal N_k(\mathbf x)$ is the set of indices of the $k$ closest training examples. Classification selects the label with the most votes inside this set. Regression can instead average the numerical targets of the same neighbours.

Start with squared Euclidean distance $\|\mathbf x-\mathbf x_i\|_2^2$, which sums squared coordinate differences. Squaring preserves the ranking of Euclidean distances because distances are nonnegative. It saves a square root when you only need the order. In a weighted vote based on inverse distance, use the distance itself if that is the weighting rule you intend.

Try a query at $(1,0)$ and the four examples below. Use training row order to break ties when selecting neighbours. If class vote counts tie, choose the smaller class label. These are separate rules. The first determines which rows get to vote. The second chooses a label after the votes are counted.

| Row | Coordinates | Fault code | Squared distance |
| --- | --- | ---: | ---: |
| 1 | $(0,0)$ | 4 | 1 |
| 2 | $(2,0)$ | 8 | 1 |
| 3 | $(0,3)$ | 4 | 10 |
| 4 | $(3,1)$ | 8 | 5 |

At $k=1$, row one wins the distance tie and predicts fault code 4. At $k=2$, rows one and two split the vote, so the label rule again chooses 4. At $k=3$, row four joins, giving two votes to 8 and one to 4. If those three rows instead carried repair times $12$, $18$ and $24$ minutes in neighbour order, the regression estimate would be $18$ minutes.

```check
question: 'Keep the points above fixed, but change row one to label 9 and row two to label 1. Which label wins at $k=1$?'
choices: ['1', '9', '8']
answer: 1
explanation: 'The first row is selected at the tied distance, so its label 9 is the only vote. Label 1 would win if both rows were selected and their votes tied. Row four, which has label 8, is farther away.'
```

## Choose a distance that matches the measurements

Suppose two features are a measurement in grams and a measurement in millimetres. Changing grams to kilograms divides all numerical gaps on that axis by one thousand and can reorder the nearest examples. For raw measurements on unrelated scales, try subtracting each training mean and dividing by its training standard deviation, with constant coordinates ignored. Apply these same fitted values to the validation rows and to every query. Fitting scales on the full dataset would let test measurements affect which rows are selected.

For instance, compare two candidate bikes that differ from a query by $(30,1)$ and $(10,4)$ in those units. Their raw squared distances are $901$ and $116$, so the second wins. If the training scale is twenty grams and one millimetre, the scaled squared distances become $3.25$ and $16.25$. The first wins. The scale choice gives the measurement in millimetres more influence when that measurement varies less across the examples. An important feature might deserve extra weight even after standardisation, and a noisy feature might deserve less. Check such choices against held-out queries, with the distance transformation fitted using the same training split as the stored cases.

Euclidean distance reacts to both a vector's orientation and its magnitude. Cosine similarity measures alignment for nonzero vectors. For nonzero vectors $\mathbf{u}$ and $\mathbf{v}$, it is $\frac{\mathbf{u}\cdot\mathbf{v}}{\|\mathbf{u}\|_2\|\mathbf{v}\|_2}$, the dot product divided by the product of their lengths. A larger cosine means a closer match under this rule. From query $(1,0)$, candidate $(8,0)$ has Euclidean distance seven and cosine one, whereas $(1,1)$ has Euclidean distance one and cosine $1/\sqrt{2}$. Euclidean picks $(1,1)$ and cosine picks $(8,0)$. When the magnitude describes an important aspect of the bike, dropping that information changes the task. If you use cosine with possible zero vectors, decide how to handle them explicitly because the formula divides by their lengths.

```check
question: 'You compare a query with a candidate by cosine similarity. What does multiplying the nonzero candidate by a positive constant do?'
choices: ['Increases its similarity.', 'Leaves its similarity fixed.', 'Reverses its similarity.']
answer: 1
explanation: 'The dot product and the candidate length gain the same positive factor, which cancels. Orientation stays fixed. A negative scaling would reverse the direction.'
```

## Tune how much of the neighbourhood matters

Small $k$ gives a flexible boundary. One unusual training label can change many nearby predictions. Larger $k$ smooths over these local changes. Too large a neighbourhood can instead mix points from distinct groups and make the most common class dominate. Try several values against a validation metric that matches the intended use. View the same examples at $k=1$, then at a larger $k$, and mark where the two predictions differ. Those locations show where a change in the influence of distant rows affects the boundary.

All neighbours above get one vote each. Weighted voting allows a close example to carry more influence. If the distances are $0.1$, $1$ and $1.5$ with labels 7, 9 and 9 respectively, ordinary voting picks 9. Inverse-distance weights give label 7 a weight of $10$ and label 9 a total of about $1.67$, so the weighted vote picks 7. When a distance is zero, inverse distance is undefined. One policy is to limit the vote to the exact matches within the selected neighbours and give them equal weight. Another is to choose a small positive offset for every distance and tune it on validation data.

## See what changes in many dimensions

Imagine coordinates that are independent fair bits, and fix one query. In each coordinate a random example mismatches with probability $1/2$. The squared Euclidean distance is the count of mismatches. With $d$ coordinates the mean distance squared is $d/2$ and its standard deviation is $\sqrt d/2$. The standard deviation relative to the mean is $1/\sqrt d$. It falls from one half at $d=4$ to one twentieth at $d=400$. Relative gaps among distances to randomly drawn examples can become small.

The example explains one reason why adding many irrelevant coordinates can swamp a meaningful match. Real measurements can depend on one another, reducing the number of directions in which points vary independently. One diagnostic is to compare the distances to the first and tenth neighbours across a validation batch. When they are consistently close, inspect whether their labels agree before relying on a small neighbourhood. Images and text can have structure that an embedding brings into a more useful geometry. Even then, choose representations and distances by checking which neighbours they retrieve for held-out queries. A representation trained on similar tasks may put items with related meanings close together even when their raw inputs differ.

Brute-force search over $n$ examples in $d$ dimensions costs $O(nd)$ work per query to compute distances, plus the work of selecting $k$ rows. Tree indexes can help in low dimensions but may search many branches as dimensions grow. Approximate indexes trade exact retrieval for latency. Compare neighbour recall against brute force on a small sample, and also measure the downstream prediction quality because recovering every exact neighbour is sometimes unnecessary.

```check
question: 'In the fair-bit example, what happens to the standard deviation divided by mean squared distance when $d$ goes from $25$ to $100$?'
choices: ['It doubles.', 'It is halved.', 'It stays fixed.']
answer: 1
explanation: 'The ratio is $1/\sqrt d$. It falls from $1/5$ to $1/10$ even though the absolute standard deviation increases.'
```

```lab
key: decision-boundary
```
