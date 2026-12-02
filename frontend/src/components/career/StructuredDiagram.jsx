import React, { useState, useId, useMemo } from 'react';

function wrapLines(text, maxChars = 24, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = '';
      }
      if (w.length > maxChars) {
        let rest = w;
        while (rest.length > maxChars && lines.length < maxLines - 1) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      } else {
        current = w;
      }
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.slice(0, maxLines);
}

function getUmlPalette(kind, isDark) {
  const palettes = {
    start: isDark
      ? { fill: '#10241D', header: '#0B3A2C', stroke: '#10B981', badge: '#059669', text: '#ECFDF5', sub: '#6EE7B7', stereotype: 'start' }
      : { fill: '#F0FDF4', header: '#DCFCE7', stroke: '#059669', badge: '#059669', text: '#064E3B', sub: '#047857', stereotype: 'start' },
    decision: isDark
      ? { fill: '#261D0D', header: '#3D2E10', stroke: '#F59E0B', badge: '#D97706', text: '#FEF3C7', sub: '#FCD34D', stereotype: 'guard' }
      : { fill: '#FFFBEB', header: '#FEF3C7', stroke: '#D97706', badge: '#B45309', text: '#451A03', sub: '#92400E', stereotype: 'guard' },
    cache: isDark
      ? { fill: '#0E2235', header: '#13314D', stroke: '#38BDF8', badge: '#0284C7', text: '#E0F2FE', sub: '#7DD3FC', stereotype: 'cache' }
      : { fill: '#F0F9FF', header: '#E0F2FE', stroke: '#0284C7', badge: '#0369A1', text: '#0C4A6E', sub: '#075985', stereotype: 'cache' },
    db: isDark
      ? { fill: '#1A2233', header: '#253047', stroke: '#94A3B8', badge: '#475569', text: '#F8FAFC', sub: '#CBD5E1', stereotype: 'store' }
      : { fill: '#F8FAFC', header: '#E2E8F0', stroke: '#64748B', badge: '#475569', text: '#0F172A', sub: '#334155', stereotype: 'store' },
    success: isDark
      ? { fill: '#122923', header: '#143B31', stroke: '#34D399', badge: '#059669', text: '#ECFDF5', sub: '#6EE7B7', stereotype: 'ready' }
      : { fill: '#ECFDF5', header: '#D1FAE5', stroke: '#059669', badge: '#047857', text: '#064E3B', sub: '#065F46', stereotype: 'ready' },
    alert: isDark
      ? { fill: '#2B1319', header: '#421923', stroke: '#FB7185', badge: '#E11D48', text: '#FFF1F2', sub: '#FDA4AF', stereotype: 'fallback' }
      : { fill: '#FFF1F2', header: '#FFE4E6', stroke: '#E11D48', badge: '#BE185D', text: '#4C0519', sub: '#9F1239', stereotype: 'fallback' },
    process: isDark
      ? { fill: '#191321', header: '#261A30', stroke: '#A78BFA', badge: '#7C3AED', text: '#F5F3FF', sub: '#DDD6FE', stereotype: 'state' }
      : { fill: '#FEFEFE', header: '#FCE7F3', stroke: '#BE185D', badge: '#9D174D', text: '#2E0F1D', sub: '#5E3A4A', stereotype: 'state' },
  };
  return palettes[kind] || palettes.process;
}

function sanitizeUmlId(raw) {
  const cleaned = String(raw || 'Node').replace(/[^A-Za-z0-9_]/g, '_');
  return /^[A-Za-z_]/.test(cleaned) ? cleaned : `N_${cleaned}`;
}

function buildPlantUmlSource(diagram) {
  if (diagram?.plantuml) return diagram.plantuml;
  const nodes = Array.isArray(diagram?.nodes) ? diagram.nodes : [];
  const edges = Array.isArray(diagram?.edges) ? diagram.edges : [];
  const title = diagram?.title || 'System Architecture';

  const lines = ['@startuml', `title ${title}`];
  lines.push('skinparam roundcorner 12');
  lines.push('skinparam shadowing false');

  if (diagram?.layout === 'sequence') {
    nodes.forEach((n) => {
      const id = sanitizeUmlId(n.id);
      const lbl = n.sub ? `${n.label}\\n(${n.sub})` : n.label;
      lines.push(`participant "${lbl}" as ${id}`);
    });
    edges.forEach((e) => {
      lines.push(`${sanitizeUmlId(e.from)} -> ${sanitizeUmlId(e.to)} : ${e.label || ''}`);
    });
  } else {
    nodes.forEach((n) => {
      const id = sanitizeUmlId(n.id);
      lines.push(`state "${n.label || id}" as ${id}`);
      if (n.sub) {
        lines.push(`${id} : ${n.sub}`);
      }
    });
    if (nodes[0]) {
      lines.push(`[*] --> ${sanitizeUmlId(nodes[0].id)}`);
    }
    edges.forEach((e) => {
      const lbl = e.label ? ` : ${e.label}` : '';
      lines.push(`${sanitizeUmlId(e.from)} --> ${sanitizeUmlId(e.to)}${lbl}`);
    });
  }

  lines.push('@enduml');
  return lines.join('\n');
}

