import React from 'react';

const TEMPLATE_THEME = {
  'Classic ATS': {
    accent: '#111827',
    rule: '#111827',
    fontClass: 'font-sans',
    center: true,
  },
  Modern: {
    accent: '#9F1239',
    rule: '#9F1239',
    fontClass: 'font-sans',
    center: true,
  },
  Professional: {
    accent: '#1E293B',
    rule: '#334155',
    fontClass: 'font-sans',
    center: false,
  },
  Minimal: {
    accent: '#334155',
    rule: '#94A3B8',
    fontClass: 'font-serif',
    center: false,
  },
  Creative: {
    accent: '#BE185D',
    rule: '#E11D48',
    fontClass: 'font-sans',
    center: false,
  },
};

function parseLines(raw) {
  if (Array.isArray(raw)) {
    return raw
      .flatMap((x) => String(x || '').split('\n'))
      .map((s) => s.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split('\n')
      .map((s) => s.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
  }
  return [];
}

export default function ResumePreviewSheet({
  template = 'Classic ATS',
  personalInfo = {},
  targetRole = '',
  summary = '',
  experience = [],
  projects = [],
  education = [],
  skills = {},
  certifications = '',
}) {
  const theme = TEMPLATE_THEME[template] || TEMPLATE_THEME['Classic ATS'];
  const fullName = (personalInfo.full_name || 'YOUR FULL NAME').trim().toUpperCase();
  const headline = (personalInfo.headline || targetRole || '').trim();
  const contacts = [personalInfo.email, personalInfo.phone, personalInfo.location]
    .map((x) => (x || '').trim())
    .filter(Boolean);
  const links = [
    personalInfo.linkedin ? `LinkedIn: ${personalInfo.linkedin.trim()}` : '',
    personalInfo.github ? `GitHub: ${personalInfo.github.trim()}` : '',
    personalInfo.portfolio ? `Portfolio: ${personalInfo.portfolio.trim()}` : '',
  ].filter(Boolean);

  const skillRows = [
    { key: 'technical', label: 'Technical Skills', items: parseLines(skills.technical) },
    { key: 'tools', label: 'Tools & Platforms', items: parseLines(skills.tools) },
    { key: 'soft', label: 'Soft Skills', items: parseLines(skills.soft) },
    { key: 'languages', label: 'Languages', items: parseLines(skills.languages) },
  ].filter((row) => row.items.length > 0);

  const certLines = parseLines(certifications);
  const hasAnyBody =
    summary.trim() ||
    skillRows.length > 0 ||
    experience.length > 0 ||
    projects.length > 0 ||
    education.length > 0 ||
    certLines.length > 0;

  return (
    <div
      className={`w-full bg-white text-slate-900 rounded-xl border border-slate-200 shadow-lg p-5 sm:p-7 text-[11px] leading-relaxed select-text ${theme.fontClass}`}
    >
      {/* Header */}
      <div className={theme.center ? 'text-center pb-2.5' : 'text-left pb-2.5'}>
        <div
          className="text-lg sm:text-xl font-black tracking-wide"
          style={{ color: theme.accent }}
        >
          {fullName}
        </div>
        {headline && (
          <div className="text-xs font-bold text-slate-700 mt-0.5">{headline}</div>
        )}
        {contacts.length > 0 && (
          <div className="text-[10.5px] text-slate-600 mt-1">{contacts.join(' | ')}</div>
        )}
        {links.length > 0 && (
          <div className="text-[10px] font-medium mt-0.5 break-all" style={{ color: theme.accent }}>
            {links.join(' | ')}
          </div>
        )}
      </div>

      {!hasAnyBody && (
        <div className="py-12 text-center border-t border-slate-200 text-slate-400 space-y-1.5">
          <i className="fas fa-file-lines text-2xl text-slate-300" />
          <div className="text-xs font-semibold text-slate-500">
            Live ATS Resume Paper Preview
          </div>
          <div className="text-[11px]">
            Type your details, upload an existing PDF/DOCX, or click Load Role Starter to watch this single-column sheet build live.
          </div>
        </div>
      )}

      {/* Professional Summary */}
      {summary.trim() && (
        <section className="mt-3">
          <h4
            className="text-[11px] font-extrabold uppercase tracking-wider pb-0.5 mb-1.5 border-b"
            style={{ color: theme.accent, borderColor: theme.rule }}
          >
            Professional Summary
          </h4>
          <p className="text-slate-800 whitespace-pre-line">{summary.trim()}</p>
        </section>
      )}

      {/* Core Skills */}
      {skillRows.length > 0 && (
        <section className="mt-3">
          <h4
            className="text-[11px] font-extrabold uppercase tracking-wider pb-0.5 mb-1.5 border-b"
            style={{ color: theme.accent, borderColor: theme.rule }}
          >
            Core Skills
          </h4>
          <div className="space-y-0.5">
            {skillRows.map((row) => (
              <div key={row.key}>
                <span className="font-bold text-slate-900">{row.label}: </span>
                <span className="text-slate-800">{row.items.join(', ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Experience */}
      {experience.length > 0 && (
        <section className="mt-3">
          <h4
            className="text-[11px] font-extrabold uppercase tracking-wider pb-0.5 mb-1.5 border-b"
            style={{ color: theme.accent, borderColor: theme.rule }}
          >
            Experience
          </h4>
          <div className="space-y-2.5">
            {experience.map((exp, idx) => {
              const title = [exp.position, exp.company].filter((x) => (x || '').trim()).join(' | ') || `Role ${idx + 1}`;
              const dates = [exp.start_date, exp.end_date].filter((x) => (x || '').trim()).join(' - ');
              const bullets = [
                ...parseLines(exp.responsibilities),
                ...parseLines(exp.achievements),
              ];
              return (
                <div key={idx}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-bold text-slate-900">{title}</span>
                    {dates && (
                      <span className="text-[10px] font-semibold" style={{ color: theme.accent }}>
                        {dates}
                      </span>
                    )}
                  </div>
                  {(exp.description || '').trim() && (
                    <p className="text-slate-700 mt-0.5">{exp.description.trim()}</p>
                  )}
                  {bullets.length > 0 && (
                    <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-800">
                      {bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Projects */}
      {projects.length > 0 && (
        <section className="mt-3">
          <h4
            className="text-[11px] font-extrabold uppercase tracking-wider pb-0.5 mb-1.5 border-b"
            style={{ color: theme.accent, borderColor: theme.rule }}
          >
            Projects
          </h4>
          <div className="space-y-2.5">
            {projects.map((proj, idx) => {
              const bullets = [
                ...parseLines(proj.responsibilities),
                ...parseLines(proj.achievements),
              ];
              return (
                <div key={idx}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">
                        {(proj.name || '').trim() || `Project ${idx + 1}`}
                      </span>
                      {(proj.technologies || '').trim() && (
                        <span className="font-semibold ml-1" style={{ color: theme.accent }}>
                          | {proj.technologies.trim()}
                        </span>
                      )}
                    </div>
                    {(proj.link || '').trim() && (
                      <span className="text-[10px] text-slate-600">{proj.link.trim()}</span>
                    )}
                  </div>
                  {(proj.description || '').trim() && (
                    <p className="text-slate-700 mt-0.5">{proj.description.trim()}</p>
                  )}
                  {bullets.length > 0 && (
                    <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-800">
                      {bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Education */}
      {education.length > 0 && (
        <section className="mt-3">
          <h4
            className="text-[11px] font-extrabold uppercase tracking-wider pb-0.5 mb-1.5 border-b"
            style={{ color: theme.accent, borderColor: theme.rule }}
          >
            Education
          </h4>
          <div className="space-y-2">
            {education.map((edu, idx) => {
              const deg = [edu.degree, edu.field].filter((x) => (x || '').trim()).join(' in ');
              const meta = [
                edu.graduation_date ? `Graduation: ${edu.graduation_date}` : '',
                edu.gpa ? `GPA: ${edu.gpa}` : '',
              ]
                .filter(Boolean)
                .join(' | ');
              const achs = parseLines(edu.achievements);
              return (
                <div key={idx}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {(edu.school || '').trim() || 'University'}
                      {deg ? ` - ${deg}` : ''}
                    </span>
                    {meta && (
                      <span className="text-[10px] font-semibold" style={{ color: theme.accent }}>
                        {meta}
                      </span>
                    )}
                  </div>
                  {achs.length > 0 && (
                    <ul className="list-disc pl-4 mt-0.5 space-y-0.5 text-slate-800">
                      {achs.map((a, aIdx) => (
                        <li key={aIdx}>{a}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Certifications */}
      {certLines.length > 0 && (
        <section className="mt-3">
          <h4
            className="text-[11px] font-extrabold uppercase tracking-wider pb-0.5 mb-1.5 border-b"
            style={{ color: theme.accent, borderColor: theme.rule }}
          >
            Certifications &amp; Achievements
          </h4>
          <ul className="list-disc pl-4 space-y-0.5 text-slate-800">
            {certLines.map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
