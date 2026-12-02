/**
 * Shared client-side Differential Privacy & Renyi DP (RDP) accounting helpers.
 * Mirrors backend Mironov sub-sampled Gaussian RDP accounting in evaluator.py.
 */

export function computeAnalyticalEpsilon(rounds, noiseMultiplier, clientFraction = 1.0, delta = 1e-5) {
  const r = Math.max(1, Number(rounds) || 1);
  const sigma = Math.max(0.05, Number(noiseMultiplier) || 0.05);
  const q = Math.min(1.0, Math.max(0.1, Number(clientFraction) || 1.0));
  return Number(((q * Math.sqrt(2.0 * r * Math.log(1.25 / delta))) / sigma).toFixed(2));
}

function logGammaInt(n) {
  let acc = 0.0;
  for (let i = 2; i <= n; i += 1) {
    acc += Math.log(i);
  }
  return acc;
}

export function computeRdpEpsilon(rounds, clientFraction = 1.0, noiseMultiplier = 0.5, delta = 1e-5) {
  const r = Math.max(1, Number(rounds) || 1);
  const sigma = Math.max(0.05, Number(noiseMultiplier) || 0.05);
  const q = Math.min(1.0, Math.max(0.01, Number(clientFraction) || 1.0));

  let bestEps = Infinity;
  let bestAlpha = null;

  for (let alpha = 2; alpha <= 64; alpha += 1) {
    let rdpSingle = 0.0;
    if (q >= 0.9999) {
      rdpSingle = alpha / (2.0 * sigma * sigma);
    } else {
      const logQ = Math.log(q);
      const log1MinusQ = Math.log(1.0 - q);
      const logTerms = [];
      const logAlphaFact = logGammaInt(alpha);

      for (let k = 0; k <= alpha; k += 1) {
        const logBinom = logAlphaFact - logGammaInt(k) - logGammaInt(alpha - k);
        const logTerm =
          logBinom +
          k * logQ +
          (alpha - k) * log1MinusQ +
          (k * (k - 1)) / (2.0 * sigma * sigma);
        logTerms.push(logTerm);
      }
      const maxLog = Math.max(...logTerms);
      let sumExp = 0.0;
      for (let i = 0; i < logTerms.length; i += 1) {
        sumExp += Math.exp(logTerms[i] - maxLog);
      }
      rdpSingle = (maxLog + Math.log(sumExp)) / (alpha - 1);
    }

    const rdpTotal = r * rdpSingle;
    const epsCandidate = rdpTotal + Math.log(1.0 / delta) / (alpha - 1);
    if (epsCandidate < bestEps) {
      bestEps = epsCandidate;
      bestAlpha = alpha;
    }
  }

  return {
    rdpEpsilon: Number(bestEps.toFixed(2)),
    optimalAlpha: bestAlpha,
  };
}