function measurePill(text, maxChars = 26) {
  const lines = wrapLines(text, maxChars, 2);
  if (lines.length === 0) return { lines: [], w: 0, h: 0 };
  const longest = Math.max(...lines.map((l) => l.length));
  return {
    lines,
    w: Math.max(68, Math.round(longest * 6.5 + 22)),
    h: lines.length === 1 ? 24 : 36,
  };
}

function PlantUmlStateFlowSvg({ nodes, edges, isDark, arrowId }) {
  const safeNodes = Array.isArray(nodes) ? nodes.slice(0, 8) : [];
  const safeEdges = Array.isArray(edges) ? edges : [];
  if (safeNodes.length === 0) return null;

  const cols = safeNodes.length <= 3 ? safeNodes.length : Math.min(3, Math.ceil(safeNodes.length / 2));
  const rows = Math.ceil(safeNodes.length / cols);

  const W = 216;
  const HEADER_H = 38;
  const BODY_H = 56;
  const H = HEADER_H + BODY_H;

  // Measure horizontal edge pills so gap between boxes is ALWAYS wider than the label pill
  let maxAdjacentPillW = 0;
  const initialIndexMap = {};
  safeNodes.forEach((nd, idx) => {
    initialIndexMap[nd.id] = { row: Math.floor(idx / cols), col: idx % cols };
  });

  safeEdges.forEach((ed) => {
    const s = initialIndexMap[ed.from];
    const d = initialIndexMap[ed.to];
    if (s && d && s.row === d.row && d.col - s.col === 1 && ed.label) {
      maxAdjacentPillW = Math.max(maxAdjacentPillW, measurePill(ed.label, 22).w);
    }
  });

  const GX = Math.max(128, maxAdjacentPillW + 32);

  // Compute node row/col and pre-count top skip-arcs + bottom feedback loops per row
  const topArcEdges = [];
  const bottomLoopEdges = [];
  const forwardAdjacentEdges = [];
  const crossRowEdges = [];

  safeEdges.forEach((ed, idx) => {
    const s = initialIndexMap[ed.from];
    const d = initialIndexMap[ed.to];
    if (!s || !d) return;
    if (s.row === d.row && d.col > s.col) {
      if (d.col - s.col === 1) forwardAdjacentEdges.push({ ed, idx, s, d });
      else topArcEdges.push({ ed, idx, s, d });
    } else if (d.row > s.row) {
      crossRowEdges.push({ ed, idx, s, d });
    } else {
      bottomLoopEdges.push({ ed, idx, s, d });
    }
  });

  const nonLastRowLoops = bottomLoopEdges.filter(({ s, d }) => Math.max(s.row, d.row) < rows - 1).length;
  const GY = Math.max(96, 54 + nonLastRowLoops * 48);

  const TOP_PAD = 36 + topArcEdges.length * 46;
  const BOTTOM_PAD = 36 + bottomLoopEdges.length * 48;
  const LEFT_PAD = safeNodes[0] ? 64 : 32; // extra room for UML [*] start node
  const RIGHT_PAD = 40;

  const posMap = {};
  safeNodes.forEach((nd, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = LEFT_PAD + col * (W + GX);
    const y = TOP_PAD + row * (H + GY);
    posMap[nd.id] = { x, y, cx: x + W / 2, cy: y + H / 2, row, col, idx };
  });

  const svgW = LEFT_PAD + cols * W + Math.max(0, cols - 1) * GX + RIGHT_PAD;
  const svgH = TOP_PAD + rows * H + Math.max(0, rows - 1) * GY + BOTTOM_PAD;

  const arrowStroke = isDark ? '#CBD5E1' : '#881337';
  const umlDotFill = isDark ? '#F8FAFC' : '#1F101A';
  const pillFill = isDark ? '#1A1120' : '#FFFFFF';
  const pillStroke = isDark ? '#475569' : '#FDA4AF';
  const pillText = isDark ? '#F8FAFC' : '#2E0F1D';

  const renderedEdges = [];

  // 1. Forward adjacent horizontal arrows (straight UML transitions)
  forwardAdjacentEdges.forEach(({ ed, idx }) => {
    const src = posMap[ed.from];
    const dst = posMap[ed.to];
    const sy = src.cy;
    const sx = src.x + W + 1;
    const dx = dst.x - 8;
    const midX = (sx + dx) / 2;
    const pill = measurePill(ed.label || '', 20);
    renderedEdges.push({
      key: `fwd-${idx}`,
      d: `M ${sx} ${sy} L ${dx} ${sy}`,
      lx: midX,
      ly: sy - (pill.h / 2 + 8),
      pill,
      dashed: false,
    });
  });

  // 2. Top skip-column orthogonal PlantUML transitions
  topArcEdges.forEach(({ ed, idx }, laneIdx) => {
    const src = posMap[ed.from];
    const dst = posMap[ed.to];
    const laneY = src.y - 30 - laneIdx * 46;
    const sx = src.cx + 20;
    const dx = dst.cx - 20;
    const sy = src.y - 1;
    const dy = dst.y - 8;
    const pill = measurePill(ed.label || '', 26);
    renderedEdges.push({
      key: `top-${idx}`,
      d: `M ${sx} ${sy} L ${sx} ${laneY} L ${dx} ${laneY} L ${dx} ${dy}`,
      lx: (sx + dx) / 2,
      ly: laneY,
      pill,
      dashed: false,
    });
  });

  // 3. Multi-row step-down transitions (orthogonal elbow)
  crossRowEdges.forEach(({ ed, idx }, cIdx) => {
    const src = posMap[ed.from];
    const dst = posMap[ed.to];
    const sx = src.cx;
    const sy = src.y + H + 1;
    const dx = dst.cx;
    const dy = dst.y - 8;
    const midY = sy + GY / 2 + ((cIdx % 2 === 0 ? -1 : 1) * 10);
    const pill = measurePill(ed.label || '', 24);
    renderedEdges.push({
      key: `row-${idx}`,
      d: `M ${sx} ${sy} L ${sx} ${midY} L ${dx} ${midY} L ${dx} ${dy}`,
      lx: (sx + dx) / 2,
      ly: midY,
      pill,
      dashed: false,
    });
  });

  // 4. Backward / feedback return loops (distinct orthogonal bottom lanes — zero collision, zero clipping!)
  bottomLoopEdges.forEach(({ ed, idx }, bIdx) => {
    const src = posMap[ed.from];
    const dst = posMap[ed.to];
    const isSelf = ed.from === ed.to;
    const baseRowBottom = Math.max(src.y, dst.y) + H;
    const laneY = baseRowBottom + 36 + bIdx * 48;
    const pill = measurePill(ed.label || '', 26);

    if (isSelf) {
      const sx = src.cx + 28;
      const dx = src.cx - 28;
      const sy = src.y + H + 1;
      const dy = src.y + H + 8;
      renderedEdges.push({
        key: `back-${idx}`,
        d: `M ${sx} ${sy} L ${sx} ${laneY} L ${dx} ${laneY} L ${dx} ${dy}`,
        lx: src.cx,
        ly: laneY,
        pill,
        dashed: true,
      });
    } else {
      const offsetSrc = bIdx % 2 === 0 ? -16 : 16;
      const offsetDst = bIdx % 2 === 0 ? 12 : -12;
      const sx = src.cx + offsetSrc;
      const dx = dst.cx + offsetDst;
      const sy = src.y + H + 1;
      const dy = dst.y + H + 8;
      renderedEdges.push({
        key: `back-${idx}`,
        d: `M ${sx} ${sy} L ${sx} ${laneY} L ${dx} ${laneY} L ${dx} ${dy}`,
        lx: (sx + dx) / 2,
        ly: laneY,
        pill,
        dashed: true,
      });
    }
  });

  const firstPos = posMap[safeNodes[0].id];

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-auto min-w-[600px]"
      role="img"
      aria-label="PlantUML state and architecture diagram"
    >
      <defs>
        <marker id={arrowId} markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
          <path d="M0,1 L8,4.5 L0,8 Z" fill={arrowStroke} />
        </marker>
      </defs>

      {/* UML Initial State Start Pseudostate [*] -> Node 1 */}
      {firstPos && (
        <g>
          <circle cx={firstPos.x - 36} cy={firstPos.cy} r="7.5" fill={umlDotFill} />
          <line
            x1={firstPos.x - 28}
            y1={firstPos.cy}
            x2={firstPos.x - 8}
            y2={firstPos.cy}
            stroke={arrowStroke}
            strokeWidth="2"
            markerEnd={`url(#${arrowId})`}
          />
        </g>
      )}

      {/* Draw edges behind nodes? Wait: paths terminate at node borders, pills sit strictly in whitespace lanes! */}
      {renderedEdges.map((item) => (
        <path
          key={item.key}
          d={item.d}
          fill="none"
          stroke={arrowStroke}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeDasharray={item.dashed ? '6 4' : undefined}
          markerEnd={`url(#${arrowId})`}
        />
      ))}

      {/* PlantUML State / Component Nodes */}
      {safeNodes.map((nd, idx) => {
        const pos = posMap[nd.id];
        const pal = getUmlPalette(nd.kind, isDark);
        const titleLines = wrapLines(nd.label, 20, 2);
        const subLines = wrapLines(nd.sub || '', 26, 2);
        const titleStartY = titleLines.length > 1 ? pos.y + 15 : pos.y + 23;

        return (
          <g key={nd.id}>
            {/* Subtle UML Drop Shadow */}
            <rect
              x={pos.x + 2}
              y={pos.y + 3}
              width={W}
              height={H}
              rx="10"
              fill={isDark ? 'rgba(0,0,0,0.45)' : 'rgba(46,15,29,0.08)'}
            />
            {/* Main State Container */}
            <rect
              x={pos.x}
              y={pos.y}
              width={W}
              height={H}
              rx="10"
              fill={pal.fill}
              stroke={pal.stroke}
              strokeWidth="2"
            />
            {/* UML Header Compartment */}
            <path
              d={`M ${pos.x} ${pos.y + 10} Q ${pos.x} ${pos.y} ${pos.x + 10} ${pos.y} L ${pos.x + W - 10} ${pos.y} Q ${pos.x + W} ${pos.y} ${pos.x + W} ${pos.y + 10} L ${pos.x + W} ${pos.y + HEADER_H} L ${pos.x} ${pos.y + HEADER_H} Z`}
              fill={pal.header}
            />
            {/* Horizontal UML Compartment Divider */}
            <line
              x1={pos.x}
              y1={pos.y + HEADER_H}
              x2={pos.x + W}
              y2={pos.y + HEADER_H}
              stroke={pal.stroke}
              strokeWidth="1.4"
            />

            {/* Step / State Index Badge */}
            <circle cx={pos.x + 18} cy={pos.y + HEADER_H / 2} r="9.5" fill={pal.badge} />
            <text
              x={pos.x + 18}
              y={pos.y + HEADER_H / 2 + 3.5}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {idx + 1}
            </text>

            {/* State Title */}
            <text x={pos.x + 34} y={titleStartY} fontSize="12.5" fontWeight="800" fill={pal.text}>
              {titleLines.map((ln, li) => (
                <tspan key={li} x={pos.x + 34} dy={li === 0 ? 0 : 14}>
                  {ln}
                </tspan>
              ))}
            </text>

            {/* Body Compartment Subtitle (Always neatly spaced, zero crowding!) */}
            {subLines.length > 0 ? (
              <text
                x={pos.cx}
                y={pos.y + HEADER_H + (subLines.length > 1 ? 22 : 31)}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill={pal.sub}
              >
                {subLines.map((ln, li) => (
                  <tspan key={li} x={pos.cx} dy={li === 0 ? 0 : 14}>
                    {ln}
                  </tspan>
                ))}
              </text>
            ) : (
              <text
                x={pos.cx}
                y={pos.y + HEADER_H + 31}
                textAnchor="middle"
                fontSize="10.5"
                fontStyle="italic"
                fill={pal.sub}
              >
                &lt;&lt;{pal.stereotype}&gt;&gt;
              </text>
            )}
          </g>
        );
      })}

      {/* Draw Edge Label Pills LAST so text is ALWAYS crisp, centered, and 100% readable */}
      {renderedEdges.map((item) => {
        if (!item.pill.lines.length) return null;
        const { w, h, lines } = item.pill;
        const textStartY = lines.length === 1 ? item.ly + 3.5 : item.ly - 3.5;

        return (
          <g key={`${item.key}-label`}>
            <rect
              x={item.lx - w / 2}
              y={item.ly - h / 2}
              width={w}
              height={h}
              rx="6"
              fill={pillFill}
              stroke={pillStroke}
              strokeWidth="1.2"
            />
            <text
              x={item.lx}
              y={textStartY}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill={pillText}
            >
              {lines.map((ln, li) => (
                <tspan key={li} x={item.lx} dy={li === 0 ? 0 : 12}>
                  {ln}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function PlantUmlSequenceSvg({ nodes, edges, isDark, arrowId }) {
  const actors = Array.isArray(nodes) ? nodes.slice(0, 6) : [];
  const steps = Array.isArray(edges) ? edges.slice(0, 8) : [];
  if (actors.length === 0) return null;

  // Measure widest message label so sequence columns expand gracefully with zero overlap
  let maxMsgWidth = 0;
  steps.forEach((st) => {
    const p = measurePill(st.label || '', 34);
    maxMsgWidth = Math.max(maxMsgWidth, p.w);
  });

  const boxW = 168;
  const boxH = 56;
  const colW = Math.max(225, Math.min(285, Math.round(maxMsgWidth * 0.78)));
  const padX = 36;
  const topY = 20;
  const rowStep = 62;
  const firstStepY = topY + boxH + 46;
  const bottomBoxY = firstStepY + Math.max(1, steps.length) * rowStep + 14;
  const svgW = padX * 2 + Math.max(0, actors.length - 1) * colW + boxW;
  const svgH = bottomBoxY + boxH + 20;

  const actorX = {};
  actors.forEach((a, i) => {
    const x = padX + i * colW;
    actorX[a.id] = { x, cx: x + boxW / 2 };
  });

  const lifelineColor = isDark ? '#475569' : '#FDA4AF';
  const arrowStroke = isDark ? '#FB7185' : '#BE185D';
  const labelBg = isDark ? '#1A1120' : '#FFFFFF';
  const labelBorder = isDark ? '#475569' : '#FECDD3';
  const labelText = isDark ? '#F8FAFC' : '#2E0F1D';

  const renderParticipant = (actor, yPos, keyPrefix) => {
    const pos = actorX[actor.id];
    const pal = getUmlPalette(actor.kind, isDark);
    const labelLines = wrapLines(actor.label || actor.id, 20, 2);
    const subLines = wrapLines(actor.sub || '', 22, 1);

    return (
      <g key={`${keyPrefix}-${actor.id}`}>
        <rect
          x={pos.x + 2}
          y={yPos + 2}
          width={boxW}
          height={boxH}
          rx="8"
          fill={isDark ? 'rgba(0,0,0,0.4)' : 'rgba(46,15,29,0.08)'}
        />
        <rect
          x={pos.x}
          y={yPos}
          width={boxW}
          height={boxH}
          rx="8"
          fill={pal.fill}
          stroke={pal.stroke}
          strokeWidth="1.8"
        />
        <text
          x={pos.cx}
          y={yPos + (labelLines.length > 1 ? 18 : 24)}
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill={pal.text}
        >
          {labelLines.map((ln, li) => (
            <tspan key={li} x={pos.cx} dy={li === 0 ? 0 : 13}>
              {ln}
            </tspan>
          ))}
        </text>
        {subLines[0] && (
          <text x={pos.cx} y={yPos + boxH - 10} textAnchor="middle" fontSize="10" fontWeight="600" fill={pal.sub}>
            {subLines[0]}
          </text>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-auto min-w-[600px]"
      role="img"
      aria-label="PlantUML sequence interaction diagram"
    >
      <defs>
        <marker id={arrowId} markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
          <path d="M0,1 L8,4.5 L0,8 Z" fill={arrowStroke} />
        </marker>
      </defs>

      {/* Lifelines between Top and Bottom PlantUML Participant Boxes */}
      {actors.map((actor) => {
        const pos = actorX[actor.id];
        return (
          <line
            key={`life-${actor.id}`}
            x1={pos.cx}
            y1={topY + boxH}
            x2={pos.cx}
            y2={bottomBoxY}
            stroke={lifelineColor}
            strokeWidth="2"
            strokeDasharray="6 5"
          />
        );
      })}

      {/* Top & Bottom Participant Headers (Standard PlantUML Sequence Format) */}
      {actors.map((actor) => renderParticipant(actor, topY, 'top'))}
      {actors.map((actor) => renderParticipant(actor, bottomBoxY, 'bot'))}

      {/* Sequence Messages */}
      {steps.map((step, i) => {
        const src = actorX[step.from];
        const dst = actorX[step.to];
        if (!src || !dst) return null;

        const y = firstStepY + i * rowStep;
        const goRight = dst.cx >= src.cx;
        const isReturn = dst.cx < src.cx;
        const x1 = src.cx + (goRight ? 4 : -4);
        const x2 = dst.cx + (goRight ? -9 : 9);
        const midX = (src.cx + dst.cx) / 2;
        const pill = measurePill(step.label || `Step ${i + 1}`, 34);
        const clampedCenterX = Math.max(padX + pill.w / 2, Math.min(svgW - padX - pill.w / 2, midX));
        const pillTopY = y - pill.h - 6;
        const textStartY = pill.lines.length === 1 ? pillTopY + 15.5 : pillTopY + 14;

        return (
          <g key={`seq-${i}`}>
            <line
              x1={x1}
              y1={y}
              x2={x2}
              y2={y}
              stroke={arrowStroke}
              strokeWidth="2.2"
              strokeDasharray={isReturn ? '6 4' : undefined}
              markerEnd={`url(#${arrowId})`}
            />
            <rect
              x={clampedCenterX - pill.w / 2}
              y={pillTopY}
              width={pill.w}
              height={pill.h}
              rx="6"
              fill={labelBg}
              stroke={labelBorder}
              strokeWidth="1.1"
            />
            <text x={clampedCenterX} y={textStartY} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={labelText}>
              {pill.lines.map((ln, li) => (
                <tspan key={li} x={clampedCenterX} dy={li === 0 ? 0 : 12}>
                  {ln}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function StructuredDiagram({ diagram, isDark }) {
  const [viewMode, setViewMode] = useState('visual');
  const [copiedSource, setCopiedSource] = useState(false);
  const uid = useId().replace(/:/g, '');
  const arrowId = `arrow-${uid}`;

  const plantUmlSource = useMemo(() => buildPlantUmlSource(diagram), [diagram]);

  if (!diagram || !Array.isArray(diagram.nodes) || diagram.nodes.length === 0) {
    return null;
  }

  const handleCopySource = async () => {
    try {
      await navigator.clipboard.writeText(plantUmlSource);
      setCopiedSource(true);
      setTimeout(() => setCopiedSource(false), 1800);
    } catch {
      setCopiedSource(false);
    }
  };

  return (
    <div
      className={`rounded-xl border overflow-hidden surface-card surface-hover ${
        isDark ? 'bg-[#120910]/95 border-rose-900/45' : 'bg-[#FFFDFD] border-rose-200/85'
      }`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b ${
          isDark ? 'bg-[#170D14]/90 border-rose-900/45' : 'bg-[#FFF5F7] border-rose-200/80'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <i className={`fas fa-diagram-project text-xs ${isDark ? 'text-rose-400' : 'text-[#E11D48]'}`} />
          <span className={`text-xs sm:text-sm font-extrabold truncate ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
            {diagram.title || 'PlantUML Architecture Diagram'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'visual' ? 'plantuml' : 'visual'))}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'plantuml'
                ? 'bg-[#E11D48] border-[#E11D48] text-white'
                : isDark
                ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:text-white'
                : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
            }`}
          >
            {viewMode === 'plantuml' ? 'Show UML Diagram' : '@startuml Source'}
          </button>
          <button
            type="button"
            onClick={handleCopySource}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
              isDark
                ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:text-white'
                : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
            }`}
          >
            <i className={`fas ${copiedSource ? 'fa-check text-emerald-500' : 'fa-copy'} mr-1`} />
            {copiedSource ? 'Copied' : 'Copy @startuml'}
          </button>
        </div>
      </div>

      {viewMode === 'visual' ? (
        <div className="p-4 sm:p-5 overflow-x-auto">
          {diagram.layout === 'sequence' ? (
            <PlantUmlSequenceSvg nodes={diagram.nodes} edges={diagram.edges} isDark={isDark} arrowId={arrowId} />
          ) : (
            <PlantUmlStateFlowSvg nodes={diagram.nodes} edges={diagram.edges} isDark={isDark} arrowId={arrowId} />
          )}
          {diagram.caption && (
            <p className={`mt-3 text-xs font-medium leading-relaxed ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
              {diagram.caption}
            </p>
          )}
        </div>
      ) : (
        <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto bg-[#120910] text-emerald-300">
          <code>{plantUmlSource}</code>
        </pre>
      )}
    </div>
  );
}
