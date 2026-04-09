import React, { useState, useMemo, useCallback } from 'react';
import { SUPPORTS, ALL, ITEM_CAT } from '../data/supports';
import { f$, calcDays, d2w, d2mo, newAlloc } from '../utils/calculations';

// ─── Support item lookup by category keyword ────────────────────────
const CATEGORY_MAP = [
  // Core
  { pattern: /self[\s-]*care|daily\s*life|daily\s*living|personal\s*care|assist.*daily/i, cat: 'core', defaultId: 'sc_wd', group: 'Daily Living – Standard' },
  { pattern: /high\s*intensity|complex\s*daily/i, cat: 'core', defaultId: 'hi_wd', group: 'Daily Living – High Intensity' },
  { pattern: /clean|house\s*clean/i, cat: 'core', defaultId: 'cleaning', group: 'Household' },
  { pattern: /domestic|household/i, cat: 'core', defaultId: 'domestic', group: 'Household' },
  { pattern: /yard|garden|maintenance/i, cat: 'core', defaultId: 'yard', group: 'Household' },
  { pattern: /community|social.*particip|social.*community/i, cat: 'core', defaultId: 'com_wd', group: 'Community Participation' },
  { pattern: /group\s*activ/i, cat: 'core', defaultId: 'grp_wd', group: 'Community Participation' },
  { pattern: /sleepover|overnight/i, cat: 'core', defaultId: 'sleepover', group: 'Household' },
  { pattern: /intensive.*complex.*behav|icbs/i, cat: 'core', defaultId: 'icbs_wd', group: 'Intensive & Complex Behaviour' },
  // CB — specific therapies
  { pattern: /occupational\s*therap/i, cat: 'cb', defaultId: 'ot', group: 'Therapy' },
  { pattern: /physiother/i, cat: 'cb', defaultId: 'physio', group: 'Therapy' },
  { pattern: /speech/i, cat: 'cb', defaultId: 'speech', group: 'Therapy' },
  { pattern: /psycholog/i, cat: 'cb', defaultId: 'psych', group: 'Therapy' },
  { pattern: /counsel/i, cat: 'cb', defaultId: 'counsellor', group: 'Therapy' },
  { pattern: /diet/i, cat: 'cb', defaultId: 'dietitian', group: 'Therapy' },
  { pattern: /podiatr/i, cat: 'cb', defaultId: 'podiatrist', group: 'Therapy' },
  { pattern: /exercise\s*phys/i, cat: 'cb', defaultId: 'ep', group: 'Therapy' },
  { pattern: /social\s*work/i, cat: 'cb', defaultId: 'sw', group: 'Therapy' },
  { pattern: /art\s*therap/i, cat: 'cb', defaultId: 'art_th', group: 'Therapy' },
  { pattern: /music\s*therap/i, cat: 'cb', defaultId: 'music_th', group: 'Therapy' },
  { pattern: /personal\s*train/i, cat: 'cb', defaultId: 'pt', group: 'Therapy' },
  // CB — generic therapy bucket
  { pattern: /therap|allied\s*health|daily\s*activit.*capacity|improved\s*daily|cb.*daily/i, cat: 'cb', defaultId: 'ot', group: 'Therapy (General)' },
  { pattern: /behavio.*support|specialist.*behav|positive\s*behav/i, cat: 'cb', defaultId: 'bsp', group: 'Behaviour Support' },
  { pattern: /support\s*coord.*level\s*3|specialist\s*support\s*coord/i, cat: 'cb', defaultId: 'sc3', group: 'Support Coordination' },
  { pattern: /support\s*coord.*level\s*2|coordination\s*of\s*support/i, cat: 'cb', defaultId: 'sc2', group: 'Support Coordination' },
  { pattern: /support\s*connect|support\s*coord.*level\s*1/i, cat: 'cb', defaultId: 'sc1', group: 'Support Coordination' },
  { pattern: /support\s*coord/i, cat: 'cb', defaultId: 'sc2', group: 'Support Coordination' },
  { pattern: /psychosocial\s*recovery/i, cat: 'cb', defaultId: 'prc', group: 'Support Coordination' },
  { pattern: /nurs.*practit/i, cat: 'cb', defaultId: 'np_wd', group: 'Nursing' },
  { pattern: /registered\s*nurs/i, cat: 'cb', defaultId: 'rn_wd', group: 'Nursing' },
  { pattern: /enrolled\s*nurs/i, cat: 'cb', defaultId: 'en_wd', group: 'Nursing' },
  { pattern: /nurs/i, cat: 'cb', defaultId: 'rn_wd', group: 'Nursing' },
  { pattern: /plan\s*manag/i, cat: 'cb', defaultId: 'plan_mgmt', group: 'Plan Management' },
  { pattern: /employ/i, cat: 'cb', defaultId: 'employ', group: 'Employment' },
  { pattern: /skill\s*dev|train.*carer|parent.*train/i, cat: 'cb', defaultId: 'skill', group: 'Other CB' },
  { pattern: /improved\s*health|health.*wellbeing/i, cat: 'cb', defaultId: 'ep', group: 'Therapy' },
  { pattern: /improved\s*life\s*choice/i, cat: 'cb', defaultId: 'plan_mgmt', group: 'Plan Management' },
  { pattern: /improved\s*relationship/i, cat: 'cb', defaultId: 'counsellor', group: 'Therapy' },
  { pattern: /improved\s*living/i, cat: 'cb', defaultId: 'ot', group: 'Therapy' },
];

