import React from 'react';

const KNOWN_SECTION_LABELS = new Set([
  'situation',
  'task',
  'action',
  'result',
  'core answer',
  'core concept',
  'key rule',
  'best practice',
  'trade-off rule',
  'fix',
  'revocation',
  'bonus gain',
  'complexity',
  'panel signal',
  'resilience',
  'traffic drain',
  'cleanup detail',
  'invalidation rule',
  'concurrency & mismatch handling',
  'client contract',
  'why needed',
  'why hybrid matters',
  'speed & security',
  'webhooks & sql',
  'operations',
  'invariant guard',
  'conflicts',
  'trade-off',
  'how it works',
  'real example',
  'concrete example',
  'why it matters',
  'business context',
  'your role',
  'execution',
  'outcome',
  'immediate triage',
  'root-cause investigation',
  'root-cause fix',
  'safe fix & prevention',
  'long-term prevention',
]);

export default function FormattedAnswerBlocks({ text, isDark }) {
  if (!text) return null;
  const lines = String(text)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5">
      {lines.map((line, i) => {
        const colonIdx = line.indexOf(':');
        const prefix = colonIdx > 0 && colonIdx <= 36 ? line.slice(0, colonIdx).trim() : '';
        const isSectionHeader =
          Boolean(prefix) &&
          (KNOWN_SECTION_LABELS.has(prefix.toLowerCase()) || /^[A-Z][A-Za-z0-9 &/-]{2,28}$/.test(prefix));
        const body = isSectionHeader ? line.slice(colonIdx + 1).trim() : line;

        if (isSectionHeader) {
          return (
            <div
              key={`${prefix}-${i}`}
              className={`rounded-xl border px-3.5 py-2.5 ${
                isDark ? 'bg-[#170D14]/90 border-rose-900/45' : 'bg-[#FFFDFD] border-rose-200/80'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2.5">
                <span
                  className={`text-xs font-extrabold uppercase tracking-wide shrink-0 ${
                    isDark ? 'text-rose-400' : 'text-[#BE185D]'
                  }`}
                >
                  {prefix}
                </span>
                <span className={`text-sm leading-relaxed ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                  {body}
                </span>
              </div>
            </div>
          );
        }

        return (
          <p key={`line-${i}`} className={`text-sm leading-relaxed ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
            {line}
          </p>
        );
      })}
    </div>
  );
}
