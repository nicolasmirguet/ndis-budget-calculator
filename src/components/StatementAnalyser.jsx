import React, { useState, useMemo, useCallback } from 'react';
import { SUPPORTS, ALL, ITEM_CAT } from '../data/supports';
import { f$, calcDays, remainingDays, d2w, d2mo, fmtDate } from '../utils/calculations';

// ─── CSV Parser ─────────────────────────────────────────────────────
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };
  // detect delimiter
  const delim = (lines[0].match(/\t/g) || []).length > (lines[0].match(/,/g) || []).length ? '\t' : ',';
  const parse = line => {
    const fields = []; let cur = ''; let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { inQ = !inQ; continue; }
      if (c === delim && !inQ) { fields.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    fields.push(cur.trim());
    return fields;
  };
  const headers = parse(lines[0]);
  const rows = lines.slice(1).map(l => {
    const vals = parse(l);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = vals[i] || ''; });
    return obj;
  }).filter(r => Object.values(r).some(v => v));
  return { headers, rows };
}

// ─── Column Detection ───────────────────────────────────────────────
const COL_PATTERNS = {
  provider:    /provider|supplier|vendor|business|company|who/i,
  description: /description|support\s*item|item\s*name|service|line\s*item|support\s*type|category|claim\s*type/i,
  itemNumber:  /item\s*(number|no|num|code|#)|support\s*(number|no|#|code)|line\s*item\s*no/i,
  date:        /date|service\s*date|delivered|from\s*date|start|period/i,
  hours:       /hours?|qty|quantity|units?|duration/i,
  amount:      /amount|total|cost|price|paid|claimed|value|\$/i,
  category:    /budget\s*category|support\s*category|category|pool|component|budget\s*type/i,
  rate:        /rate|unit\s*price|price\s*per/i,
  status:      /status|state|payment/i,
};

function detectColumns(headers) {
  const mapping = {};
  for (const [role, pattern] of Object.entries(COL_PATTERNS)) {
    // prioritise exact-ish matches first
    const match = headers.find(h => pattern.test(h));
    if (match) mapping[role] = match;
  }
  // if amount not found, look for any numeric-looking column
  if (!mapping.amount) {
    const numCol = headers.find(h => /\$|amount|total|cost/i.test(h));
    if (numCol) mapping.amount = numCol;
  }
  return mapping;
}

// ─── Categorise line items ──────────────────────────────────────────
const CATEGORY_KEYWORDS = {};
// Build keyword lookup from SUPPORTS
Object.entries(SUPPORTS).forEach(([cat, purpose]) => {
  Object.values(purpose.groups).forEach(group => {
    group.items.forEach(item => {
      const keywords = item.name.toLowerCase().split(/[\s–\-,]+/).filter(w => w.length > 2);
      keywords.forEach(kw => {
        if (!CATEGORY_KEYWORDS[kw]) CATEGORY_KEYWORDS[kw] = [];
        CATEGORY_KEYWORDS[kw].push({ id: item.id, cat, name: item.name, groupLabel: group.label });
      });
    });
  });
});

function categoriseLine(desc, provider, catCol) {
  if (!desc && !provider && !catCol) return { cat: 'unknown', group: 'Unknown', match: null };
  const text = `${desc} ${provider} ${catCol}`.toLowerCase();

  // Check budget category column
  if (/core/i.test(catCol)) {
    return { cat: 'core', group: guessGroup(text, 'core'), match: null };
  }
  if (/capacity|cb/i.test(catCol)) {
    return { cat: 'cb', group: guessGroup(text, 'cb'), match: null };
  }

  // Direct keyword matching
  let bestMatch = null; let bestScore = 0;
  Object.entries(SUPPORTS).forEach(([cat, purpose]) => {
    Object.values(purpose.groups).forEach(group => {
      group.items.forEach(item => {
        const nameWords = item.name.toLowerCase().split(/[\s–\-,]+/).filter(w => w.length > 2);
        let score = 0;
        nameWords.forEach(w => { if (text.includes(w)) score++; });
        if (score > bestScore) {
          bestScore = score;
          bestMatch = { cat, group: group.label, match: item, score };
        }
      });
    });
  });

  if (bestMatch && bestScore >= 2) return bestMatch;

  // Broad category heuristics
  if (/therap|allied|ot\b|physio|speech|psych|counsel|diet|exercise\s*phys|social\s*work|occup/i.test(text))
    return { cat: 'cb', group: 'Therapy & Allied Health', match: null };
  if (/behavio|bsp|intervention/i.test(text))
    return { cat: 'cb', group: 'Behaviour Support', match: null };
  if (/support\s*coord|sc\s*l[123]|specialist\s*support/i.test(text))
    return { cat: 'cb', group: 'Support Coordination', match: null };
  if (/nurs|enrolled\s*nurse|registered\s*nurse/i.test(text))
    return { cat: 'cb', group: 'Nursing', match: null };
  if (/plan\s*manag/i.test(text))
    return { cat: 'cb', group: 'Plan Management', match: null };
  if (/clean|domestic|house|yard|garden|maintenance/i.test(text))
    return { cat: 'core', group: 'Household', match: null };
  if (/community|social|group\s*activ|access/i.test(text))
    return { cat: 'core', group: 'Community', match: null };
  if (/self[\s-]*care|daily\s*living|personal\s*care|assist|support\s*work/i.test(text))
    return { cat: 'core', group: 'Daily Living', match: null };
  if (/high\s*intensity|complex/i.test(text))
    return { cat: 'core', group: 'High Intensity', match: null };
  if (/travel|transport/i.test(text))
    return { cat: 'core', group: 'Travel', match: null };

  return bestMatch && bestScore >= 1 ? bestMatch : { cat: 'unknown', group: 'Uncategorised', match: null };
}

function guessGroup(text, cat) {
  if (cat === 'core') {
    if (/clean|domestic|house|yard/i.test(text)) return 'Household';
    if (/community|social|group/i.test(text)) return 'Community';
    if (/high\s*intensity|complex/i.test(text)) return 'High Intensity';
    return 'Daily Living';
  }
  if (/therap|allied|ot\b|physio|speech|psych/i.test(text)) return 'Therapy & Allied Health';
  if (/behavio|bsp/i.test(text)) return 'Behaviour Support';
  if (/coord|sc\b/i.test(text)) return 'Support Coordination';
  if (/nurs/i.test(text)) return 'Nursing';
  return 'Other';
}

// ─── PDF text extraction (pdf.js) ───────────────────────────────────
let pdfJsLoaded = false;
async function loadPdfJs() {
  if (pdfJsLoaded) return;
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      pdfJsLoaded = true;
      resolve();
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function extractPdfText(file) {
  await loadPdfJs();
  const buf = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lines = {};
    content.items.forEach(item => {
      const y = Math.round(item.transform[5]);
      if (!lines[y]) lines[y] = [];
      lines[y].push({ x: item.transform[4], text: item.str });
    });
    Object.keys(lines).sort((a, b) => b - a).forEach(y => {
      const sorted = lines[y].sort((a, b) => a.x - b.x);
      fullText += sorted.map(i => i.text).join(',') + '\n';
    });
    fullText += '\n';
  }
  return fullText;
}

// ─── Claude API Analysis ────────────────────────────────────────────
async function analyseWithClaude(parsedData, planContext) {
  const summary = JSON.stringify({
    lineItems: parsedData.slice(0, 80).map(l => ({
      provider: l.provider, description: l.description, amount: l.amount, hours: l.hours, date: l.date, category: l.detectedCat
    })),
    totals: { core: parsedData.filter(l => l.detectedCat === 'core').reduce((s, l) => s + l.amount, 0), cb: parsedData.filter(l => l.detectedCat === 'cb').reduce((s, l) => s + l.amount, 0) },
    plan: planContext
  });

  const response = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: `You are an NDIS budget analyst. Analyse this plan manager statement data and provide:
1. SPENDING SUMMARY: Total spent per category (Core vs CB) and per provider
2. BURN RATE: Weekly spending rate and whether it's sustainable for the remaining plan period
3. CONCERNS: Any overspending, unusual patterns, or providers billing at/above price limits
4. RECOMMENDATIONS: Actionable advice for budget management

Respond ONLY in JSON with this structure:
{"summary":"brief overview","burnRate":{"weekly":0,"monthly":0,"sustainable":true},"concerns":["..."],"recommendations":["..."],"providerInsights":[{"name":"...","totalSpent":0,"avgWeekly":0,"note":"..."}]}

Data: ${summary}`
      }]
    })
  });

  const data = await response.json();
  const text = data.content?.map(i => i.text || '').join('') || '';
  const clean = text.replace(/```json|```/g, '').trim();
  return JSON.parse(clean);
}