function matchCategory(description) {
  const text = (description || '').toLowerCase();
  for (const m of CATEGORY_MAP) {
    if (m.pattern.test(text)) return m;
  }
  return null;
}

// ─── All selectable support items flat list ─────────────────────────
const ALL_ITEMS = [];
Object.entries(SUPPORTS).forEach(([cat, purpose]) => {
  Object.values(purpose.groups).forEach(group => {
    group.items.forEach(item => {
      ALL_ITEMS.push({ ...item, cat, groupLabel: group.label });
    });
  });
});

// ─── PDF text extraction (reuse pdf.js) ─────────────────────────────
let pdfJsLoaded = false;
async function loadPdfJs() {
  if (pdfJsLoaded || window.pdfjsLib) { pdfJsLoaded = true; return; }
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
    fullText += content.items.map(item => item.str).join(' ') + '\n';
  }
  return fullText;
}

// ─── Claude API parsing ─────────────────────────────────────────────
async function parseWithClaude(text) {
  const response = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: `You are an NDIS budget parser. Extract ALL budget line items from this NDIS plan/budget breakdown document.

For each line item, extract:
- description: the support category or item name exactly as written
- amount: the dollar amount as a number (no $ sign)
- pool: "core" or "cb" (capacity building) or "capital"

Common NDIS budget categories:
- Core: Assistance with Daily Life, Assistance with Social & Community Participation, Consumables, Transport
- Capacity Building (CB): CB Daily Activities (therapy), Support Coordination, Improved Living Arrangements, Increased Social & Community, Finding & Keeping a Job, Improved Health & Wellbeing, Improved Life Choices (plan management), Improved Relationships, Improved Daily Living
- Capital: Assistive Technology, Home Modifications

Respond ONLY with a JSON array, no other text:
[{"description":"...","amount":0,"pool":"core"}]

If you can identify specific therapy types mentioned (e.g. OT, speech, physio), list them as separate items with their amounts. If a lump sum is given for therapy without specific split, keep it as one item.

Document text:
${text.slice(0, 8000)}`
      }]
    })
  });
  const data = await response.json();
  const raw = data.content?.map(i => i.text || '').join('') || '[]';
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

