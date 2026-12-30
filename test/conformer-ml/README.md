# Reproduce the 0.10.2 conformer experiment

The [3D guide](../../3D.md) covers embedding the editor. These optional tools run offline. The production worker has no Python or ONNX Runtime dependency. Use a separate copy of the repository for retraining because the commands below regenerate files in `data/conformers/`.

## Inputs

The [processed COD archive](https://github.com/dkoes/conformer_analysis) contains molecular SDFs derived from the [Crystallography Open Database](https://www.crystallography.net/cod/). We used archive order. The original COD numbers, paper DOIs and InChIKey connectivity blocks are in the validation package. Individual paper references are also in the comparison CSV. The experimental positions come from the SDFs. We did not independently refine the diffraction measurements.

The validation package contains `previous.json` with metadata for 650 earlier cases, `training.jsonl.gz` with their candidate Molfiles, MMFF94 energies and measured RMSDs, `torsions.json` and `torsions.sdf` with 1,974 separate reference structures, `panel.json` and `references.sdf` with 5,000 held-out structures, and `audit/` with another 100. The two JSON files named `torsions.json` serve different purposes. The one in the experiment directory lists crystal metadata, and the one under `data/conformers/` is the compiled cost table.

Run commands from the Chemica root. Set `D` to an independent working directory containing those inputs. The original training capture can also be recreated with `python3 test/conformer-ml/training.py ../output "$D"` when the 0.10.0 and 0.10.1 local validation directories are present. Keep the original inputs and frozen results intact.

```sh
npm ci
python3 -m pip install -r test/conformer-ml/requirements.txt
python3 -m playwright install chromium
```

For optional reselection download two ranges of [cod.tgz](https://bits.csb.pitt.edu/files/cod.tgz) in the exact archive version checked by `select_panel.py`. The script rejects a different SHA-256 digest. Skip these commands when using the supplied SDFs and lists.

```sh
curl -fL -r 25165824-176160767 --max-filesize 150994944 https://bits.csb.pitt.edu/files/cod.tgz -o "$D/cod-24-168.tar"
curl -fL -r 176160768-182452223 --max-filesize 6291456 https://bits.csb.pitt.edu/files/cod.tgz -o "$D/cod-168-174.tar"
python3 test/conformer-ml/select_panel.py "$D"
python3 test/conformer-ml/select_panel.py "$D" --audit
```

## Fit and export

```sh
node test/conformer-ml/torsions.mjs "$D"
node test/conformer-ml/features.mjs "$D"
python3 test/conformer-ml/train.py "$D"
python3 test/conformer-ml/blend.py "$D"
python3 test/conformer-ml/export.py "$D"
node test/conformer-ml/verify.mjs "$D"
npm run build
npm run test:3d
```

- Each acyclic, nonterminal single bond contributes heavy-atom dihedrals. We fold signs, round to 15° bins and smooth counts using neighboring bins and a pseudocount. Keep environments with at least 24 observations and use the coarser central bond types for sparse four-atom patterns. The resulting 235 tables cover 22,835 measurements across 7,982 axes. The model uses the sum and maximum of the per-axis mean penalties. The generator continues to use OpenChemLib’s own torsion search.
- The same JavaScript code computes 27 candidate descriptors in training and in the worker. These include energy relative to the minimum, internal distances, shape, polar proximity, torsion statistics and deviations from the current ensemble. Only the training labels use crystal RMSDs.
- All 4,695 labeled poses from 650 molecules participate in cross-validation reporting. Only the 614 molecules with multiple poses contribute training pairs, totaling 4,659 poses. Five folds group by lowercase DOI. Among 12 configurations, select the smallest mean error of the first suggestion. The selected XGBoost model uses pairwise ranking, depth 3, 36 trees and 532 nodes. Pair relevance is `max(0, 30 − round(10 × RMSD))`. This helps learn an ordering within each molecule.
- On out-of-fold scores, select heuristic and diversity weights by minimizing mean first RMSD plus half the mean best-of-three RMSD. The resulting score is `tree score − 0.05 × (relative energy + 1.5 × mean distance − 0.75 × radius)`. After the first choice, add three times the smallest shape distance to a previously chosen candidate. Hyperparameters were chosen on these folds. Report final performance on the separate evaluation panels.
- Export the booster as an [ONNX tree ensemble](https://onnx.ai/onnx/operators/onnx_aionnxml_TreeEnsembleRegressor.html) and compile the one supported operator from that file to compact float32 tables. Check all 4,695 scores against XGBoost and ONNX Runtime, then check the JS scorer and all four dataset splits with `verify.mjs`. The browser runs the compiled tables directly.

## Repeat generation and validation

Use a clean directory without cached `samples`, `orders`, `scores` or `browser` files. The scripts resume after interruption. They do not overwrite existing predictions. Choose a worker count appropriate for available memory and CPU.

```sh
python3 test/conformer-ml/inputs.py "$D"
node test/conformer-ml/sample.mjs "$D" 4
node test/conformer-ml/rank.mjs "$D"
python3 test/conformer-ml/score.py "$D"
python3 test/conformer-ml/summarize.py "$D"
python3 test/conformer-ml/browser.py "$D"
python3 test/conformer-ml/browser.py "$D/audit" --audit
python3 test/conformer-ml/audit.py "$D/audit"
```

A fresh run uses the shipped stereochemistry guard with both budgets. Results are in `original/`. Independent searches can return different poses even with fixed seeds. `baseline.mjs "$D" /path/to/0.10.1 --shared` runs the original final selection on the recorded candidate streams to check the comparison. Without `--shared` it measures repeatability on 40 separate searches.

The archived run started before the stereo fix. `recheck.mjs` selected every possible pseudo-parity case from the drawings alone. We reran `sample.mjs`, `rank.mjs` and `score.py` in the resulting `post/` folder. For the cases that exceeded the first mapping limit, `rescore/` contains the original samples with expanded atom mapping in the independent verifier. The original and final tables in the archive can be recomputed directly from the saved streams, orders and scores.

```sh
python3 test/conformer-ml/summarize.py "$D"
python3 test/conformer-ml/summarize.py "$D" --replay
python3 test/conformer-ml/audit.py "$D/audit"
python3 test/conformer-ml/report.py "$D"
```

The first command uses the frozen ranking experiment. The second substitutes the 271 post-fix runs for the current version only. The baseline always uses the original candidate prefixes. The final two commands recreate the independent browser check and the offline interactive report. See [the validation report](../conformers-0.10.2.md) for denominators, uncertainty and domain limits.