// ═══════════════════════════════════════════════════════════════════
// ─── COMPONENT ──────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════

export default function StatementAnalyser({ t, planStart, planEnd, coreScenarios, cbScenarios, coreActiveIdx, cbActiveIdx, region }) {
  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [rawData, setRawData] = useState(null);     // { headers, rows }
  const [colMap, setColMap] = useState({});
  const [parsedLines, setParsedLines] = useState([]); // categorised line items
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [showColMapping, setShowColMapping] = useState(false);

  const totDays = useMemo(() => calcDays(planStart, planEnd), [planStart, planEnd]);
  const remDays = useMemo(() => remainingDays(planStart, planEnd), [planStart, planEnd]);
  const elapsedDays = totDays - remDays;

  // Get budget allocations from calculator
  const coreBudget = parseFloat(coreScenarios?.[coreActiveIdx]?.budget) || 0;
  const cbBudget = parseFloat(cbScenarios?.[cbActiveIdx]?.budget) || 0;

  // ── File handling ──
  const handleFile = useCallback(async (f) => {
    setFile(f);
    setError('');
    setRawData(null);
    setParsedLines([]);
    setAiInsights(null);
    setAiError('');
    setParsing(true);

    try {
      let text;
      if (f.name.toLowerCase().endsWith('.pdf')) {
        text = await extractPdfText(f);
      } else {
        text = await f.text();
      }

      const { headers, rows } = parseCSV(text);
      if (rows.length === 0) { setError('No data rows found. Check file format.'); setParsing(false); return; }

      const mapping = detectColumns(headers);
      setColMap(mapping);
      setRawData({ headers, rows });

      // Process rows
      const lines = rows.map(row => {
        const provider = row[mapping.provider] || '';
        const description = row[mapping.description] || row[mapping.itemNumber] || '';
        const catCol = row[mapping.category] || '';
        const dateStr = row[mapping.date] || '';
        const rawAmount = row[mapping.amount] || '0';
        const rawHours = row[mapping.hours] || '0';
        const rawRate = row[mapping.rate] || '0';

        const amount = parseFloat(rawAmount.replace(/[$,\s]/g, '')) || 0;
        const hours = parseFloat(rawHours.replace(/[,\s]/g, '')) || 0;
        const rate = parseFloat(rawRate.replace(/[$,\s]/g, '')) || 0;

        const { cat, group, match } = categoriseLine(description, provider, catCol);

        return { provider, description, date: dateStr, amount, hours, rate, detectedCat: cat, group, matchedItem: match, raw: row };
      }).filter(l => l.amount > 0 || l.hours > 0);

      setParsedLines(lines);
    } catch (e) {
      setError(`Failed to parse file: ${e.message}`);
    }
    setParsing(false);
  }, []);

  const onDrop = useCallback((e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }, [handleFile]);
  const onFileInput = useCallback((e) => { const f = e.target.files[0]; if (f) handleFile(f); }, [handleFile]);

  // ── Re-process when column mapping changes ──
  const reprocess = useCallback(() => {
    if (!rawData) return;
    const lines = rawData.rows.map(row => {
      const provider = row[colMap.provider] || '';
      const description = row[colMap.description] || row[colMap.itemNumber] || '';
      const catCol = row[colMap.category] || '';
      const dateStr = row[colMap.date] || '';
      const rawAmount = row[colMap.amount] || '0';
      const rawHours = row[colMap.hours] || '0';
      const amount = parseFloat(rawAmount.replace(/[$,\s]/g, '')) || 0;
      const hours = parseFloat(rawHours.replace(/[,\s]/g, '')) || 0;
      const { cat, group, match } = categoriseLine(description, provider, catCol);
      return { provider, description, date: dateStr, amount, hours, rate: 0, detectedCat: cat, group, matchedItem: match, raw: row };
    }).filter(l => l.amount > 0 || l.hours > 0);
    setParsedLines(lines);
    setAiInsights(null);
  }, [rawData, colMap]);

  // ── Analytics ──
  const analytics = useMemo(() => {
    if (parsedLines.length === 0) return null;

    const coreLines = parsedLines.filter(l => l.detectedCat === 'core');
    const cbLines = parsedLines.filter(l => l.detectedCat === 'cb');
    const unknownLines = parsedLines.filter(l => l.detectedCat === 'unknown');

    const coreSpent = coreLines.reduce((s, l) => s + l.amount, 0);
    const cbSpent = cbLines.reduce((s, l) => s + l.amount, 0);
    const unknownSpent = unknownLines.reduce((s, l) => s + l.amount, 0);
    const totalSpent = coreSpent + cbSpent + unknownSpent;

    const coreHours = coreLines.reduce((s, l) => s + l.hours, 0);
    const cbHours = cbLines.reduce((s, l) => s + l.hours, 0);

    // Per provider
    const byProvider = {};
    parsedLines.forEach(l => {
      const key = l.provider || 'Unknown Provider';
      if (!byProvider[key]) byProvider[key] = { name: key, core: 0, cb: 0, unknown: 0, total: 0, hours: 0, lines: 0 };
      byProvider[key][l.detectedCat] += l.amount;
      byProvider[key].total += l.amount;
      byProvider[key].hours += l.hours;
      byProvider[key].lines++;
    });
    const providers = Object.values(byProvider).sort((a, b) => b.total - a.total);

    // Per group
    const byGroup = {};
    parsedLines.forEach(l => {
      const key = `${l.detectedCat}|${l.group}`;
      if (!byGroup[key]) byGroup[key] = { cat: l.detectedCat, group: l.group, total: 0, hours: 0 };
      byGroup[key].total += l.amount;
      byGroup[key].hours += l.hours;
    });
    const groups = Object.values(byGroup).sort((a, b) => b.total - a.total);

    // Burn rate
    const weeksElapsed = elapsedDays > 0 ? elapsedDays / 7 : 1;
    const weeksRemaining = remDays / 7;
    const weeklyBurn = totalSpent / weeksElapsed;
    const coreWeeklyBurn = coreSpent / weeksElapsed;
    const cbWeeklyBurn = cbSpent / weeksElapsed;

    const coreProjected = coreBudget > 0 ? coreWeeklyBurn * (totDays / 7) : 0;
    const cbProjected = cbBudget > 0 ? cbWeeklyBurn * (totDays / 7) : 0;

    const coreRemaining = coreBudget - coreSpent;
    const cbRemaining = cbBudget - cbSpent;

    // Sustainable weekly rate for remaining period
    const coreSustainableWeekly = weeksRemaining > 0 ? coreRemaining / weeksRemaining : 0;
    const cbSustainableWeekly = weeksRemaining > 0 ? cbRemaining / weeksRemaining : 0;

    return {
      totalSpent, coreSpent, cbSpent, unknownSpent,
      coreHours, cbHours,
      coreRemaining, cbRemaining,
      coreProjected, cbProjected,
      weeklyBurn, coreWeeklyBurn, cbWeeklyBurn,
      coreSustainableWeekly, cbSustainableWeekly,
      weeksElapsed, weeksRemaining,
      providers, groups, unknownLines,
      lineCount: parsedLines.length,
    };
  }, [parsedLines, coreBudget, cbBudget, elapsedDays, remDays, totDays]);

  // ── AI Analysis ──
  const runAiAnalysis = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const insights = await analyseWithClaude(parsedLines, {
        planStart, planEnd, coreBudget, cbBudget, region,
        daysElapsed: elapsedDays, daysRemaining: remDays,
      });
      setAiInsights(insights);
    } catch (e) {
      setAiError(`AI analysis failed: ${e.message}. This feature works best inside Claude.ai artifacts.`);
    }
    setAiLoading(false);
  };

  // ── Styles ──
  const card = { background: t.cardBg, border: `1px solid ${t.cardBorder}`, borderRadius: '14px', padding: '16px 18px', marginBottom: '14px' };
  const statBox = { background: t.subtleSurface3, borderRadius: '10px', padding: '10px 14px', textAlign: 'center', flex: '1 1 120px' };
  const statVal = { fontSize: '20px', fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" };
  const statLabel = { fontSize: '9.5px', color: t.subtleColor, textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '2px' };

  // ═══════════════════════════════════════════════════════════════════
  // ─── RENDER ───────────────────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════

  return (
    <div>
      {/* ── UPLOAD AREA ── */}
      {parsedLines.length === 0 && (
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          style={{
            ...card,
            border: dragOver ? `2px dashed ${t.accentPurple}` : `2px dashed ${t.cardBorder}`,
            background: dragOver ? 'rgba(139,92,246,0.06)' : t.cardBg,
            textAlign: 'center', padding: '50px 30px', cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          onClick={() => document.getElementById('stmt-file-input').click()}
        >
          <input id="stmt-file-input" type="file" accept=".csv,.tsv,.pdf,.xlsx,.xls" onChange={onFileInput} style={{ display: 'none' }} />
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>{parsing ? '⏳' : '📄'}</div>
          <div style={{ fontSize: '16px', fontWeight: 700, color: t.pageColor, marginBottom: '6px' }}>
            {parsing ? 'Parsing statement...' : 'Drop your plan manager statement here'}
          </div>
          <div style={{ fontSize: '12px', color: t.mutedColor }}>
            Supports CSV, TSV, and PDF formats from any plan manager (Leap in!, Plan Tracker, Canny, MYP, etc.)
          </div>
          <div style={{ marginTop: '14px' }}>
            <span style={{ padding: '8px 20px', borderRadius: '8px', background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.25)', color: '#a78bfa', fontSize: '13px', fontWeight: 600 }}>
              Browse files
            </span>
          </div>
        </div>
      )}

      {error && (
        <div style={{ ...card, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: '13px' }}>
          ⚠ {error}
        </div>
      )}

      {/* ── RESULTS DASHBOARD ── */}
      {analytics && (
        <>
          {/* File info + reset */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '14px' }}>📊</span>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: t.pageColor }}>{file?.name}</div>
                <div style={{ fontSize: '11px', color: t.mutedColor }}>{analytics.lineCount} line items parsed · {analytics.providers.length} providers</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button onClick={() => setShowColMapping(!showColMapping)} style={{ padding: '6px 12px', borderRadius: '7px', border: `1px solid ${t.accentPurpleBorder}`, background: t.accentPurpleBg, color: t.accentPurple, cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}>
                🔧 Column Mapping
              </button>
              <button onClick={() => { setFile(null); setRawData(null); setParsedLines([]); setAiInsights(null); setError(''); }} style={{ padding: '6px 12px', borderRadius: '7px', border: '1px solid rgba(239,68,68,0.2)', background: 'transparent', color: '#f87171', cursor: 'pointer', fontSize: '11px' }}>
                ✕ Clear
              </button>
            </div>
          </div>

          {/* Column mapping editor */}
          {showColMapping && rawData && (
            <div style={{ ...card, background: 'rgba(139,92,246,0.04)', border: '1px solid rgba(139,92,246,0.15)' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#c4b5fd', marginBottom: '10px' }}>Column Mapping — adjust if auto-detection was wrong</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '8px' }}>
                {Object.entries(COL_PATTERNS).map(([role]) => (
                  <div key={role} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <label style={{ fontSize: '10px', color: t.labelColor, textTransform: 'uppercase', fontWeight: 600 }}>{role}</label>
                    <select value={colMap[role] || ''} onChange={e => { setColMap(prev => ({ ...prev, [role]: e.target.value })); }}
                      style={{ padding: '5px 8px', borderRadius: '6px', background: t.inputBg, border: `1px solid ${t.inputBorder}`, color: t.inputColor, fontSize: '11px', outline: 'none' }}>
                      <option value="">— not mapped —</option>
                      {rawData.headers.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <button onClick={reprocess} style={{ marginTop: '10px', padding: '7px 16px', borderRadius: '7px', border: 'none', background: 'rgba(139,92,246,0.2)', color: '#c4b5fd', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>
                ↻ Re-process with new mapping
              </button>
            </div>
          )}

          {/* ── SPENDING OVERVIEW ── */}
          <div style={card}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>💰 Spending Overview</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <div style={statBox}>
                <div style={{ ...statVal, color: t.pageColor }}>{f$(analytics.totalSpent)}</div>
                <div style={statLabel}>Total Spent</div>
              </div>
              <div style={statBox}>
                <div style={{ ...statVal, color: '#93c5fd' }}>{f$(analytics.coreSpent)}</div>
                <div style={statLabel}>Core Spent</div>
              </div>
              <div style={statBox}>
                <div style={{ ...statVal, color: '#6ee7b7' }}>{f$(analytics.cbSpent)}</div>
                <div style={statLabel}>CB Spent</div>
              </div>
              {analytics.unknownSpent > 0 && (
                <div style={statBox}>
                  <div style={{ ...statVal, color: '#fbbf24' }}>{f$(analytics.unknownSpent)}</div>
                  <div style={statLabel}>Uncategorised</div>
                </div>
              )}
            </div>

            {/* Budget comparison */}
            {(coreBudget > 0 || cbBudget > 0) && (
              <div style={{ marginTop: '8px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: t.labelColor, marginBottom: '8px' }}>Budget vs Actual</div>
                {coreBudget > 0 && (
                  <div style={{ marginBottom: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                      <span style={{ color: '#93c5fd', fontWeight: 600 }}>Core Supports</span>
                      <span style={{ color: analytics.coreRemaining < 0 ? '#f87171' : '#6ee7b7', fontWeight: 600 }}>
                        {analytics.coreRemaining < 0 ? `⚠ Over by ${f$(Math.abs(analytics.coreRemaining))}` : `${f$(analytics.coreRemaining)} remaining`}
                      </span>
                    </div>
                    <div style={{ height: '8px', borderRadius: '4px', background: t.progressTrack, overflow: 'hidden' }}>
                      <div style={{ height: '100%', borderRadius: '4px', width: `${Math.min((analytics.coreSpent / coreBudget) * 100, 100)}%`, background: analytics.coreSpent / coreBudget > 0.9 ? 'linear-gradient(90deg, #2563eb, #ef4444)' : 'linear-gradient(90deg, #2563eb, #3b82f6)', transition: 'width 0.3s' }} />
                    </div>
                    <div style={{ fontSize: '10px', color: t.subtleColor, marginTop: '3px' }}>
                      {f$(analytics.coreSpent)} of {f$(coreBudget)} ({((analytics.coreSpent / coreBudget) * 100).toFixed(1)}%)
                    </div>
                  </div>
                )}
                {cbBudget > 0 && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                      <span style={{ color: '#6ee7b7', fontWeight: 600 }}>Capacity Building</span>
                      <span style={{ color: analytics.cbRemaining < 0 ? '#f87171' : '#6ee7b7', fontWeight: 600 }}>
                        {analytics.cbRemaining < 0 ? `⚠ Over by ${f$(Math.abs(analytics.cbRemaining))}` : `${f$(analytics.cbRemaining)} remaining`}
                      </span>
                    </div>
                    <div style={{ height: '8px', borderRadius: '4px', background: t.progressTrack, overflow: 'hidden' }}>
                      <div style={{ height: '100%', borderRadius: '4px', width: `${Math.min((analytics.cbSpent / cbBudget) * 100, 100)}%`, background: analytics.cbSpent / cbBudget > 0.9 ? 'linear-gradient(90deg, #059669, #ef4444)' : 'linear-gradient(90deg, #059669, #10b981)', transition: 'width 0.3s' }} />
                    </div>
                    <div style={{ fontSize: '10px', color: t.subtleColor, marginTop: '3px' }}>
                      {f$(analytics.cbSpent)} of {f$(cbBudget)} ({((analytics.cbSpent / cbBudget) * 100).toFixed(1)}%)
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── BURN RATE ── */}
          {totDays > 0 && (
            <div style={card}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>🔥 Burn Rate & Sustainability</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                <div style={statBox}>
                  <div style={{ ...statVal, color: '#fbbf24' }}>{f$(analytics.weeklyBurn)}</div>
                  <div style={statLabel}>Current $/week</div>
                </div>
                {coreBudget > 0 && (
                  <div style={statBox}>
                    <div style={{ ...statVal, color: analytics.coreWeeklyBurn > analytics.coreSustainableWeekly * 1.1 ? '#f87171' : '#34d399', fontSize: '16px' }}>
                      {f$(analytics.coreWeeklyBurn)}
                    </div>
                    <div style={statLabel}>Core $/week</div>
                    <div style={{ fontSize: '9px', color: analytics.coreWeeklyBurn > analytics.coreSustainableWeekly * 1.1 ? '#f87171' : '#6ee7b7', marginTop: '2px' }}>
                      {analytics.coreSustainableWeekly > 0 ? `Target: ${f$(analytics.coreSustainableWeekly)}/wk` : ''}
                    </div>
                  </div>
                )}
                {cbBudget > 0 && (
                  <div style={statBox}>
                    <div style={{ ...statVal, color: analytics.cbWeeklyBurn > analytics.cbSustainableWeekly * 1.1 ? '#f87171' : '#34d399', fontSize: '16px' }}>
                      {f$(analytics.cbWeeklyBurn)}
                    </div>
                    <div style={statLabel}>CB $/week</div>
                    <div style={{ fontSize: '9px', color: analytics.cbWeeklyBurn > analytics.cbSustainableWeekly * 1.1 ? '#f87171' : '#6ee7b7', marginTop: '2px' }}>
                      {analytics.cbSustainableWeekly > 0 ? `Target: ${f$(analytics.cbSustainableWeekly)}/wk` : ''}
                    </div>
                  </div>
                )}
                <div style={statBox}>
                  <div style={{ ...statVal, color: t.accentPurple, fontSize: '16px' }}>{analytics.weeksElapsed.toFixed(1)} wks</div>
                  <div style={statLabel}>Elapsed</div>
                </div>
                <div style={statBox}>
                  <div style={{ ...statVal, color: t.labelColor, fontSize: '16px' }}>{analytics.weeksRemaining.toFixed(1)} wks</div>
                  <div style={statLabel}>Remaining</div>
                </div>
              </div>

              {/* Projected outcome */}
              {coreBudget > 0 && (
                <div style={{ fontSize: '11px', color: t.labelColor, marginBottom: '4px', display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span style={{ color: analytics.coreProjected > coreBudget ? '#f87171' : '#34d399', fontWeight: 700, fontSize: '13px' }}>
                    {analytics.coreProjected > coreBudget ? '⚠' : '✓'}
                  </span>
                  <span>
                    Core projected full-plan spend: <strong style={{ color: analytics.coreProjected > coreBudget ? '#f87171' : '#34d399' }}>{f$(analytics.coreProjected)}</strong> vs budget {f$(coreBudget)}
                    {analytics.coreProjected > coreBudget
                      ? <span style={{ color: '#f87171' }}> — overspend by {f$(analytics.coreProjected - coreBudget)}</span>
                      : <span style={{ color: '#6ee7b7' }}> — within budget</span>}
                  </span>
                </div>
              )}
              {cbBudget > 0 && (
                <div style={{ fontSize: '11px', color: t.labelColor, display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span style={{ color: analytics.cbProjected > cbBudget ? '#f87171' : '#34d399', fontWeight: 700, fontSize: '13px' }}>
                    {analytics.cbProjected > cbBudget ? '⚠' : '✓'}
                  </span>
                  <span>
                    CB projected full-plan spend: <strong style={{ color: analytics.cbProjected > cbBudget ? '#f87171' : '#34d399' }}>{f$(analytics.cbProjected)}</strong> vs budget {f$(cbBudget)}
                    {analytics.cbProjected > cbBudget
                      ? <span style={{ color: '#f87171' }}> — overspend by {f$(analytics.cbProjected - cbBudget)}</span>
                      : <span style={{ color: '#6ee7b7' }}> — within budget</span>}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ── PROVIDER BREAKDOWN ── */}
          <div style={card}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>👥 Provider Breakdown</div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${t.cardBorder}` }}>
                    <th style={{ textAlign: 'left', padding: '8px', color: t.labelColor, fontWeight: 600 }}>Provider</th>
                    <th style={{ textAlign: 'right', padding: '8px', color: '#93c5fd', fontWeight: 600 }}>Core</th>
                    <th style={{ textAlign: 'right', padding: '8px', color: '#6ee7b7', fontWeight: 600 }}>CB</th>
                    <th style={{ textAlign: 'right', padding: '8px', color: t.pageColor, fontWeight: 600 }}>Total</th>
                    <th style={{ textAlign: 'right', padding: '8px', color: '#fbbf24', fontWeight: 600 }}>Hours</th>
                    <th style={{ textAlign: 'right', padding: '8px', color: t.subtleColor, fontWeight: 600 }}>Claims</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.providers.map(p => (
                    <tr key={p.name} style={{ borderBottom: `1px solid ${t.cardBorder}40` }}>
                      <td style={{ padding: '7px 8px', color: t.pageColor, fontWeight: 500, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', color: '#93c5fd', fontFamily: "'JetBrains Mono', monospace" }}>{p.core > 0 ? f$(p.core) : '–'}</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', color: '#6ee7b7', fontFamily: "'JetBrains Mono', monospace" }}>{p.cb > 0 ? f$(p.cb) : '–'}</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', color: t.pageColor, fontWeight: 600, fontFamily: "'JetBrains Mono', monospace" }}>{f$(p.total)}</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', color: '#fbbf24', fontFamily: "'JetBrains Mono', monospace" }}>{p.hours > 0 ? `${p.hours.toFixed(1)}h` : '–'}</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', color: t.subtleColor }}>{p.lines}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── CATEGORY BREAKDOWN ── */}
          <div style={card}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>📂 Category Breakdown</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {analytics.groups.map(g => (
                <div key={`${g.cat}|${g.group}`} style={{
                  background: g.cat === 'core' ? 'rgba(37,99,235,0.06)' : g.cat === 'cb' ? 'rgba(5,150,105,0.06)' : 'rgba(251,191,36,0.06)',
                  border: `1px solid ${g.cat === 'core' ? 'rgba(37,99,235,0.15)' : g.cat === 'cb' ? 'rgba(5,150,105,0.15)' : 'rgba(251,191,36,0.15)'}`,
                  borderRadius: '10px', padding: '10px 14px', minWidth: '140px', flex: '1 1 140px',
                }}>
                  <div style={{ fontSize: '9px', textTransform: 'uppercase', color: g.cat === 'core' ? '#93c5fd' : g.cat === 'cb' ? '#6ee7b7' : '#fbbf24', fontWeight: 700, letterSpacing: '0.5px' }}>
                    {g.cat === 'core' ? 'CORE' : g.cat === 'cb' ? 'CB' : '?'} · {g.group}
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: 700, color: t.pageColor, fontFamily: "'JetBrains Mono', monospace", marginTop: '4px' }}>{f$(g.total)}</div>
                  {g.hours > 0 && <div style={{ fontSize: '11px', color: t.mutedColor, marginTop: '2px' }}>{g.hours.toFixed(1)} hours</div>}
                </div>
              ))}
            </div>
          </div>

          {/* ── UNCATEGORISED ITEMS ── */}
          {analytics.unknownLines.length > 0 && (
            <div style={{ ...card, background: 'rgba(251,191,36,0.04)', border: '1px solid rgba(251,191,36,0.15)' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#fbbf24', marginBottom: '8px' }}>⚠ {analytics.unknownLines.length} Uncategorised Items ({f$(analytics.unknownSpent)})</div>
              <div style={{ fontSize: '11px', color: t.mutedColor, marginBottom: '8px' }}>These items couldn't be matched to a known support category. Check the column mapping or use AI analysis for better categorisation.</div>
              <div style={{ maxHeight: '200px', overflow: 'auto' }}>
                {analytics.unknownLines.slice(0, 20).map((l, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: `1px solid ${t.cardBorder}30`, fontSize: '11px' }}>
                    <span style={{ color: t.labelColor }}>{l.provider} — {l.description || '(no description)'}</span>
                    <span style={{ color: '#fbbf24', fontFamily: "'JetBrains Mono', monospace", whiteSpace: 'nowrap', marginLeft: '12px' }}>{f$(l.amount)}</span>
                  </div>
                ))}
                {analytics.unknownLines.length > 20 && <div style={{ fontSize: '10px', color: t.subtleColor, marginTop: '6px' }}>...and {analytics.unknownLines.length - 20} more</div>}
              </div>
            </div>
          )}

          {/* ── AI ANALYSIS ── */}
          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor }}>🤖 AI-Powered Analysis</div>
                <div style={{ fontSize: '11px', color: t.mutedColor, marginTop: '2px' }}>Send your data to Claude for deeper insights, concerns, and recommendations</div>
              </div>
              <button onClick={runAiAnalysis} disabled={aiLoading} style={{
                padding: '9px 20px', borderRadius: '9px', border: 'none', cursor: aiLoading ? 'wait' : 'pointer',
                background: 'linear-gradient(135deg, rgba(139,92,246,0.25), rgba(99,102,241,0.25))',
                color: '#c4b5fd', fontSize: '13px', fontWeight: 700, opacity: aiLoading ? 0.6 : 1,
              }}>
                {aiLoading ? '⏳ Analysing...' : '✨ Analyse with AI'}
              </button>
            </div>

            {aiError && <div style={{ marginTop: '10px', fontSize: '11px', color: '#f87171', background: 'rgba(239,68,68,0.06)', borderRadius: '8px', padding: '8px 12px' }}>{aiError}</div>}

            {aiInsights && (
              <div style={{ marginTop: '14px' }}>
                {/* Summary */}
                <div style={{ background: 'rgba(139,92,246,0.06)', borderRadius: '10px', padding: '12px 14px', marginBottom: '10px' }}>
                  <div style={{ fontSize: '12px', color: t.pageColor, lineHeight: 1.6 }}>{aiInsights.summary}</div>
                </div>

                {/* Burn rate insight */}
                {aiInsights.burnRate && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                    <div style={{ ...statBox, flex: '1 1 auto' }}>
                      <div style={{ ...statVal, fontSize: '16px', color: aiInsights.burnRate.sustainable ? '#34d399' : '#f87171' }}>
                        {aiInsights.burnRate.sustainable ? '✓ Sustainable' : '⚠ At Risk'}
                      </div>
                      <div style={statLabel}>AI Assessment</div>
                    </div>
                  </div>
                )}

                {/* Concerns */}
                {aiInsights.concerns?.length > 0 && (
                  <div style={{ marginBottom: '10px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#f87171', marginBottom: '6px' }}>⚠ Concerns</div>
                    {aiInsights.concerns.map((c, i) => (
                      <div key={i} style={{ fontSize: '11.5px', color: t.labelColor, padding: '4px 0', paddingLeft: '14px', borderLeft: '2px solid rgba(239,68,68,0.3)', marginBottom: '4px', lineHeight: 1.5 }}>{c}</div>
                    ))}
                  </div>
                )}

                {/* Recommendations */}
                {aiInsights.recommendations?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#34d399', marginBottom: '6px' }}>💡 Recommendations</div>
                    {aiInsights.recommendations.map((r, i) => (
                      <div key={i} style={{ fontSize: '11.5px', color: t.labelColor, padding: '4px 0', paddingLeft: '14px', borderLeft: '2px solid rgba(52,211,153,0.3)', marginBottom: '4px', lineHeight: 1.5 }}>{r}</div>
                    ))}
                  </div>
                )}

                {/* Provider insights */}
                {aiInsights.providerInsights?.length > 0 && (
                  <div style={{ marginTop: '10px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: t.accentPurple, marginBottom: '6px' }}>Provider Insights</div>
                    {aiInsights.providerInsights.map((p, i) => (
                      <div key={i} style={{ fontSize: '11px', color: t.labelColor, padding: '5px 10px', background: t.subtleSurface3, borderRadius: '6px', marginBottom: '4px', lineHeight: 1.5 }}>
                        <strong style={{ color: t.pageColor }}>{p.name}</strong> — {p.note}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* HINT */}
          <div style={{ fontSize: '10.5px', color: t.subtleColor, textAlign: 'center', marginTop: '16px', lineHeight: 1.6 }}>
            💡 <strong style={{ color: t.mutedColor }}>Tip:</strong> Set your plan dates and pool budgets in the Calculator tab first — the analyser will compare actual spending against your planned allocations and show projected sustainability.
          </div>
        </>
      )}

      {/* EMPTY STATE (no file, no results) */}
      {!file && parsedLines.length === 0 && !error && (
        <div style={{ ...card, textAlign: 'center', padding: '30px 20px', marginTop: '14px' }}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: t.mutedColor, marginBottom: '10px' }}>How it works</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', textAlign: 'center' }}>
            {[
              { icon: '📄', title: 'Upload statement', desc: 'CSV or PDF from your plan manager' },
              { icon: '🔍', title: 'Auto-categorise', desc: 'Line items matched to NDIS support categories' },
              { icon: '📊', title: 'See the picture', desc: 'Spend vs budget, burn rate, projections' },
              { icon: '🤖', title: 'AI insights', desc: 'Claude analyses concerns & recommendations' },
            ].map(s => (
              <div key={s.title} style={{ padding: '14px 10px' }}>
                <div style={{ fontSize: '24px', marginBottom: '6px' }}>{s.icon}</div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: t.pageColor }}>{s.title}</div>
                <div style={{ fontSize: '11px', color: t.mutedColor, marginTop: '3px' }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