// ─── Manual text parsing fallback ───────────────────────────────────
function parseTextFallback(text) {
  const items = [];
  // Look for patterns like "Category Name $XX,XXX.XX" or "Category Name: $XX,XXX"
  const lines = text.split(/\n/);
  for (const line of lines) {
    const match = line.match(/(.+?)\s*\$?\s*([\d,]+\.?\d*)\s*$/);
    if (match) {
      const desc = match[1].replace(/[:\-–|]+$/, '').trim();
      const amount = parseFloat(match[2].replace(/,/g, ''));
      if (amount > 0 && desc.length > 2) {
        const catMatch = matchCategory(desc);
        items.push({
          description: desc,
          amount,
          pool: catMatch?.cat || 'unknown',
        });
      }
    }
  }
  return items;
}


// ═══════════════════════════════════════════════════════════════════
export default function BudgetImporter({ t, region, planStart, planEnd, effDays, onApply }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState([]);       // parsed budget items with UI state
  const [dragOver, setDragOver] = useState(false);
  const [manualText, setManualText] = useState('');
  const [showManual, setShowManual] = useState(false);

  const totalDays = useMemo(() => calcDays(planStart, planEnd) || 365, [planStart, planEnd]);
  const weeks = d2w(effDays || totalDays);

  // ── Process parsed items into enriched rows ──
  const enrichItems = useCallback((rawItems) => {
    return rawItems.filter(r => r.amount > 0 && r.pool !== 'capital').map((r, idx) => {
      const catMatch = matchCategory(r.description);
      const supportId = catMatch?.defaultId || null;
      const supportItem = supportId ? ALL[supportId] : null;
      const rate = supportItem ? supportItem[region] : 0;
      const totalHours = rate > 0 ? r.amount / rate : 0;
      const hoursPerWeek = weeks > 0 ? totalHours / weeks : 0;
      const hoursPerYear = totalHours; // over plan period

      return {
        id: idx,
        description: r.description,
        amount: r.amount,
        pool: r.pool === 'core' ? 'core' : r.pool === 'cb' ? 'cb' : (catMatch?.cat || 'unknown'),
        supportId,
        supportItem,
        rate,
        totalHours,
        hoursPerWeek,
        hoursPerYear,
        enabled: true,
        group: catMatch?.group || 'Other',
        editedAmount: r.amount,
      };
    });
  }, [region, weeks]);

  // ── File upload handler ──
  const handleFile = useCallback(async (f) => {
    setFile(f);
    setError('');
    setItems([]);
    setLoading(true);

    try {
      let text;
      if (f.name.toLowerCase().endsWith('.pdf')) {
        text = await extractPdfText(f);
      } else {
        text = await f.text();
      }

      let parsed;
      try {
        parsed = await parseWithClaude(text);
      } catch (e) {
        // Fallback to manual parsing
        parsed = parseTextFallback(text);
        if (parsed.length === 0) {
          setError('Could not parse budget items. Try pasting the budget text manually below.');
          setShowManual(true);
          setLoading(false);
          return;
        }
      }

      setItems(enrichItems(parsed));
    } catch (e) {
      setError(`Failed to process file: ${e.message}`);
    }
    setLoading(false);
  }, [enrichItems]);

  // ── Manual text parse ──
  const parseManual = useCallback(() => {
    if (!manualText.trim()) return;
    setLoading(true);
    setError('');

    // Try Claude first, fallback to regex
    (async () => {
      try {
        const parsed = await parseWithClaude(manualText);
        setItems(enrichItems(parsed));
      } catch {
        const parsed = parseTextFallback(manualText);
        if (parsed.length === 0) {
          setError('Could not find budget items. Make sure each line has a description and dollar amount.');
        } else {
          setItems(enrichItems(parsed));
        }
      }
      setLoading(false);
    })();
  }, [manualText, enrichItems]);

  const onDrop = useCallback((e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }, [handleFile]);
  const onFileInput = useCallback((e) => { const f = e.target.files[0]; if (f) handleFile(f); }, [handleFile]);

  // ── Toggle item ──
  const toggleItem = (id) => {
    setItems(prev => prev.map(it => it.id === id ? { ...it, enabled: !it.enabled } : it));
  };

  // ── Change support item for a row ──
  const changeSupportId = (id, newSupportId) => {
    setItems(prev => prev.map(it => {
      if (it.id !== id) return it;
      const supportItem = ALL[newSupportId];
      const rate = supportItem ? supportItem[region] : 0;
      const totalHours = rate > 0 ? it.editedAmount / rate : 0;
      return { ...it, supportId: newSupportId, supportItem, rate, totalHours, hoursPerWeek: weeks > 0 ? totalHours / weeks : 0, hoursPerYear: totalHours };
    }));
  };

  // ── Edit budget amount ──
  const editAmount = (id, newAmount) => {
    setItems(prev => prev.map(it => {
      if (it.id !== id) return it;
      const rate = it.rate;
      const totalHours = rate > 0 ? newAmount / rate : 0;
      return { ...it, editedAmount: newAmount, amount: newAmount, totalHours, hoursPerWeek: weeks > 0 ? totalHours / weeks : 0, hoursPerYear: totalHours };
    }));
  };

  // ── Analytics ──
  const analytics = useMemo(() => {
    const enabled = items.filter(it => it.enabled);
    const disabled = items.filter(it => !it.enabled);
    const coreEnabled = enabled.filter(it => it.pool === 'core');
    const cbEnabled = enabled.filter(it => it.pool === 'cb');
    const coreTotal = coreEnabled.reduce((s, it) => s + it.editedAmount, 0);
    const cbTotal = cbEnabled.reduce((s, it) => s + it.editedAmount, 0);
    const freedBudget = disabled.reduce((s, it) => s + it.editedAmount, 0);
    const coreFreed = disabled.filter(it => it.pool === 'core').reduce((s, it) => s + it.editedAmount, 0);
    const cbFreed = disabled.filter(it => it.pool === 'cb').reduce((s, it) => s + it.editedAmount, 0);
    const totalBudget = items.reduce((s, it) => s + it.editedAmount, 0);
    return { enabled, disabled, coreEnabled, cbEnabled, coreTotal, cbTotal, freedBudget, coreFreed, cbFreed, totalBudget };
  }, [items]);

  // ── Apply to calculator ──
  const applyToCalculator = () => {
    if (!onApply) return;
    const enabled = items.filter(it => it.enabled && it.supportId);
    const coreItems = enabled.filter(it => it.pool === 'core');
    const cbItems = enabled.filter(it => it.pool === 'cb');

    const coreAllocs = {};
    coreItems.forEach(it => {
      coreAllocs[it.supportId] = { ...newAlloc(), mode: 'budget', budget: it.editedAmount };
    });
    const cbAllocs = {};
    cbItems.forEach(it => {
      cbAllocs[it.supportId] = { ...newAlloc(), mode: 'budget', budget: it.editedAmount };
    });

    const coreIds = new Set(coreItems.map(it => it.supportId));
    const cbIds = new Set(cbItems.map(it => it.supportId));
    const coreBudget = coreItems.reduce((s, it) => s + it.editedAmount, 0);
    const cbBudget = cbItems.reduce((s, it) => s + it.editedAmount, 0);

    onApply({
      selectedIds: new Set([...coreIds, ...cbIds]),
      coreScenario: { name: "Imported Budget", allocs: coreAllocs, budget: String(coreBudget) },
      cbScenario: { name: "Imported Budget", allocs: cbAllocs, budget: String(cbBudget) },
    });
  };

  // ── Styles ──
  const card = { background: t.cardBg, border: `1px solid ${t.cardBorder}`, borderRadius: '14px', padding: '16px 18px', marginBottom: '14px' };
  const statBox = { background: t.subtleSurface3, borderRadius: '10px', padding: '10px 14px', textAlign: 'center', flex: '1 1 120px' };
  const statVal = { fontSize: '20px', fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" };
  const statLabel = { fontSize: '9.5px', color: t.subtleColor, textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '2px' };

  return (
    <div>
      {/* ── UPLOAD AREA ── */}
      {items.length === 0 && (
        <>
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
            onClick={() => document.getElementById('budget-file-input').click()}
          >
            <input id="budget-file-input" type="file" accept=".csv,.tsv,.pdf,.txt" onChange={onFileInput} style={{ display: 'none' }} />
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>{loading ? '⏳' : '📋'}</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: t.pageColor, marginBottom: '6px' }}>
              {loading ? 'Parsing budget breakdown...' : 'Drop your NDIS budget breakdown here'}
            </div>
            <div style={{ fontSize: '12px', color: t.mutedColor }}>
              Upload your plan PDF, budget letter, or CSV export — AI will extract the categories and amounts
            </div>
            <div style={{ marginTop: '14px', display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <span style={{ padding: '8px 20px', borderRadius: '8px', background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.25)', color: '#a78bfa', fontSize: '13px', fontWeight: 600 }}>
                Browse files
              </span>
              <span onClick={(e) => { e.stopPropagation(); setShowManual(!showManual); }} style={{ padding: '8px 20px', borderRadius: '8px', background: t.subtleSurface2, border: `1px solid ${t.cardBorder}`, color: t.mutedColor, fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                ✏️ Paste text
              </span>
            </div>
          </div>

          {/* Manual text input */}
          {showManual && (
            <div style={card}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: t.pageColor, marginBottom: '8px' }}>Paste your budget breakdown text</div>
              <div style={{ fontSize: '11px', color: t.mutedColor, marginBottom: '8px' }}>
                Paste the text from your NDIS plan or budget letter. Each line should have a category name and dollar amount.
              </div>
              <textarea
                value={manualText}
                onChange={e => setManualText(e.target.value)}
                placeholder={`Example:\nAssistance with Daily Life  $45,000.00\nAssistance with Social & Community  $12,000.00\nCB Daily Activities  $28,500.00\nSupport Coordination  $8,000.00\nPlan Management  $2,500.00`}
                style={{
                  width: '100%', minHeight: '160px', padding: '12px', boxSizing: 'border-box',
                  background: t.inputBg, border: `1px solid ${t.inputBorder}`, borderRadius: '9px',
                  color: t.inputColor, fontSize: '13px', fontFamily: "'DM Sans', system-ui",
                  outline: 'none', resize: 'vertical', lineHeight: 1.6,
                }}
              />
              <button onClick={parseManual} disabled={loading || !manualText.trim()} style={{
                marginTop: '10px', padding: '9px 20px', borderRadius: '9px', border: 'none', cursor: 'pointer',
                background: 'linear-gradient(135deg, rgba(139,92,246,0.25), rgba(99,102,241,0.25))',
                color: '#c4b5fd', fontSize: '13px', fontWeight: 700,
                opacity: loading || !manualText.trim() ? 0.5 : 1,
              }}>
                {loading ? '⏳ Parsing...' : '✨ Parse Budget'}
              </button>
            </div>
          )}
        </>
      )}

      {error && (
        <div style={{ ...card, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: '13px' }}>
          ⚠ {error}
        </div>
      )}

      {/* ── RESULTS ── */}
      {items.length > 0 && (
        <>
          {/* Header with clear */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: t.pageColor }}>📋 Budget Breakdown</div>
              <div style={{ fontSize: '11px', color: t.mutedColor }}>
                {items.length} items found · Toggle items off to free up budget for reallocation
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button onClick={applyToCalculator} style={{
                padding: '8px 18px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                background: 'linear-gradient(135deg, #2563eb, #7c3aed)', color: '#fff', fontSize: '12px', fontWeight: 700,
              }}>
                ✓ Apply to Calculator
              </button>
              <button onClick={() => { setItems([]); setFile(null); setError(''); setManualText(''); }} style={{
                padding: '6px 12px', borderRadius: '7px', border: '1px solid rgba(239,68,68,0.2)', background: 'transparent', color: '#f87171', cursor: 'pointer', fontSize: '11px'
              }}>✕ Clear</button>
            </div>
          </div>

          {/* Overview stats */}
          <div style={card}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <div style={statBox}>
                <div style={{ ...statVal, color: t.pageColor }}>{f$(analytics.totalBudget)}</div>
                <div style={statLabel}>Total Plan Budget</div>
              </div>
              <div style={statBox}>
                <div style={{ ...statVal, color: '#93c5fd' }}>{f$(analytics.coreTotal)}</div>
                <div style={statLabel}>Core Active</div>
              </div>
              <div style={statBox}>
                <div style={{ ...statVal, color: '#6ee7b7' }}>{f$(analytics.cbTotal)}</div>
                <div style={statLabel}>CB Active</div>
              </div>
              {analytics.freedBudget > 0 && (
                <div style={{ ...statBox, background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)' }}>
                  <div style={{ ...statVal, color: '#fbbf24' }}>{f$(analytics.freedBudget)}</div>
                  <div style={{ ...statLabel, color: '#fbbf24' }}>Freed Up</div>
                  {analytics.coreFreed > 0 && <div style={{ fontSize: '9px', color: '#93c5fd' }}>Core: {f$(analytics.coreFreed)}</div>}
                  {analytics.cbFreed > 0 && <div style={{ fontSize: '9px', color: '#6ee7b7' }}>CB: {f$(analytics.cbFreed)}</div>}
                </div>
              )}
            </div>
          </div>

          {/* Item rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {items.map(it => {
              const isCore = it.pool === 'core';
              const poolColor = isCore ? '#2563eb' : '#059669';
              const poolLight = isCore ? '#93c5fd' : '#6ee7b7';
              return (
                <div key={it.id} style={{
                  ...card, marginBottom: 0,
                  opacity: it.enabled ? 1 : 0.45,
                  background: it.enabled ? t.cardBg : t.subtleSurface2,
                  border: it.enabled ? `1px solid ${poolColor}25` : `1px solid ${t.cardBorder}`,
                  transition: 'all 0.2s',
                }}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    {/* Toggle */}
                    <button onClick={() => toggleItem(it.id)} style={{
                      width: '38px', height: '22px', borderRadius: '11px', border: 'none', cursor: 'pointer',
                      background: it.enabled ? `${poolColor}80` : t.progressTrack, position: 'relative', flexShrink: 0, marginTop: '2px',
                      transition: 'background 0.2s',
                    }}>
                      <div style={{
                        width: '18px', height: '18px', borderRadius: '50%', background: '#fff', position: 'absolute', top: '2px',
                        left: it.enabled ? '18px' : '2px', transition: 'left 0.2s',
                      }} />
                    </button>

                    {/* Info */}
                    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', padding: '2px 7px', borderRadius: '5px', background: `${poolColor}15`, color: poolLight }}>
                          {isCore ? 'Core' : 'CB'}
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: t.pageColor }}>{it.description}</span>
                      </div>
                      {it.supportItem && (
                        <div style={{ fontSize: '11px', color: t.mutedColor, marginTop: '3px' }}>
                          → {it.supportItem.name} @ {f$(it.rate)}/{it.supportItem.unit}
                        </div>
                      )}

                      {/* Support item selector */}
                      <div style={{ marginTop: '6px' }}>
                        <select value={it.supportId || ''} onChange={e => changeSupportId(it.id, e.target.value)} style={{
                          padding: '4px 8px', borderRadius: '6px', background: t.inputBg, border: `1px solid ${t.inputBorder}`,
                          color: t.inputColor, fontSize: '11px', outline: 'none', maxWidth: '100%',
                        }}>
                          <option value="">— Select support item —</option>
                          {ALL_ITEMS.filter(si => si.cat === it.pool).map(si => (
                            <option key={si.id} value={si.id}>{si.groupLabel} → {si.name} ({f$(si[region])}/{si.unit})</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Budget & hours */}
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', flexShrink: 0, flexWrap: 'wrap' }}>
                      {/* Budget input */}
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ position: 'relative' }}>
                          <span style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: t.mutedColor, fontSize: '12px', fontWeight: 600 }}>$</span>
                          <input type="number" min="0" step="100" value={it.editedAmount || ''} onChange={e => editAmount(it.id, parseFloat(e.target.value) || 0)}
                            style={{
                              width: '110px', padding: '7px 8px 7px 22px', background: t.inputBg, border: `1px solid ${t.inputBorder}`,
                              borderRadius: '7px', color: t.inputColor, fontSize: '14px', fontWeight: 700,
                              fontFamily: "'JetBrains Mono', monospace", outline: 'none', textAlign: 'right',
                            }}
                          />
                        </div>
                        <div style={{ fontSize: '9px', color: t.subtleColor, marginTop: '2px' }}>BUDGET</div>
                      </div>

                      {/* Hours display */}
                      {it.rate > 0 && (
                        <>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '18px', fontWeight: 700, color: '#fbbf24', fontFamily: "'JetBrains Mono', monospace" }}>
                              {it.hoursPerWeek.toFixed(1)}
                            </div>
                            <div style={{ fontSize: '9px', color: t.subtleColor }}>HRS/WEEK</div>
                          </div>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '18px', fontWeight: 700, color: '#a78bfa', fontFamily: "'JetBrains Mono', monospace" }}>
                              {Math.round(it.totalHours)}
                            </div>
                            <div style={{ fontSize: '9px', color: t.subtleColor }}>TOTAL HRS</div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Disabled label */}
                  {!it.enabled && (
                    <div style={{ marginTop: '6px', fontSize: '11px', color: '#fbbf24', fontWeight: 600 }}>
                      ↗ {f$(it.editedAmount)} freed — can be reallocated to another {isCore ? 'core' : 'CB'} support
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Freed budget summary */}
          {analytics.freedBudget > 0 && (
            <div style={{ ...card, marginTop: '14px', background: 'rgba(251,191,36,0.04)', border: '1px solid rgba(251,191,36,0.15)', textAlign: 'center' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#fbbf24', marginBottom: '4px' }}>💰 Freed Budget Available</div>
              <div style={{ fontSize: '11px', color: t.mutedColor, marginBottom: '10px' }}>
                Toggle off items you don't need. When you apply, the freed budget stays in the pool for you to reallocate in the calculator.
              </div>
              <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
                {analytics.coreFreed > 0 && (
                  <div>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: '#93c5fd', fontFamily: "'JetBrains Mono', monospace" }}>{f$(analytics.coreFreed)}</div>
                    <div style={{ fontSize: '10px', color: t.subtleColor }}>Core freed</div>
                  </div>
                )}
                {analytics.cbFreed > 0 && (
                  <div>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: '#6ee7b7', fontFamily: "'JetBrains Mono', monospace" }}>{f$(analytics.cbFreed)}</div>
                    <div style={{ fontSize: '10px', color: t.subtleColor }}>CB freed</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Apply button (bottom) */}
          <div style={{ textAlign: 'center', marginTop: '16px' }}>
            <button onClick={applyToCalculator} style={{
              padding: '12px 32px', borderRadius: '10px', border: 'none', cursor: 'pointer',
              background: 'linear-gradient(135deg, #2563eb, #7c3aed)', color: '#fff', fontSize: '14px', fontWeight: 700,
              boxShadow: '0 4px 15px rgba(99,102,241,0.3)',
            }}>
              ✓ Apply to Calculator
            </button>
            <div style={{ fontSize: '11px', color: t.mutedColor, marginTop: '6px' }}>
              This will create a new scenario with your budget items pre-filled
            </div>
          </div>
        </>
      )}

      {/* HOW IT WORKS (empty state) */}
      {items.length === 0 && !showManual && !error && !loading && (
        <div style={{ ...card, textAlign: 'center', padding: '30px 20px' }}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: t.mutedColor, marginBottom: '10px' }}>How it works</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px' }}>
            {[
              { icon: '📋', title: 'Upload budget', desc: 'Your NDIS plan letter or budget PDF/CSV' },
              { icon: '🤖', title: 'AI extracts items', desc: 'Categories and amounts auto-detected' },
              { icon: '⏱', title: 'Hours calculated', desc: 'Per week & total at current rates' },
              { icon: '🔄', title: 'Adjust & reallocate', desc: 'Toggle off items, budget freed up' },
              { icon: '✓', title: 'Apply to calculator', desc: 'Pre-fills your scenario in one click' },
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
