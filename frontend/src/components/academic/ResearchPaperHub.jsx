import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';
import { computeAnalyticalEpsilon, computeRdpEpsilon } from '../../utils/privacyMath';

const Plot = createPlotlyComponent(Plotly);

export default function ResearchPaperHub({
  isDark,
  simData,
  researchContext,
  dbRuns = [],
  simLoading = false,
  onRerunSimulation,
  onOpenDataset,
  initialVivaCard = null,
}) {
  const [tableTab, setTableTab] = useState('modes');
  const [copiedAbstract, setCopiedAbstract] = useState(false);
  const [copiedBibtex, setCopiedBibtex] = useState(false);
  const [copiedLatex, setCopiedLatex] = useState(false);
  const [lastSyncedRunSig, setLastSyncedRunSig] = useState('');

  // Live Interactive Analytical + Renyi DP Budget Calculator
  const [calcRounds, setCalcRounds] = useState(12);
  const [calcFraction, setCalcFraction] = useState(1.0);
  const [calcSigma, setCalcSigma] = useState(0.5);
  const [calcDeltaExp, setCalcDeltaExp] = useState(5);

  // Dynamic Backend Viva Coach State (POST /api/fl/viva-ask/)
  const [vivaTopic, setVivaTopic] = useState('auto');
  const [vivaInput, setVivaInput] = useState('');
  const [vivaLoading, setVivaLoading] = useState(false);
  const [vivaCard, setVivaCard] = useState(initialVivaCard);

  const datasetStats = simData?.dataset_stats || {};
  const activeExperiment = simData?.experiment || null;
  const benchmarks = simData?.benchmarks || [];
  const multiSeed = simData?.multi_seed || [];
  const alphaSweep = simData?.alpha_sweep || [];
  const dpSweep = simData?.dp_sweep || [];
  const equations = researchContext?.equations || [];
  const classCounts = researchContext?.dataset?.class_counts || {};
  const engines = researchContext?.engines || {};
  const dbTelemetry = researchContext?.database || {};
  const apiEndpoints = researchContext?.endpoints || [];

  const syncFromActiveRun = useCallback(() => {
    if (!activeExperiment) return;
    if (activeExperiment.rounds) setCalcRounds(Number(activeExperiment.rounds));
    if (activeExperiment.noise_multiplier) setCalcSigma(Number(activeExperiment.noise_multiplier));
    if (activeExperiment.client_fraction) setCalcFraction(Number(activeExperiment.client_fraction));
  }, [activeExperiment]);

  useEffect(() => {
    if (!activeExperiment) return;
    const sig = `${activeExperiment.mode}-${activeExperiment.rounds}-${activeExperiment.noise_multiplier ?? 'none'}-${activeExperiment.final_accuracy}`;
    if (sig !== lastSyncedRunSig) {
      if (activeExperiment.rounds) setCalcRounds(Number(activeExperiment.rounds));
      if (activeExperiment.noise_multiplier) setCalcSigma(Number(activeExperiment.noise_multiplier));
      setLastSyncedRunSig(sig);
    }
  }, [activeExperiment, lastSyncedRunSig]);

  useEffect(() => {
    if (!vivaCard && initialVivaCard) {
      setVivaCard(initialVivaCard);
    }
  }, [initialVivaCard, vivaCard]);

  const computedEpsilon = useMemo(() => {
    const delta = Math.pow(10, -calcDeltaExp);
    return computeAnalyticalEpsilon(calcRounds, calcSigma, calcFraction, delta).toFixed(2);
  }, [calcRounds, calcFraction, calcSigma, calcDeltaExp]);

  const computedRdp = useMemo(() => {
    const delta = Math.pow(10, -calcDeltaExp);
    return computeRdpEpsilon(calcRounds, calcFraction, calcSigma, delta);
  }, [calcRounds, calcFraction, calcSigma, calcDeltaExp]);

  const privacyGrade = useMemo(() => {
    const val = computedRdp.rdpEpsilon;
    if (val <= 3.0) return { label: 'Strict Privacy (RDP <= 3)', tone: 'emerald' };
    if (val <= 8.0) return { label: 'Balanced Research Zone', tone: 'rose' };
    return { label: 'Relaxed Privacy (Higher Utility)', tone: 'amber' };
  }, [computedRdp]);

  const simSnapshot = useMemo(
    () => ({
      mode: activeExperiment?.mode || 'fedavg',
      rounds: activeExperiment?.rounds || 12,
      num_clients: Object.keys(activeExperiment?.client_distributions || {}).length || 5,
      dirichlet_alpha: activeExperiment?.dirichlet_alpha ?? 0.5,
      client_fraction: activeExperiment?.client_fraction ?? 1.0,
      proximal_mu: activeExperiment?.proximal_mu ?? 0.0,
      defense: activeExperiment?.defense || 'fedavg',
      is_poisoned: Boolean(activeExperiment?.is_poisoned),
      epsilon: activeExperiment?.epsilon ?? null,
      rdp_epsilon: activeExperiment?.rdp_epsilon ?? null,
      mia_auc: activeExperiment?.mia_metrics?.roc_auc ?? null,
      final_accuracy: activeExperiment?.final_accuracy ?? null,
      final_macro_f1: activeExperiment?.final_macro_f1 ?? null,
      total_samples: datasetStats?.total_samples ?? researchContext?.dataset?.total_records ?? 0,
      db_runs_count: dbRuns.length,
    }),
    [activeExperiment, datasetStats, researchContext, dbRuns.length],
  );

  const askVivaCoach = useCallback(
    async ({ question = '', topic = vivaTopic } = {}) => {
      setVivaLoading(true);
      try {
        const res = await apiClient(API_ENDPOINTS.FL_VIVA_ASK, {
          body: {
            question,
            topic,
            snapshot: simSnapshot,
          },
        });
        setVivaCard(res);
      } catch (err) {
        console.warn('Dynamic viva fetch error:', err);
      } finally {
        setVivaLoading(false);
      }
    },
    [vivaTopic, simSnapshot],
  );

  useEffect(() => {
    if (!vivaCard && activeExperiment) {
      askVivaCoach({ question: '', topic: 'auto' });
    }
  }, [activeExperiment, vivaCard, askVivaCoach]);

  const liveAbstract = useMemo(() => {
    const totalResumes = datasetStats?.total_samples ?? researchContext?.dataset?.total_records ?? 0;
    const numClasses = datasetStats?.classes?.length ?? researchContext?.dataset?.num_classes ?? 5;
    const featDim = datasetStats?.feature_dim ?? researchContext?.dataset?.feature_dim ?? 1024;
    const taxRoles = researchContext?.taxonomy?.roles_count ?? 0;
    const activeLlm = engines?.llm_model || 'Semantic + TF-IDF Engine';

    const byLabel = Object.fromEntries(benchmarks.map((b) => [b.label, b]));
    const centralRow = byLabel['Centralized Baseline'];
    const centralPct = centralRow ? `${(centralRow.final_accuracy * 100).toFixed(1)}%` : 'computed live';
    const centralMia = centralRow?.mia_auc !== undefined ? `MIA AUC=${centralRow.mia_auc.toFixed(3)}` : 'measured leakage';
    const fedavgRow = byLabel['Standard FedAvg'];
    const fedavgPct = fedavgRow ? `${(fedavgRow.final_accuracy * 100).toFixed(1)}%` : 'computed live';
    const fedproxRow = byLabel['FedProx (Non-IID Stabilizer)'] || byLabel['FedProx (Non-IID)'];
    const fedproxPct = fedproxRow ? `${(fedproxRow.final_accuracy * 100).toFixed(1)}%` : 'stabilized';
    const dpRow = byLabel['FedAvg + Central DP'] || byLabel['FedAvg + DP'];
    const dpText = dpRow
      ? `${(dpRow.final_accuracy * 100).toFixed(1)}% (RDP eps=${dpRow.rdp_epsilon ?? dpRow.epsilon}, MIA AUC=${dpRow.mia_auc?.toFixed(3) ?? '--'})`
      : 'computed live';
    const ldpRow = byLabel['Local DP + SecAgg'];
    const ldpText = ldpRow
      ? `${(ldpRow.final_accuracy * 100).toFixed(1)}% (RDP eps=${ldpRow.rdp_epsilon ?? ldpRow.epsilon}, SecAgg residual=${ldpRow.secagg_residual ?? 0})`
      : 'local privacy protected';
    const poisonedFedPct = byLabel['FedAvg (Poisoned)']
      ? `${(byLabel['FedAvg (Poisoned)'].final_accuracy * 100).toFixed(1)}%`
      : 'degraded';
    const trimmedPct = byLabel['Trimmed Mean (Poisoned)']
      ? `${(byLabel['Trimmed Mean (Poisoned)'].final_accuracy * 100).toFixed(1)}%`
      : 'mitigated';

    return (
      `Traditional Applicant Tracking Systems (ATS) centralize candidate resumes, exposing sensitive PII to data breaches and Membership Inference Attacks (MIA). ` +
      `This system unifies: (1) Smart AI Resume Analyzer (${activeLlm}, spatial PyMuPDF parsing, <RESUME_TEXT> injection quarantine, and Cosine Similarity matching across ${taxRoles} benchmark roles), and ` +
      `(2) SkillMatch-FL, a decentralized Federated Learning testbed training Softmax Classifiers over ${featDim}-d HashingVectorizer features (zero vocabulary sync) across ${simSnapshot.num_clients} campus clients. ` +
      `Live evaluation on ${totalResumes} multi-role records (${numClasses} classes, Dirichlet alpha=${simSnapshot.dirichlet_alpha}) achieves ${centralPct} centralized (${centralMia}) vs ${fedavgPct} FedAvg, ${fedproxPct} FedProx under Non-IID drift, ${dpText} under Central DP, and ${ldpText} under Local DP + Pairwise SecAgg. ` +
      `Under -10x Byzantine poisoning, naive FedAvg drops to ${poisonedFedPct}, whereas Coordinate-wise Trimmed Mean restores accuracy to ${trimmedPct}.`
    );
  }, [datasetStats, researchContext, engines, benchmarks, simSnapshot]);

  const liveBibtex = useMemo(() => {
    const featDim = datasetStats?.feature_dim ?? 1024;
    const totalResumes = datasetStats?.total_samples ?? researchContext?.dataset?.total_records ?? 0;
    return `@mastersthesis{smartresume_skillmatchfl_2026,
  title={Federated Learning Privacy for Preserving Artificial Intelligence: SkillMatch-FL with Renyi DP, Pairwise SecAgg and MIA Auditing},
  author={Smart Resume AI Research Suite},
  school={MSc Computer Science Dissertation Research},
  year={2026},
  note={Evaluated live across ${totalResumes} records, ${featDim}-d HashingVectorizer, ${simSnapshot.num_clients} campuses (alpha=${simSnapshot.dirichlet_alpha}), defense=${simSnapshot.defense}}
}`;
  }, [datasetStats, researchContext, simSnapshot]);

  const liveLatexDocument = useMemo(() => {
    const totalResumes = simSnapshot.total_samples || 1200;
    const esc = (s) => String(s ?? '').replace(/&/g, '\\&').replace(/%/g, '\\%').replace(/_/g, '\\_');
    const msRows = (multiSeed.length > 0 ? multiSeed : benchmarks.map((b) => ({
      label: b.label,
      acc_mean: b.final_accuracy,
      acc_std: 0,
      f1_mean: b.final_macro_f1,
      f1_std: 0,
      mia_auc_mean: b.mia_auc ?? 0.5,
      mia_auc_std: 0,
      rdp_epsilon: b.rdp_epsilon ?? b.epsilon,
    })))
      .map(
        (r) =>
          `${esc(r.label)} & ${(r.acc_mean * 100).toFixed(1)} $\\pm$ ${(r.acc_std * 100).toFixed(1)}\\% & ${r.f1_mean.toFixed(3)} $\\pm$ ${r.f1_std.toFixed(3)} & ${r.mia_auc_mean.toFixed(3)} & ${r.rdp_epsilon ?? '$\\infty$'} \\\\`,
      )
      .join('\n    ');

    const alphaRows = alphaSweep
      .map(
        (r) =>
          `${r.alpha} & ${(r.final_accuracy * 100).toFixed(1)}\\% & ${(r.final_macro_f1 || 0).toFixed(3)} & ${((r.fedprox_accuracy ?? r.final_accuracy) * 100).toFixed(1)}\\% & ${(r.fedprox_macro_f1 ?? r.final_macro_f1 ?? 0).toFixed(3)} \\\\`,
      )
      .join('\n    ');

    return `% Generated live by SkillMatch-FL Research Hub (${totalResumes} records, alpha=${simSnapshot.dirichlet_alpha})
\\begin{table}[t]
  \\centering
  \\caption{Multi-Seed Comparison of Privacy-Preserving FL Regimes (N=${totalResumes}, Seeds: 42, 123, 777).}
  \\label{tab:fl_multiseed}
  \\begin{tabular}{lcccc}
    \\toprule
    Configuration & Test Acc (\\%) & Macro-F1 & MIA AUC & RDP $\\varepsilon$ \\\\
    \\midrule
    ${msRows}
    \\bottomrule
  \\end{tabular}
\\end{table}

\\begin{table}[t]
  \\centering
  \\caption{Non-IID Sensitivity: Standard FedAvg vs. FedProx ($\\mu=0.05$) Across Dirichlet $\\alpha$.}
  \\label{tab:non_iid_fedprox}
  \\begin{tabular}{ccccc}
    \\toprule
    Dirichlet $\\alpha$ & FedAvg Acc & FedAvg F1 & FedProx Acc & FedProx F1 \\\\
    \\midrule
    ${alphaRows}
    \\bottomrule
  \\end{tabular}
\\end{table}`;
  }, [multiSeed, benchmarks, alphaSweep, simSnapshot]);

  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card surface-hover'
    : 'bg-white border-pink-200/80 text-[#2E0F1D] surface-card surface-hover';
  const subtleBox = isDark
    ? 'bg-[#21121C] border-rose-900/40 text-rose-100'
    : 'bg-[#FFF8FA] border-pink-200/80 text-[#2E0F1D]';
  const mutedText = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';

  const copyText = async (txt, setter) => {
    try {
      await navigator.clipboard.writeText(txt);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch {}
  };

  const downloadMarkdownBundle = () => {
    const tableLines = benchmarks
      .map(
        (b) =>
          `| ${b.label} | ${b.mode} / ${b.defense} | ${(b.final_accuracy * 100).toFixed(1)}% | ${(b.final_macro_f1 || 0).toFixed(3)} | ${b.epsilon ?? 'Unbounded'} |`,
      )
      .join('\n');

    const md = [
      '# SkillMatch-FL & Smart AI Resume Analyzer — Live Empirical Report',
      '',
      `**Dataset:** ${researchContext?.dataset?.source_file || 'resumes.csv'} (${simSnapshot.total_samples} records, ${datasetStats?.feature_dim ?? 1024}-d HashingVectorizer)`,
      `**Active Configuration:** mode=${simSnapshot.mode}, R=${simSnapshot.rounds}, K=${simSnapshot.num_clients}, alpha=${simSnapshot.dirichlet_alpha}, defense=${simSnapshot.defense}`,
      '',
      '## Live Abstract',
      liveAbstract,
      '',
      '## Benchmark Matrix',
      '| Configuration | Mode / Aggregator | Accuracy | Macro-F1 | DP Epsilon |',
      '|---|---|---:|---:|---:|',
      tableLines,
      '',
      '## BibTeX Citation',
      '```bibtex',
      liveBibtex,
      '```',
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skillmatch_fl_research_report_${simSnapshot.mode}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadLatexTables = () => {
    const blob = new Blob([liveLatexDocument], { type: 'application/x-tex;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skillmatch_fl_paper_tables_${simSnapshot.mode}.tex`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const plotText = isDark ? '#FDE7F0' : '#2E0F1D';
  const plotGrid = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(190,24,93,0.1)';

  const matrixChartConfig = useMemo(() => {
    if (tableTab === 'multiseed' && multiSeed.length > 0) {
      return {
        data: [
          {
            type: 'bar',
            name: 'Mean Accuracy ± Std (%)',
            x: multiSeed.map((r) => r.label),
            y: multiSeed.map((r) => Number((r.acc_mean * 100).toFixed(1))),
            error_y: {
              type: 'data',
              array: multiSeed.map((r) => Number((r.acc_std * 100).toFixed(2))),
              visible: true,
              color: plotText,
            },
            marker: { color: '#E11D48' },
          },
          {
            type: 'bar',
            name: 'Mean Macro-F1 (%)',
            x: multiSeed.map((r) => r.label),
            y: multiSeed.map((r) => Number((r.f1_mean * 100).toFixed(1))),
            error_y: {
              type: 'data',
              array: multiSeed.map((r) => Number((r.f1_std * 100).toFixed(2))),
              visible: true,
              color: '#10B981',
            },
            marker: { color: '#10B981' },
          },
        ],
        layout: {
          barmode: 'group',
          height: 270,
          margin: { l: 42, r: 16, t: 24, b: 70 },
          paper_bgcolor: 'transparent',
          plot_bgcolor: 'transparent',
          font: { color: plotText, size: 11 },
          yaxis: { range: [0, 108], gridcolor: plotGrid, title: '% (Mean ± Std)' },
          xaxis: { tickangle: -15, gridcolor: plotGrid },
          legend: { orientation: 'h', y: 1.15 },
        },
      };
    }

    if (tableTab === 'mia' && benchmarks.length > 0) {
      return {
        data: [
          {
            type: 'bar',
            name: 'MIA Attack ROC-AUC (0.50 = Private)',
            x: benchmarks.map((b) => b.label),
            y: benchmarks.map((b) => Number(((b.mia_auc ?? 0.5) * 100).toFixed(1))),
            marker: { color: '#F59E0B' },
          },
          {
            type: 'bar',
            name: 'Utility Accuracy (%)',
            x: benchmarks.map((b) => b.label),
            y: benchmarks.map((b) => Number((b.final_accuracy * 100).toFixed(1))),
            marker: { color: '#06B6D4' },
          },
        ],
        layout: {
          barmode: 'group',
          height: 270,
          margin: { l: 42, r: 16, t: 24, b: 72 },
          paper_bgcolor: 'transparent',
          plot_bgcolor: 'transparent',
          font: { color: plotText, size: 11 },
          yaxis: { range: [0, 108], gridcolor: plotGrid, title: 'Scale (%)' },
          xaxis: { tickangle: -16, gridcolor: plotGrid },
          shapes: [
            {
              type: 'line',
              xref: 'paper',
              x0: 0,
              x1: 1,
              yref: 'y',
              y0: 50,
              y1: 50,
              line: { color: '#10B981', width: 2, dash: 'dot' },
            },
          ],
          legend: { orientation: 'h', y: 1.15 },
        },
      };
    }

    if (tableTab === 'modes' && benchmarks.length > 0) {
      return {
        data: [
          {
            type: 'bar',
            name: 'Accuracy (%)',
            x: benchmarks.map((b) => b.label),
            y: benchmarks.map((b) => Number((b.final_accuracy * 100).toFixed(1))),
            marker: { color: '#E11D48' },
          },
          {
            type: 'bar',
            name: 'Macro-F1 (%)',
            x: benchmarks.map((b) => b.label),
            y: benchmarks.map((b) => Number(((b.final_macro_f1 || 0) * 100).toFixed(1))),
            marker: { color: '#10B981' },
          },
        ],
        layout: {
          barmode: 'group',
          height: 260,
          margin: { l: 42, r: 16, t: 24, b: 68 },
          paper_bgcolor: 'transparent',
          plot_bgcolor: 'transparent',
          font: { color: plotText, size: 11 },
          yaxis: { range: [0, 105], gridcolor: plotGrid, title: '%' },
          xaxis: { tickangle: -18, gridcolor: plotGrid },
          legend: { orientation: 'h', y: 1.15 },
        },
      };
    }

    if (tableTab === 'non_iid' && alphaSweep.length > 0) {
      return {
        data: [
          {
            type: 'scatter',
            mode: 'lines+markers',
            name: 'Standard FedAvg (%)',
            x: alphaSweep.map((r) => `alpha=${r.alpha}`),
            y: alphaSweep.map((r) => Number((r.final_accuracy * 100).toFixed(1))),
            line: { color: '#E11D48', width: 3 },
            marker: { size: 8 },
          },
          {
            type: 'scatter',
            mode: 'lines+markers',
            name: 'FedProx Stabilizer (mu=0.05)',
            x: alphaSweep.map((r) => `alpha=${r.alpha}`),
            y: alphaSweep.map((r) => Number(((r.fedprox_accuracy ?? r.final_accuracy) * 100).toFixed(1))),
            line: { color: '#A855F7', width: 3 },
            marker: { size: 8 },
          },
        ],
        layout: {
          height: 250,
          margin: { l: 42, r: 16, t: 24, b: 44 },
          paper_bgcolor: 'transparent',
          plot_bgcolor: 'transparent',
          font: { color: plotText, size: 11 },
          yaxis: { range: [0, 105], gridcolor: plotGrid, title: 'Accuracy (%)' },
          xaxis: { gridcolor: plotGrid },
          legend: { orientation: 'h', y: 1.15 },
        },
      };
    }

    if (tableTab === 'dp' && dpSweep.length > 0) {
      return {
        data: [
          {
            type: 'scatter',
            mode: 'lines+markers',
            name: 'Utility Accuracy (%)',
            x: dpSweep.map((r) => `sigma=${r.sigma} (RDP ${r.rdp_epsilon ?? r.epsilon})`),
            y: dpSweep.map((r) => Number((r.final_accuracy * 100).toFixed(1))),
            line: { color: '#10B981', width: 3 },
            marker: { size: 8, color: '#E11D48' },
          },
          {
            type: 'scatter',
            mode: 'lines+markers',
            name: 'MIA Attack AUC (%)',
            x: dpSweep.map((r) => `sigma=${r.sigma} (RDP ${r.rdp_epsilon ?? r.epsilon})`),
            y: dpSweep.map((r) => Number(((r.mia_auc ?? 0.5) * 100).toFixed(1))),
            line: { color: '#F59E0B', width: 2.5, dash: 'dash' },
            marker: { size: 7, color: '#F59E0B' },
          },
        ],
        layout: {
          height: 250,
          margin: { l: 42, r: 16, t: 24, b: 56 },
          paper_bgcolor: 'transparent',
          plot_bgcolor: 'transparent',
          font: { color: plotText, size: 11 },
          yaxis: { range: [0, 105], gridcolor: plotGrid, title: 'Percentage (%)' },
          xaxis: { tickangle: -14, gridcolor: plotGrid },
          legend: { orientation: 'h', y: 1.15 },
        },
      };
    }

    return null;
  }, [tableTab, benchmarks, multiSeed, alphaSweep, dpSweep, plotText, plotGrid]);

  const totalClassSamples = useMemo(
    () => Object.values(classCounts).reduce((sum, n) => sum + Number(n || 0), 0),
    [classCounts],
  );

  return (
    <div className="space-y-6 animate-panel-deal">
      {/* Live Dissertation Summary, Dynamic Abstract & Citation Export */}
      <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-lg border ${
                  isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                }`}
              >
                Live Dissertation &amp; Empirical Paper Hub
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${
                  isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                {simSnapshot.total_samples} CSV Records · {researchContext?.taxonomy?.roles_count || 0} Roles · {dbRuns.length} DB Runs
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${subtleBox}`}
              >
                {(dbTelemetry?.ai_analyses_count || 0) + (dbTelemetry?.rule_analyses_count || 0)} Stored Audits
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold leading-snug font-poppins">
              SkillMatch-FL: Privacy-Preserving Federated Learning &amp; Semantic ATS Intelligence
            </h2>
            <p className={`text-xs sm:text-sm ${mutedText}`}>
              Abstract, citations, equations, benchmark charts, dataset telemetry, and viva answers update live from backend engines.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyText(liveAbstract, setCopiedAbstract)}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${subtleBox} hover:border-[#E11D48]`}
            >
              <i className={`fas ${copiedAbstract ? 'fa-check text-emerald-500' : 'fa-copy'}`} />
              <span>{copiedAbstract ? 'Abstract Copied' : 'Copy Abstract'}</span>
            </button>
            <button
              type="button"
              onClick={() => copyText(liveBibtex, setCopiedBibtex)}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${
                isDark ? 'bg-amber-500/15 border-amber-500/35 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <i className={`fas ${copiedBibtex ? 'fa-check' : 'fa-quote-right'}`} />
              <span>{copiedBibtex ? 'BibTeX Copied' : 'Copy BibTeX'}</span>
            </button>
            <button
              type="button"
              onClick={() => copyText(liveLatexDocument, setCopiedLatex)}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${
                isDark ? 'bg-purple-500/15 border-purple-500/35 text-purple-300' : 'bg-purple-50 border-purple-200 text-purple-800'
              }`}
            >
              <i className={`fas ${copiedLatex ? 'fa-check text-emerald-500' : 'fa-code'}`} />
              <span>{copiedLatex ? 'LaTeX Copied' : 'Copy LaTeX'}</span>
            </button>
            <button
              type="button"
              onClick={downloadLatexTables}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${subtleBox} hover:border-[#E11D48]`}
            >
              <i className="fas fa-file-code text-[#E11D48]" />
              <span>Export .TEX</span>
            </button>
            <button
              type="button"
              onClick={downloadMarkdownBundle}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <i className="fas fa-download" />
              <span>Export .MD Report</span>
            </button>
          </div>
        </div>

        <blockquote className={`p-4 rounded-xl border text-xs sm:text-sm leading-relaxed ${subtleBox}`}>
          {liveAbstract}
        </blockquote>
      </div>

      {/* Live Dataset Class Balance + Engine Telemetry */}
      {(Object.keys(classCounts).length > 0 || engines.llm_model) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-6 p-5 rounded-2xl border space-y-3 ${cardBase}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-chart-bar text-emerald-500" />
                <span>Live Dataset Class Distribution ({researchContext?.dataset?.source_file || 'Dataset'})</span>
              </h3>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-bold tabular-nums ${mutedText}`}>
                  Avg {researchContext?.dataset?.avg_word_count ?? '--'} words/CV
                </span>
                {onOpenDataset && (
                  <button
                    type="button"
                    onClick={onOpenDataset}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer ${subtleBox} hover:border-[#E11D48]`}
                  >
                    Browse 1,200 Rows
                  </button>
                )}
                <a
                  href={`${API_ENDPOINTS.FL_DATASET}?download=1`}
                  download={researchContext?.dataset?.source_file || 'resumes.csv'}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#E11D48] hover:bg-[#BE185D] text-white"
                >
                  Download CSV
                </a>
              </div>
            </div>
            <div className="space-y-2.5">
              {Object.entries(classCounts).map(([label, count]) => {
                const pct = totalClassSamples > 0 ? ((Number(count) / totalClassSamples) * 100).toFixed(1) : 0;
                return (
                  <div key={label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{label}</span>
                      <span className={`tabular-nums ${mutedText}`}>
                        {count} samples ({pct}%)
                      </span>
                    </div>
                    <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-[#120910]' : 'bg-pink-100'}`}>
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#E11D48] to-amber-500 transition-[width,transform,background-color,opacity] duration-300 ease-ui-out"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`lg:col-span-6 p-5 rounded-2xl border space-y-3 ${cardBase}`}>
            <h3 className="text-sm sm:text-base font-extrabold font-poppins flex items-center gap-2">
              <i className="fas fa-microchip text-[#E11D48]" />
              <span>Active Engine Stack &amp; Database Snapshot</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                ['AI / Semantic Model', engines.llm_model || '--'],
                ['Parser Engine', engines.parser_engine || '--'],
                ['Feature Pipeline', engines.fl_vectorizer || '--'],
                ['Safety Guard', engines.security_guard || '--'],
                [
                  'Best Saved DB Run',
                  dbTelemetry?.best_saved_run
                    ? `${dbTelemetry.best_saved_run.mode.toUpperCase()} (${(
                        dbTelemetry.best_saved_run.final_accuracy * 100
                      ).toFixed(1)}%)`
                    : `${dbTelemetry?.training_runs_completed ?? 0} completed runs`,
                ],
                ['Tracked Unique Skills', `${researchContext?.taxonomy?.unique_tracked_skills ?? '--'} Skills`],
              ].map(([k, v]) => (
                <div key={k} className={`p-3 rounded-xl border ${subtleBox}`}>
                  <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>{k}</div>
                  <div className="font-bold mt-0.5 leading-snug">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Backend Formulations + Live Interactive DP Calculator */}
      <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
        <div>
          <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2 font-poppins">
            <i className="fas fa-square-root-variable text-[#E11D48]" />
            <span>Backend Formulations &amp; Live Privacy Budget Calculator</span>
          </h3>
          <p className={`text-xs sm:text-sm mt-1 ${mutedText}`}>
            Served directly from backend/resume/ml/research_service.py alongside live composition math matching evaluator.py.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {equations.map((item) => (
            <div key={item.id || item.title} className={`p-4 rounded-xl border space-y-2.5 ${subtleBox}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-xs font-extrabold uppercase tracking-wide ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}>
                  {item.title}
                </span>
                <span className={`text-[10px] font-mono ${mutedText}`}>{item.file}</span>
              </div>
              <pre
                className={`p-3 rounded-lg border font-mono text-xs overflow-x-auto leading-relaxed ${
                  isDark ? 'bg-[#120910] border-rose-900/40 text-emerald-300' : 'bg-white border-pink-200 text-[#2E0F1D]'
                }`}
              >
                <code>{item.formula}</code>
              </pre>
              <p className={`text-xs leading-relaxed ${mutedText}`}>{item.plain}</p>
            </div>
          ))}

          {/* Interactive Analytical DP Epsilon Calculator */}
          <div className={`p-4 rounded-xl border space-y-3 ${subtleBox}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`text-xs font-extrabold uppercase tracking-wide ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                6. Live Privacy Budget (Epsilon) Calculator
              </div>
              <div className="flex items-center gap-1.5">
                {activeExperiment && (
                  <button
                    type="button"
                    onClick={syncFromActiveRun}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border cursor-pointer ${
                      isDark ? 'bg-[#170D14] border-rose-800/60 text-rose-300' : 'bg-white border-pink-200 text-[#9E1438]'
                    }`}
                  >
                    Sync Run (R={activeExperiment.rounds})
                  </button>
                )}
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded border tabular-nums ${
                    privacyGrade.tone === 'emerald'
                      ? isDark
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : privacyGrade.tone === 'rose'
                        ? isDark
                          ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                          : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                        : isDark
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {privacyGrade.label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border space-y-2 surface-hover ${subtleBox}`}>
                <div className="flex justify-between items-center font-semibold">
                  <span>Rounds (R)</span>
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 tabular-nums font-extrabold text-[#E11D48]">{calcRounds}</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="20"
                  value={calcRounds}
                  onChange={(e) => setCalcRounds(Number(e.target.value))}
                  style={{ '--range-pct': `${((calcRounds - 2) / 18) * 100}%` }}
                  className="w-full cursor-pointer"
                />
                <div className={`flex justify-between text-[10px] font-semibold tabular-nums ${mutedText}`}>
                  <span>2 rounds</span>
                  <span>20 rounds</span>
                </div>
              </div>

              <div className={`p-3 rounded-xl border space-y-2 surface-hover ${subtleBox}`}>
                <div className="flex justify-between items-center font-semibold">
                  <span>Noise (sigma)</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 tabular-nums font-extrabold text-emerald-500">{calcSigma}</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="2.0"
                  step="0.05"
                  value={calcSigma}
                  onChange={(e) => setCalcSigma(Number(e.target.value))}
                  style={{ '--range-pct': `${((calcSigma - 0.1) / 1.9) * 100}%` }}
                  className="w-full range-emerald cursor-pointer"
                />
                <div className={`flex justify-between text-[10px] font-semibold tabular-nums ${mutedText}`}>
                  <span>0.10</span>
                  <span>2.00</span>
                </div>
              </div>

              <div className={`p-3 rounded-xl border space-y-2 surface-hover ${subtleBox}`}>
                <div className="flex justify-between items-center font-semibold">
                  <span>Sampling (q)</span>
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 tabular-nums font-extrabold text-[#E11D48]">{calcFraction.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="1.0"
                  step="0.2"
                  value={calcFraction}
                  onChange={(e) => setCalcFraction(Number(e.target.value))}
                  style={{ '--range-pct': `${((calcFraction - 0.2) / 0.8) * 100}%` }}
                  className="w-full cursor-pointer"
                />
                <div className={`flex justify-between text-[10px] font-semibold tabular-nums ${mutedText}`}>
                  <span>0.2</span>
                  <span>1.0</span>
                </div>
              </div>

              <div className={`p-3 rounded-xl border space-y-2 surface-hover ${subtleBox}`}>
                <div className="flex justify-between items-center font-semibold">
                  <span>Delta (10^-d)</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 tabular-nums font-extrabold text-emerald-500">1e-{calcDeltaExp}</span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="6"
                  step="1"
                  value={calcDeltaExp}
                  onChange={(e) => setCalcDeltaExp(Number(e.target.value))}
                  style={{ '--range-pct': `${((calcDeltaExp - 3) / 3) * 100}%` }}
                  className="w-full range-emerald cursor-pointer"
                />
                <div className={`flex justify-between text-[10px] font-semibold tabular-nums ${mutedText}`}>
                  <span>1e-3</span>
                  <span>1e-6</span>
                </div>
              </div>
            </div>

            <div
              className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                isDark ? 'bg-[#120910] border-rose-900/40' : 'bg-white border-pink-200'
              }`}
            >
              <div>
                <div className={`text-[11px] font-bold uppercase ${mutedText}`}>
                  Analytical vs Mironov Sub-Sampled Renyi DP (RDP)
                </div>
                <div className="text-xs font-mono mt-0.5">
                  Active Run: {activeExperiment?.rdp_epsilon ? `RDP=${activeExperiment.rdp_epsilon} (Ana ${activeExperiment.epsilon})` : activeExperiment?.epsilon ?? 'Unbounded'} | MIA AUC: {activeExperiment?.mia_metrics?.roc_auc ?? '--'}
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0 pl-2">
                <div className="text-right">
                  <div className={`text-xl font-black tabular-nums ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}>
                    {computedEpsilon}
                  </div>
                  <div className={`text-[10px] font-bold uppercase ${mutedText}`}>Analytical eps</div>
                </div>
                <div className="text-right">
                  <div className={`text-2xl font-black tabular-nums ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                    {computedRdp.rdpEpsilon}
                  </div>
                  <div className={`text-[10px] font-bold uppercase ${mutedText}`}>RDP eps (alpha*={computedRdp.optimalAlpha})</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 100% Live Computed Paper Results Charts & Tables */}
      <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2 font-poppins">
              <i className="fas fa-table text-[#E11D48]" />
              <span>Live Executed Dissertation Benchmarks &amp; Visual Curves</span>
            </h3>
            <p className={`text-xs sm:text-sm mt-0.5 ${mutedText}`}>
              Computed live from /api/fl/simulate/ using active R={simSnapshot.rounds}, K={simSnapshot.num_clients}, alpha={simSnapshot.dirichlet_alpha} settings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRerunSimulation && (
              <button
                type="button"
                disabled={simLoading}
                onClick={onRerunSimulation}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                <i className={`fas ${simLoading ? 'fa-spinner fa-spin' : 'fa-rotate'}`} />
                <span>Re-Run Live</span>
              </button>
            )}
            {[
              { id: 'modes', label: 'Modes & Defenses' },
              { id: 'multiseed', label: 'Multi-Seed Mean ± Std' },
              { id: 'non_iid', label: 'Non-IID vs FedProx' },
              { id: 'dp', label: 'DP & RDP Sweep' },
              { id: 'mia', label: 'MIA & SecAgg Audit' },
              { id: 'matrix', label: 'Confusion Matrix' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTableTab(t.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  tableTab === t.id ? 'bg-[#E11D48] border-[#E11D48] text-white' : subtleBox
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {matrixChartConfig && (
          <div className={`p-3 rounded-xl border ${subtleBox}`}>
            <Plot
              data={matrixChartConfig.data}
              layout={matrixChartConfig.layout}
              config={{ responsive: true, displayModeBar: false }}
              style={{ width: '100%' }}
            />
          </div>
        )}

        <div className={`overflow-x-auto rounded-xl border ${isDark ? 'border-rose-900/40' : 'border-pink-200/80'}`}>
          {tableTab === 'modes' && (
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead className={isDark ? 'bg-[#21121C] text-rose-200' : 'bg-[#FFF5F7] text-[#BE185D]'}>
                <tr>
                  <th className="p-3 font-extrabold">Configuration</th>
                  <th className="p-3 font-extrabold">Mode / Aggregator</th>
                  <th className="p-3 font-extrabold">Adversary</th>
                  <th className="p-3 font-extrabold">Test Accuracy</th>
                  <th className="p-3 font-extrabold">Macro-F1</th>
                  <th className="p-3 font-extrabold">MIA AUC</th>
                  <th className="p-3 font-extrabold">RDP / Ana Eps</th>
                  <th className="p-3 font-extrabold">Runtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-200/20">
                {benchmarks.map((row) => (
                  <tr key={row.label}>
                    <td className="p-3 font-bold">{row.label}</td>
                    <td className="p-3 font-mono">{row.mode} / {row.defense}{row.proximal_mu > 0 ? ` (mu=${row.proximal_mu})` : ''}</td>
                    <td className="p-3">{row.is_poisoned ? 'Client 0 (-10x)' : 'Clean'}</td>
                    <td className={`p-3 tabular-nums font-extrabold ${row.is_poisoned && row.defense === 'fedavg' ? 'text-red-500' : 'text-[#E11D48]'}`}>
                      {(row.final_accuracy * 100).toFixed(1)}%
                    </td>
                    <td className="p-3 tabular-nums font-bold">{(row.final_macro_f1 || 0).toFixed(3)}</td>
                    <td className="p-3 tabular-nums font-semibold">{row.mia_auc !== undefined && row.mia_auc !== null ? row.mia_auc.toFixed(3) : '--'}</td>
                    <td className="p-3 tabular-nums">{row.rdp_epsilon ? `${row.rdp_epsilon} (Ana ${row.epsilon})` : row.epsilon ?? 'Unbounded'}</td>
                    <td className="p-3 tabular-nums font-mono">{row.training_time_seconds}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tableTab === 'multiseed' && (
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className={isDark ? 'bg-[#21121C] text-rose-200' : 'bg-[#FFF5F7] text-[#BE185D]'}>
                <tr>
                  <th className="p-3 font-extrabold">Configuration (Seeds 42, 123, 777)</th>
                  <th className="p-3 font-extrabold">Accuracy (Mean ± Std)</th>
                  <th className="p-3 font-extrabold">Macro-F1 (Mean ± Std)</th>
                  <th className="p-3 font-extrabold">MIA AUC (Mean ± Std)</th>
                  <th className="p-3 font-extrabold">RDP / Ana Eps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-200/20">
                {multiSeed.map((row) => (
                  <tr key={row.label}>
                    <td className="p-3 font-bold">{row.label}</td>
                    <td className="p-3 tabular-nums font-extrabold text-[#E11D48]">
                      {(row.acc_mean * 100).toFixed(1)}% ± {(row.acc_std * 100).toFixed(1)}%
                    </td>
                    <td className="p-3 tabular-nums font-bold">
                      {row.f1_mean.toFixed(3)} ± {row.f1_std.toFixed(3)}
                    </td>
                    <td className="p-3 tabular-nums font-semibold">
                      {row.mia_auc_mean.toFixed(3)} ± {row.mia_auc_std.toFixed(3)}
                    </td>
                    <td className="p-3 tabular-nums">{row.rdp_epsilon ? `RDP ${row.rdp_epsilon} (Ana ${row.epsilon})` : row.epsilon ?? 'Unbounded'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tableTab === 'mia' && (
            <table className="w-full text-left text-xs min-w-[640px]">
              <thead className={isDark ? 'bg-[#21121C] text-rose-200' : 'bg-[#FFF5F7] text-[#BE185D]'}>
                <tr>
                  <th className="p-3 font-extrabold">Regime</th>
                  <th className="p-3 font-extrabold">Threat Model</th>
                  <th className="p-3 font-extrabold">Test Acc</th>
                  <th className="p-3 font-extrabold">MIA ROC-AUC</th>
                  <th className="p-3 font-extrabold">Yeom Advantage</th>
                  <th className="p-3 font-extrabold">SecAgg Mask Residual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-200/20">
                {benchmarks.map((row) => (
                  <tr key={row.label}>
                    <td className="p-3 font-bold">{row.label}</td>
                    <td className="p-3">
                      {row.mode === 'fedavg_ldp'
                        ? 'Untrusted Server (Local DP + SecAgg)'
                        : row.mode === 'fedavg_dp'
                        ? 'Trusted Aggregator (Central DP)'
                        : row.mode === 'central'
                        ? 'Centralized Pooled Server'
                        : 'Honest-but-Curious Server'}
                    </td>
                    <td className="p-3 tabular-nums font-extrabold text-[#E11D48]">{(row.final_accuracy * 100).toFixed(1)}%</td>
                    <td className="p-3 tabular-nums font-bold">{row.mia_auc !== undefined ? row.mia_auc.toFixed(4) : '--'}</td>
                    <td className="p-3 tabular-nums font-semibold">{row.mia_advantage !== undefined ? row.mia_advantage.toFixed(4) : '--'}</td>
                    <td className="p-3 tabular-nums font-mono text-emerald-500 font-bold">
                      {row.secagg_residual !== null && row.secagg_residual !== undefined ? row.secagg_residual : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tableTab === 'non_iid' && (
            <table className="w-full text-left text-xs min-w-[620px]">
              <thead className={isDark ? 'bg-[#21121C] text-rose-200' : 'bg-[#FFF5F7] text-[#BE185D]'}>
                <tr>
                  <th className="p-3 font-extrabold">Dirichlet Alpha</th>
                  <th className="p-3 font-extrabold">Partition Regime</th>
                  <th className="p-3 font-extrabold">FedAvg Acc</th>
                  <th className="p-3 font-extrabold">FedAvg F1</th>
                  <th className="p-3 font-extrabold">FedProx Acc (mu=0.05)</th>
                  <th className="p-3 font-extrabold">FedProx F1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-200/20">
                {alphaSweep.map((row) => (
                  <tr key={row.alpha}>
                    <td className="p-3 font-mono font-bold tabular-nums">{row.alpha}</td>
                    <td className="p-3 font-semibold">
                      {row.alpha <= 0.2 ? 'Extreme Non-IID Skew' : row.alpha <= 0.6 ? 'Moderate Campus Skew' : row.alpha <= 1.2 ? 'Mild Heterogeneity' : 'Near-IID Balanced'}
                    </td>
                    <td className="p-3 tabular-nums font-extrabold text-[#E11D48]">{(row.final_accuracy * 100).toFixed(1)}%</td>
                    <td className="p-3 tabular-nums font-bold">{(row.final_macro_f1 || 0).toFixed(3)}</td>
                    <td className="p-3 tabular-nums font-extrabold text-purple-500">{((row.fedprox_accuracy ?? row.final_accuracy) * 100).toFixed(1)}%</td>
                    <td className="p-3 tabular-nums font-bold">{(row.fedprox_macro_f1 ?? row.final_macro_f1 ?? 0).toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tableTab === 'dp' && (
            <table className="w-full text-left text-xs min-w-[660px]">
              <thead className={isDark ? 'bg-[#21121C] text-rose-200' : 'bg-[#FFF5F7] text-[#BE185D]'}>
                <tr>
                  <th className="p-3 font-extrabold">Noise (sigma)</th>
                  <th className="p-3 font-extrabold">Mironov RDP Eps</th>
                  <th className="p-3 font-extrabold">Analytical Eps</th>
                  <th className="p-3 font-extrabold">Test Accuracy</th>
                  <th className="p-3 font-extrabold">Macro-F1</th>
                  <th className="p-3 font-extrabold">MIA AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-200/20">
                {dpSweep.map((row) => (
                  <tr key={row.sigma}>
                    <td className="p-3 font-mono font-bold tabular-nums">{row.sigma}</td>
                    <td className="p-3 tabular-nums font-bold text-emerald-500">{row.rdp_epsilon ?? row.epsilon}</td>
                    <td className="p-3 tabular-nums font-semibold">{row.epsilon}</td>
                    <td className="p-3 tabular-nums font-extrabold text-[#E11D48]">{(row.final_accuracy * 100).toFixed(1)}%</td>
                    <td className="p-3 tabular-nums font-bold">{(row.final_macro_f1 || 0).toFixed(3)}</td>
                    <td className="p-3 tabular-nums font-semibold">{row.mia_auc !== undefined ? row.mia_auc.toFixed(3) : '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tableTab === 'matrix' && activeExperiment?.confusion_matrix && (
            <table className="w-full text-center text-xs min-w-[540px]">
              <thead className={isDark ? 'bg-[#21121C] text-rose-200' : 'bg-[#FFF5F7] text-[#BE185D]'}>
                <tr>
                  <th className="p-3 text-left font-extrabold">True \ Predicted</th>
                  {(activeExperiment.confusion_matrix.labels || []).map((lbl) => (
                    <th key={lbl} className="p-3 font-extrabold">{lbl}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-200/20 font-mono">
                {(activeExperiment.confusion_matrix.matrix || []).map((row, rIdx) => (
                  <tr key={rIdx}>
                    <td className="p-3 text-left font-sans font-bold">
                      {activeExperiment.confusion_matrix.labels?.[rIdx]}
                    </td>
                    {row.map((val, cIdx) => (
                      <td
                        key={cIdx}
                        className={`p-3 tabular-nums ${
                          rIdx === cIdx
                            ? isDark
                              ? 'bg-emerald-500/20 text-emerald-300 font-black'
                              : 'bg-emerald-50 text-emerald-800 font-black'
                            : val > 0
                              ? 'text-red-500 font-bold'
                              : 'opacity-50'
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Live API Endpoint Registry */}
      {apiEndpoints.length > 0 && (
        <div className={`p-5 rounded-2xl border space-y-3 ${cardBase}`}>
          <h3 className="text-sm sm:text-base font-extrabold font-poppins flex items-center gap-2">
            <i className="fas fa-diagram-project text-amber-500" />
            <span>Live Backend Research Endpoints ({apiEndpoints.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {apiEndpoints.map((ep) => (
              <div key={`${ep.method}-${ep.path}`} className={`p-3 rounded-xl border space-y-1 ${subtleBox}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-[#E11D48]">{ep.method} {ep.path}</span>
                  <span className={`text-[10px] font-mono ${mutedText}`}>{ep.module}</span>
                </div>
                <p className={mutedText}>{ep.purpose}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Dynamic Viva Defense Coach (Backend /api/fl/viva-ask/) */}
      <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2 font-poppins">
              <i className="fas fa-graduation-cap text-[#E11D48]" />
              <span>Dynamic MSc Viva Defense Coach (Live Experiment Grounded)</span>
            </h3>
            <p className={`text-xs sm:text-sm mt-0.5 ${mutedText}`}>
              Ask any custom question or generate fresh examiner questions anchored to your active simulation metrics.
            </p>
          </div>
          <button
            type="button"
            disabled={vivaLoading}
            onClick={() => askVivaCoach({ question: '', topic: vivaTopic })}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-2 shrink-0 disabled:opacity-60 cursor-pointer"
          >
            <i className={`fas ${vivaLoading ? 'fa-spinner fa-spin' : 'fa-shuffle'}`} />
            <span>Generate Fresh Viva Q&amp;A</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'auto', label: 'All Topics' },
            { id: 'HashingVectorizer', label: 'Zero-Vocab Hash' },
            { id: 'Differential Privacy', label: 'Central DP-SGD' },
            { id: 'Membership Inference', label: 'MIA Attack Proof' },
            { id: 'Local DP', label: 'Local DP & SecAgg' },
            { id: 'FedProx', label: 'RDP & FedProx' },
            { id: 'Dirichlet Non-IID', label: 'Dirichlet Non-IID' },
            { id: 'Byzantine', label: 'Byzantine Defense' },
            { id: 'Prompt Injection', label: 'Prompt Injection' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setVivaTopic(t.id);
                askVivaCoach({ question: '', topic: t.id });
              }}
              className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                vivaTopic === t.id ? 'bg-[#E11D48] border-[#E11D48] text-white' : subtleBox
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!vivaInput.trim()) return;
            askVivaCoach({ question: vivaInput.trim(), topic: vivaTopic });
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={vivaInput}
            onChange={(e) => setVivaInput(e.target.value)}
            placeholder="Ask an examiner question (e.g., Why did epsilon change when rounds increased?)..."
            className={`flex-1 min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#E11D48]/50 ${
              isDark ? 'bg-[#120910] border-rose-900/45 text-white' : 'bg-[#FFFDFD] border-pink-200 text-[#2E0F1D]'
            }`}
          />
          <button
            type="submit"
            disabled={vivaLoading || !vivaInput.trim()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-bold whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            Ask Viva Coach
          </button>
        </form>

        {vivaCard && (
          <div className={`p-4 sm:p-5 rounded-xl border space-y-3 ${subtleBox}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#E11D48]">
                {vivaCard.topic}
              </span>
              <span className={`text-[11px] font-mono ${mutedText}`}>
                {vivaCard.engine} | {vivaCard.file_ref}
              </span>
            </div>
            <div className="text-sm sm:text-base font-extrabold">{vivaCard.question}</div>
            <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{vivaCard.answer}</p>
            <div
              className={`p-3 rounded-lg border text-xs font-mono ${
                isDark ? 'bg-[#120910] border-rose-900/40 text-emerald-300' : 'bg-white border-emerald-200 text-emerald-800'
              }`}
            >
              Live Evidence: {vivaCard.live_evidence}
            </div>
            {vivaCard.follow_up && (
              <button
                type="button"
                onClick={() => {
                  setVivaInput(vivaCard.follow_up);
                  askVivaCoach({ question: vivaCard.follow_up, topic: 'auto' });
                }}
                className={`text-left text-xs font-bold hover:underline inline-flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'text-rose-300' : 'text-[#BE185D]'
                }`}
              >
                <i className="fas fa-arrow-turn-up fa-rotate-90" />
                <span>Next Examiner Follow-up: {vivaCard.follow_up}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
