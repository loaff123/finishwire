# FinishWire technical note

## What a second bag changes

At 62 with three darts and 4 mm drift, the selected point (−84,84) is exactly on a wire. The S12 label breaks the tie clockwise. Moving 4 mm down puts more throws in S9 than S12. Each S9 branch goes on to a fresh decision at 53. All percentages below are **model calculations on simulated throws**.

|Policy fitted once|First aim in mm|Worst on 256|No drift on 256|Worst on fresh 512|
|---|---|---:|---:|---:|
|Robust|−84,84|5.71%|6.69%|3.82%|
|Nominal|−92,76|4.77%|7.57%|3.58%|
|Centres|−61,−83|4.49%|5.19%|4.11%|

A specific practice problem motivated this test. [PDC's double-one analysis](https://www.pdc.tv/news/2025/may/01/stats-analysis-dreaded-double-one) describes the choice between the middle of D1 and the outside wire. A miss off the board leaves another attempt, while S1 ends the visit. Run `node cli.mjs --double-one`. In the worst first shift, 4 mm down, 102 of 256 simulated throws miss, 78 land in S1 and 21 finish. A robust centre and a robust grid choice tie here. The [PDC scoring rules](https://matchcentre.pdc.tv/play-darts/rules-of-darts) define the double finish. Match strategy [research at Imperial](https://www.imperial.ac.uk/business-school/ib-knowledge/strategy-leadership/how-use-analytics-play-darts-pro/) includes opponent decisions. This tool isolates sensitivity within one visit, with a separate throw set to reveal overfitting. No claim of new sports theory or increased match wins.

## Model and implementation

The ideal geometry follows [Haugh and Wang, appendix A](https://www.degruyterbrill.com/document/doi/10.1515/jqas-2023-0084/downloadAsset/suppl/j_jqas-2023-0084_suppl_001.pdf). From the centre outwards the cutoffs in mm are 6.35, 15.9, 99, 107, 162, 170. A hit at a cutoff goes to the outer region except that 170 counts as double. Clockwise angular ties assume zero wire width. Actual boards and wire contacts vary. All positions are integer mm, x right, y up. There are 101 reference aims including the bull and rounded spoke positions at radii 11, 57, 103, 135, 166. The full list appends a 4 mm Cartesian grid in the scoring disk. Its 5,782 entries include the origin twice, hence 5,781 distinct points. Ties take the first listed aim (clockwise from 20, then grid by increasing y and x). Shift ties prefer none, right, left, up, down. If every objective value is zero the example policy takes DB, which can be poor without drift. The interface suppresses that recommendation.

For score s and t darts, store successful sequence counts with denominator N^t. For aim a and drift b, add one term per offset e in the bag. Score the hit at a+b+e.

- Finish by double (including 50) contributes N^(t−1), padding unused draws.
- A bust or exhausted unsuccessful visit contributes zero.
- Otherwise add the next table entry at (s minus hit score, t−1). Misses score zero.

Minimise this sum over shifts before maximising over aims. This order allows adaptation after earlier hits but prevents the shift from seeing the random draw. Induction on t proves optimality because the next bag is unchanged, and a completed visit needs no further decisions. Nominal chooses with a singleton shift set. Centres chooses with the smaller action list. Replaying fixes every decision at every score, including states unseen in training, then recomputes the minimum with the new distribution. A fixed mechanical bias, continuous adversary or correlated errors would require different models.

In engine.mjs each unique shifted position gets a sparse histogram and separate double counts, so S20 and D10 stay distinguishable at zero. With U shifted positions, H occupied score bins per position on average, A aims and D shifts, construction costs O(UN + AD). Each state costs O(UH + AD) for optimisation, plus O(ND) for direct replay of a chosen action. Counts fit in unsigned 32 bits since 512³ = 134,217,728. The worker keeps the last fitted table and validation replay in memory. Only the latest input gets displayed. The CLI and app share this engine. JSON includes all first shifts, branches for one minimising shift, next decisions, and exact numerators. A bust's remaining field is the arithmetic difference before resetting the visit.

## Evidence and limits

[Tibshirani, Price and Taylor (2011), section 3](https://www.medicine.mcgill.ca/epidemiology/hanley/bios601/Likelihood/TibshiraniDartsArticle.pdf) estimated bivariate scatter from two sets of 100 bull throws. The first two presets use their second and first covariance estimates respectively. In order (xx, xy, yy) in mm², the models are (320.5, −154.2, 1530.9), (1820.6, −471.1, 4702.2) and an illustrative (81, 12, 121). No raw player records are used. examples.mjs uses seeded Box–Muller normals, a Cholesky transform and whole-mm rounding. Training seeds are 35100+i. The eight other bags use 90210+100i+j for zero-based i and j. The page uses j=0.

Each policy uses the same training bag, shift budget and visit horizon on one CPU thread. We weight all 507 states equally, including impossible states. Differences are mean worst-case percentage points, robust minus each baseline. Test columns average eight new bags of 512 each with one fixed fit. See [raw comparisons, seeds, extrema and environment](evidence/study.json).

|Pattern and drift|Train vs nominal|Train vs centres|Test vs nominal|Test vs centres|
|---|---:|---:|---:|---:|
|Tall 4 mm|+0.394|+0.613|−0.018|−0.116|
|Wide 6 mm|+0.223|+0.341|−0.024|+0.067|
|Tight 4 mm|+0.975|+0.690|+0.258|−0.251|

The training guarantee follows from nesting the action sets. It does not transfer to unseen throws. Searching thousands of points can exploit accidental clusters. The tests share a fitted policy and dependent scores. These are descriptive checks with no population inference. We have no prospective player study, wire physics validation or physical-phone measurements.

- The independent oracle assigns wedges by projection, tries every raw draw and recursively replays both objectives. It checks 117,649 integer positions and 4,563 policy states over three bags, including the seven impossible three-dart scores below 170 and a perfect 170. It caught (120,−120) incorrectly falling into D15. The regression requires D2.
- The damaged fixture adds one to a validation numerator. The suite requires a rejection. Additional cases cover coordinate limits, duplicate weights, early wins, visits ending in misses and zero-objective ties.
- [Stress run](evidence/stress.txt) on Linux x64, Node 24.22.3, AMD EPYC 9V74. All three policies together took 1.50 s, peak process RSS 52.1 MiB rounded up, on the wide model with 512 offsets, seed 5120 and 7 mm shifts. Timings vary. The budget applies to a single solve.
- Chromium 156 tested local subpath loading, reload, keyboard and touch, both languages, malformed rows, fast changes, undo, axe and JSON replay at widths 1280, 390 and 320. Automated accessibility checks cannot replace user studies. See [reproduction](README.md) and [gates](ACCEPTANCE.md).

Original program, docs, generated samples and board graphic under MIT. Only factual parameters and scoring conventions were used. Playwright and playwright-core (Apache-2.0), axe-core (MPL-2.0) and optional macOS fsevents (MIT) are development dependencies. They and the separate Chromium executable are excluded from the site and source archives.
