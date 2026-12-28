// HF ⇌ H+ + F− and BH+ ⇌ H+ + B both have [deprotonated]/[protonated] = 10^(pH-pKa).
// Work in log10 space so even very small neutral fractions give a finite logD.
export function atPH(model, pH) {
  if (typeof pH !== 'number' || !Number.isFinite(pH) || pH < 0 || pH > 14) {
    throw new RangeError('pH must be a number from 0 to 14.');
  }
  const weights = model.forms.map((form) => form.steps * pH - form.offset);
  const max = Math.max(...weights);
  const logZ = max + Math.log10(weights.reduce((n, v) => n + 10 ** (v - max), 0));
  const chargeFractions = {};
  const siteFractions = model.sites.map(() => 0);
  let meanCharge = 0;
  let logD = null;
  const fractions = weights.map((w, i) => {
    const { charge, protonated, unionized } = model.forms[i];
    const f = 10 ** (w - logZ);
    chargeFractions[charge] = (chargeFractions[charge] || 0) + f;
    meanCharge += charge * f;
    if (unionized && model.logP !== null) logD = model.logP + w - logZ;
    protonated.forEach((n, k) => { siteFractions[k] += f * n; });
    return f;
  });
  const neutralFraction = logD === null ? null : 10 ** (logD - model.logP);
  const logDWarning = neutralFraction !== null && neutralFraction < 0.01
    ? 'Less than 1% is uncharged. Predicted logD can be much too low because the model ignores partitioning of charged forms.'
    : null;
  return { pH, neutralFraction, logDWarning, fractions, chargeFractions, siteFractions, meanCharge, logD, dominant: weights.indexOf(max) };
}

export function curve(model) {
  return Array.from({ length: 141 }, (_, i) => {
    const { pH, meanCharge, chargeFractions, logD, neutralFraction, logDWarning } = atPH(model, i / 10);
    return { pH, meanCharge, chargeFractions, logD, neutralFraction, logDWarning };
  });
}
