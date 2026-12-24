---
slug: evaluation-pitfalls
title: "Leakage and other evaluation pitfalls"
summary: "Audit prediction times, split boundaries and changes in the population before trusting a test score."
estimated_minutes: 20
prerequisites: [hyperparameter-search, class-imbalance]
problems: []
notation: [ml-covariate-shift]
---

A public library wants to predict which held books will go uncollected. At noon on the day a book reaches the collection shelf, staff can send a reminder. An analyst joins the reservations table to the current catalogue, randomly splits the rows and reports 98 percent accuracy. Before anyone schedules a reminder, ask the analyst to reconstruct exactly what the system could have known at noon on one particular day.

## Write the prediction contract

Choose one observation per reservation ready for collection by noon. The target equals one if the patron fails to collect the book within seven days of that noon. The system serves future reservations at the same branches, including repeat patrons. A useful evaluation should measure performance on that population with the same deadline and feature availability.

The following history belongs to a book placed on the shelf on Monday. The database is queried weeks later to build a training example.

| Event | When it happened | When the model could read it |
| --- | --- | --- |
| Patron chose a branch | Friday morning | Friday morning |
| Book reached the shelf | Monday 10 am | Monday 10.05 am |
| Patron entered the branch | Monday 11 am | Monday 6 pm |
| Hold expired | Following Monday at noon | Following Monday at noon |

The branch and arrival record can be used. The entry event happened before prediction but reached the system after the deadline. The expiration flag supplies the answer itself. A current catalogue status may incorporate that flag even if the analyst removes the obvious expiration column.

**Target leakage** occurs when an input reveals the outcome through a path unavailable to the intended prediction. **Temporal leakage** includes any use of information from the future relative to the prediction or training cutoff. A feature can have both defects. Store the time a fact became available and build each row from a snapshot restricted to facts visible by its deadline.

```check
question: 'Which feature can be used at noon under the stated data feed?'
choices:
  - 'The branch selected on Friday'
  - 'The entry event recorded in the evening'
  - 'Whether the hold eventually expired'
answer: 0
explanation: 'The branch was already visible. The entry feed arrives too late even though the visit happened earlier. Expiration reveals the outcome a week later.'
```

## Leave room for the label to mature

Suppose training runs at noon on 1 June. A reservation made ready at noon on 29 May has only three days of follow-up. Marking it uncollected penalises patrons who would arrive on day four. Keeping only the cases already collected would make the recent data artificially positive for collection.

With instantaneous recording of final outcomes, a reservation ready at noon on 25 May completes seven days by the training cutoff. Use only fully observed cohorts and allow extra time for any reporting delay. Recreate the same rule at each historical retraining date. A chronological split of prediction dates can still leak future outcomes if rows immediately before its boundary have labels that mature only after the first evaluation prediction.

## Split at the right unit

One reservation may create several almost identical records when a book moves between shelves. If one copy lands in training and another in testing, the learner can appear to recognise an entirely new case while recalling a duplicate. Build a stable reservation identifier before splitting. Inspect near duplicates too, such as records differing only in punctuation or a refreshed timestamp.

If two copies are independently assigned to training with probability 0.8 and otherwise to testing, the chance of a split pair is $2(0.8)(0.2)=0.32$. Among one hundred such pairs expect thirty-two to straddle the boundary. Even a modest number can dominate performance on a rare outcome.

Whether to group by patron depends on the question. For new patrons, keep entire patrons together. For the stated deployment, a patron may legitimately have earlier training reservations and a later test reservation. Any historical collection rate for that patron must still exclude results unavailable at the later prediction time. Report new and returning patrons separately to see which group benefits.

```check
question: 'For two independently assigned copies with an 80 percent training probability, what is the chance that both go to testing?'
choices:
  - '0.32'
  - '0.04'
  - '0.64'
answer: 1
explanation: 'Both must receive the 0.2 test assignment. A split pair has probability 0.32 and two training assignments have probability 0.64.'
```

## Keep fitted transformations inside each split

The analyst replaces missing travel times with the mean of all available values before splitting. Suppose the two observed training times are ten and twenty minutes and a single test observation is ninety minutes. The correct training mean is fifteen minutes. Including the test observation changes it to forty. Every missing training value now carries information about the future population, even though the analyst never opened the test labels.

Fit imputation, scaling, feature selection and any learned encoding using each training fold alone. Apply the fitted transformation unchanged to its validation rows. If an encoding uses outcome frequencies, build each training row's encoding from other eligible observations so that a rare category cannot reveal its own label. Respect the same time boundaries when constructing those encodings.

## Separate a change in population from leakage

Even a clean historical evaluation can fail to predict future results. Write $\mathbf x$ for the input features and $y$ for the label. Three useful descriptions of **distribution shift** point to different checks.

- In pure **covariate shift**, $p_{\text{train}}(\mathbf x)\ne p_{\text{test}}(\mathbf x)$ while $p(y\mid\mathbf x)$ stays fixed. A new bus route might change which travel distances appear in the data. Compare performance within distance bands and examine whether training covered the new distances.
- In **label shift**, the class proportions change while $p(\mathbf x\mid y)$ stays fixed. Imagine sampling more uncollected holds while drawing the same kinds of examples within each class. Precision can change even at fixed class-conditional error rates.
- In **concept shift**, $p(y\mid\mathbf x)$ changes. Longer opening hours may help patrons with the same recorded schedules collect books. Compare outcomes for similar inputs across periods after the labels mature.

These descriptions can overlap. A change in class proportions alone does not establish that the class-conditional feature distributions stayed fixed. Unlabelled data can reveal a change in the input mix but cannot in general identify a change in the conditional outcome law.

```check
question: 'Travel distances become more common at the long end, while the outcome law given all features stays fixed. Which description follows directly?'
choices:
  - 'Concept shift'
  - 'A test label leaked into training'
  - 'Covariate shift'
answer: 2
explanation: 'The input mix changed with a fixed conditional outcome law. Concept shift requires that law to change. No observation here establishes a leak.'
```

## Protect the final measurement

Repeatedly choosing features after looking at the same validation errors gradually fits the validation set. Use a separate test period once the pipeline is fixed. If those test errors guide another redesign, label that period development data and obtain a fresh evaluation period.

A published benchmark creates another route to contamination. Examples or worked answers can appear in pretraining data long before a team chooses its final test. Check source dates, compare exact and near matches and record what cannot be audited. A newly collected set from a later period gives independent evidence when training provenance is incomplete.

Finally, a model predicting missed collections under the old policy cannot by itself tell staff which patrons would respond to a reminder. Sending reminders changes the outcome being measured. Keep a record of the intervention and evaluate its effect separately, for example with a randomised comparison among eligible reservations. That distinction turns a promising offline score into a testable decision about the service.
