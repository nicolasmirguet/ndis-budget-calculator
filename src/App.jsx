import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { SUPPORTS, ITEM_CAT, REGIONS, MMM } from './data/supports';
import { calcDays, remainingDays, d2w, d2mo, fmtDate } from './utils/calculations';
import Chip from './components/Chip';
import BudgetPool from './components/BudgetPool';
import StatementAnalyser from './components/StatementAnalyser';
import BudgetImporter from './components/BudgetImporter';
import SilSdaCalculator from './components/SilSdaCalculator';
import RateComparison from './components/RateComparison';
import { generatePdfReport } from './utils/pdfReport';
import { THEMES } from './themes';

export default function App() {
  const [region, setRegion] = useState("national");
  const [planStart, setPlanStart] = useState("");
  const [planEnd, setPlanEnd] = useState("");
  const [fromToday, setFromToday] = useState(true);
  const [roundHrs, setRoundHrs] = useState(false);
  const [sliderMode, setSliderMode] = useState(false);
  const [mmm, setMmm] = useState("mmm1");
  const [pName, setPName] = useState("");
  const [sel, setSel] = useState(new Set());
  const [openGrp, setOpenGrp] = useState(null);
  const [coreScenarios, setCoreScenarios] = useState([{ name: "Option A", allocs: {}, budget: "" }]);
  const [cbScenarios, setCbScenarios] = useState([{ name: "Option A", allocs: {}, budget: "" }]);
  const [coreActiveIdx, setCoreActiveIdx] = useState(0);
  const [cbActiveIdx, setCbActiveIdx] = useState(0);
  const [importMsg, setImportMsg] = useState("");
  const [themeKey, setThemeKey] = useState("dark");
  const [activeTab, setActiveTab] = useState("calculator");
  // FIX 2: extra instances of the same support (for multiple workers/providers)
  const [extraInstances, setExtraInstances] = useState([]); // [{baseId, cat, key}]

  // ── Multi-plan storage ──
  const [savedPlans, setSavedPlans] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ndis_plans') || '[]'); } catch { return []; }
  });
  const [currentPlanId, setCurrentPlanId] = useState(null);

  // ── Undo/Redo ──
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const canUndo = undoStack.length > 0;
  const canRedo = redoStack.length > 0;

  const getSnapshot = () => JSON.stringify({ sel: Array.from(sel), coreScenarios, cbScenarios, coreActiveIdx, cbActiveIdx, extraInstances });
  const lastSnap = useRef(getSnapshot());

  const pushUndo = useCallback(() => {
    const snap = lastSnap.current;
    setUndoStack(prev => [...prev.slice(-49), snap]);
    setRedoStack([]);
    lastSnap.current = getSnapshot();
  }, [sel, coreScenarios, cbScenarios, coreActiveIdx, cbActiveIdx, extraInstances]);

  const applySnapshot = (snap) => {
    const d = JSON.parse(snap);
    setSel(new Set(d.sel));
    setCoreScenarios(d.coreScenarios);
    setCbScenarios(d.cbScenarios);
    setCoreActiveIdx(d.coreActiveIdx);
    setCbActiveIdx(d.cbActiveIdx);
    setExtraInstances(d.extraInstances || []);
    lastSnap.current = snap;
  };

  const undo = () => {
    if (!canUndo) return;
    const current = getSnapshot();
    setRedoStack(prev => [...prev, current]);
    const prev = undoStack[undoStack.length - 1];
    setUndoStack(s => s.slice(0, -1));
    applySnapshot(prev);
  };

  const redo = () => {
    if (!canRedo) return;
    const current = getSnapshot();
    setUndoStack(prev => [...prev, current]);
    const next = redoStack[redoStack.length - 1];
    setRedoStack(s => s.slice(0, -1));
    applySnapshot(next);
  };

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [canUndo, canRedo, undoStack, redoStack]);

  // Track meaningful changes for undo
  const prevScenarios = useRef(JSON.stringify({ coreScenarios, cbScenarios }));
  useEffect(() => {
    const curr = JSON.stringify({ coreScenarios, cbScenarios });
    if (curr !== prevScenarios.current) { pushUndo(); prevScenarios.current = curr; }
  }, [coreScenarios, cbScenarios]);

  // ── Multi-plan save/load/delete ──
  const getFullState = () => ({
    pName, planStart, planEnd, fromToday, region, mmm, roundHrs, sliderMode,
    selected: Array.from(sel), coreScenarios, cbScenarios, coreActiveIdx, cbActiveIdx, extraInstances, themeKey,
  });

  const savePlan = () => {
    const name = pName || `Plan ${new Date().toLocaleDateString('en-AU')}`;
    const id = currentPlanId || Date.now().toString();
    const plan = { id, name, data: getFullState(), savedAt: new Date().toISOString() };
    setSavedPlans(prev => {
      const updated = prev.filter(p => p.id !== id);
      const next = [...updated, plan];
      localStorage.setItem('ndis_plans', JSON.stringify(next));
      return next;
    });
    setCurrentPlanId(id);
    setImportMsg("✓ Saved"); setTimeout(() => setImportMsg(""), 2000);
  };

  const loadPlan = (plan) => {
    const d = plan.data;
    if (d.pName !== undefined) setPName(d.pName);
    if (d.planStart) setPlanStart(d.planStart);
    if (d.planEnd) setPlanEnd(d.planEnd);
    if (d.fromToday !== undefined) setFromToday(d.fromToday);
    if (d.region) setRegion(d.region);
    if (d.mmm) setMmm(d.mmm);
    if (d.roundHrs !== undefined) setRoundHrs(d.roundHrs);
    if (d.sliderMode !== undefined) setSliderMode(d.sliderMode);
    if (d.selected) setSel(new Set(d.selected));
    if (d.coreScenarios) setCoreScenarios(d.coreScenarios);
    if (d.cbScenarios) setCbScenarios(d.cbScenarios);
    if (d.coreActiveIdx !== undefined) setCoreActiveIdx(d.coreActiveIdx);
    if (d.cbActiveIdx !== undefined) setCbActiveIdx(d.cbActiveIdx);
    if (d.extraInstances) setExtraInstances(d.extraInstances);
    if (d.themeKey) setThemeKey(d.themeKey);
    setCurrentPlanId(plan.id);
    setUndoStack([]); setRedoStack([]);
    setImportMsg("✓ Loaded"); setTimeout(() => setImportMsg(""), 2000);
  };

  const deletePlan = (id) => {
    setSavedPlans(prev => {
      const next = prev.filter(p => p.id !== id);
      localStorage.setItem('ndis_plans', JSON.stringify(next));
      return next;
    });
    if (currentPlanId === id) setCurrentPlanId(null);
  };

  const [showPlanSwitcher, setShowPlanSwitcher] = useState(false);

  const t = THEMES[themeKey];

  const totDays = useMemo(() => calcDays(planStart, planEnd), [planStart, planEnd]);
  const remDays = useMemo(() => fromToday ? remainingDays(planStart, planEnd) : totDays, [planStart, planEnd, fromToday, totDays]);
  const effDays = remDays || 365;
  const elapsed = totDays > 0 ? ((totDays - remDays) / totDays) * 100 : 0;
  const mmmObj = MMM.find(m => m.key === mmm) || MMM[0];

  // FIX 2: coreIds / cbIds now include extra instances using composite keys "baseId::n"
  const coreIds = useMemo(() => {
    const base = Array.from(sel).filter(id => ITEM_CAT[id] === "core");
    const extras = extraInstances.filter(e => e.cat === "core").map(e => e.key);
    return [...base, ...extras];
  }, [sel, extraInstances]);
  const cbIds = useMemo(() => {
    const base = Array.from(sel).filter(id => ITEM_CAT[id] === "cb");
    const extras = extraInstances.filter(e => e.cat === "cb").map(e => e.key);
    return [...base, ...extras];
  }, [sel, extraInstances]);

  const toggle = useCallback(id => {
    setSel(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }, []);

  const clearAll = () => {
    setSel(new Set());
    setExtraInstances([]);
    setCoreScenarios([{ name: "Option A", allocs: {}, budget: "" }]);
    setCbScenarios([{ name: "Option A", allocs: {}, budget: "" }]);
    setCoreActiveIdx(0); setCbActiveIdx(0);
  };

  // Budget Import → apply parsed budget to calculator
  const applyBudgetImport = useCallback(({ selectedIds, coreScenario, cbScenario }) => {
    setSel(selectedIds);
    setExtraInstances([]);
    setCoreScenarios(prev => [...prev, coreScenario]);
    setCbScenarios(prev => [...prev, cbScenario]);
    setCoreActiveIdx(prev => coreScenarios.length); // point to new scenario
    setCbActiveIdx(prev => cbScenarios.length);
    setActiveTab("calculator");
  }, [coreScenarios.length, cbScenarios.length]);

  // FIX 2: add a new instance of a support item (different worker/provider, same type)
  const addInstance = (bid, cat) => {
    const existingCount = extraInstances.filter(e => e.baseId === bid).length;
    const key = `${bid}::${existingCount + 1}`;
    setExtraInstances(prev => [...prev, { baseId: bid, cat, key }]);
  };

  // FIX 2: remove an extra instance (also clean up its alloc from scenarios)
  const removeInstance = (key) => {
    setExtraInstances(prev => prev.filter(e => e.key !== key));
  };

  const exportData = () => {
    const data = { _v: 2, _exported: new Date().toISOString(), pName, planStart, planEnd, fromToday, region, mmm, roundHrs, sliderMode, selected: Array.from(sel), coreScenarios, cbScenarios, coreActiveIdx, cbActiveIdx };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.download = `NDIS-${pName ? pName.replace(/[^a-zA-Z0-9]/g, "_") : "plan"}-${new Date().toISOString().slice(0, 10)}.json`;
    a.href = url; a.click(); URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    generatePdfReport({
      pName, planStart, planEnd, region, mmm, mmmCap: mmmObj.cap,
      coreIds, cbIds, coreScenarios, cbScenarios, coreActiveIdx, cbActiveIdx,
      effDays, roundHrs, fundingPeriods: false, numFundingPeriods: 1,
    });
  };

  const importData = () => {
    const input = document.createElement("input"); input.type = "file"; input.accept = ".json";
    input.onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const d = JSON.parse(ev.target.result);
          if (d.pName !== undefined) setPName(d.pName);
          if (d.participantName) setPName(d.participantName);
          if (d.planStart) setPlanStart(d.planStart);
          if (d.planEnd) setPlanEnd(d.planEnd);
          if (d.fromToday !== undefined) setFromToday(d.fromToday);
          if (d.region) setRegion(d.region);
          if (d.mmm) setMmm(d.mmm);
          if (d.roundHrs !== undefined) setRoundHrs(d.roundHrs);
          if (d.sliderMode !== undefined) setSliderMode(d.sliderMode);
          if (d.selected) setSel(new Set(d.selected));
          if (d._v >= 2) {
            if (d.coreScenarios) setCoreScenarios(d.coreScenarios);
            if (d.cbScenarios) setCbScenarios(d.cbScenarios);
            if (d.coreActiveIdx !== undefined) setCoreActiveIdx(d.coreActiveIdx);
            if (d.cbActiveIdx !== undefined) setCbActiveIdx(d.cbActiveIdx);
          } else {
            const cA = {}, cbA = {};
            if (d.allocs) Object.entries(d.allocs).forEach(([id, a]) => { (ITEM_CAT[id] === "core" ? cA : cbA)[id] = a; });
            setCoreScenarios([{ name: "Option A", allocs: cA, budget: d.totalBudget || "" }]);
            setCbScenarios([{ name: "Option A", allocs: cbA, budget: d.totalBudget || "" }]);
          }
          setImportMsg("\u2713 Loaded"); setTimeout(() => setImportMsg(""), 2500);
        } catch { setImportMsg("\u2715 Invalid file"); setTimeout(() => setImportMsg(""), 3000); }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const ds = { padding: "8px 12px", background: t.inputBg, border: `1px solid ${t.inputBorder}`, borderRadius: "9px", color: t.inputColor, fontSize: "13px", fontFamily: "'DM Sans', system-ui", outline: "none", colorScheme: t.inputScheme };

  return (
    <div style={{ minHeight: "100vh", background: t.pageBg, fontFamily: "'DM Sans', 'Segoe UI', system-ui, sans-serif", color: t.pageColor }}>
      {/* HEADER */}
      <div style={{ background: t.headerBg, borderBottom: `1px solid ${t.headerBorder}`, padding: "18px 24px 14px" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
            <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: "linear-gradient(135deg, #2563eb, #7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: 700, color: "#fff" }}>N</div>
            <h1 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: t.pageColor }}>NDIS Budget Calculator</h1>
            <span style={{ fontSize: "10px", color: t.mutedColor, background: t.subtleSurface, padding: "2px 7px", borderRadius: "5px" }}>2025\u201326 v1.1</span>
            {/* THEME SWITCHER */}
            <div style={{ marginLeft: "auto", display: "flex", background: t.subtleSurface, borderRadius: "10px", padding: "3px", gap: "2px", border: `1px solid ${t.headerBorder}` }}>
              {Object.values(THEMES).map(th => (
                <button key={th.key} onClick={() => setThemeKey(th.key)} style={{
                  padding: "5px 12px", borderRadius: "8px", border: "none", cursor: "pointer", fontSize: "11.5px",
                  fontWeight: themeKey === th.key ? 700 : 400,
                  background: themeKey === th.key
                    ? (th.key === "dark" ? "rgba(99,102,241,0.35)" : th.key === "warm" ? "rgba(234,88,12,0.4)" : "rgba(37,99,235,0.4)")
                    : "transparent",
                  color: themeKey === th.key ? "#fff" : t.mutedColor,
                  transition: "all 0.18s ease",
                }}>{th.label}</button>
              ))}
            </div>
          </div>
          {/* TAB NAVIGATION */}
          <div style={{ display: "flex", gap: "3px", marginTop: "10px", background: t.subtleSurface, borderRadius: "10px", padding: "3px", alignSelf: "flex-start", flexWrap: "wrap" }}>
            {[
              { key: "calculator", label: "🧮 Calculator", color: "#2563eb" },
              { key: "import", label: "📋 Budget Import", color: "#f59e0b" },
              { key: "analyser", label: "📊 Analyser", color: "#8b5cf6" },
              { key: "silsda", label: "🏠 SIL/SDA", color: "#059669" },
              { key: "rates", label: "📈 Rate Changes", color: "#ef4444" },
            ].map(tab => (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
                padding: "7px 12px", borderRadius: "8px", border: "none", cursor: "pointer", fontSize: "11.5px",
                fontWeight: activeTab === tab.key ? 700 : 400,
                background: activeTab === tab.key ? `${tab.color}30` : "transparent",
                color: activeTab === tab.key ? "#fff" : t.mutedColor,
                transition: "all 0.15s ease",
              }}>{tab.label}</button>
            ))}
            </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <div style={{ display: "flex", background: t.subtleSurface, borderRadius: "9px", padding: "2px" }}>
              {Object.entries(REGIONS).map(([k, l]) => (
                <button key={k} onClick={() => setRegion(k)} style={{ padding: "6px 10px", borderRadius: "7px", border: "none", cursor: "pointer", fontSize: "11px", fontWeight: region === k ? 600 : 400, background: region === k ? "rgba(37,99,235,0.25)" : "transparent", color: region === k ? t.accentBlue : t.mutedColor }}>{l}</button>
              ))}
            </div>
            {[{ s: roundHrs, set: setRoundHrs, label: "Round Hours \u2193", c: t.accentGreen }, { s: sliderMode, set: setSliderMode, label: "Sliders", c: t.accentPurple }].map(x => (
              <button key={x.label} onClick={() => x.set(!x.s)} style={{
                padding: "6px 12px", borderRadius: "8px", border: x.s ? `1.5px solid ${x.c}60` : `1px solid ${t.headerBorder}`,
                background: x.s ? `${x.c}15` : t.subtleSurface3, color: x.s ? x.c : t.mutedColor, cursor: "pointer", fontSize: "11.5px", fontWeight: x.s ? 700 : 400,
              }}>{x.s ? "\u2713 " : ""}{x.label}</button>
            ))}
            <div style={{ flex: 1 }} />
            <div style={{ display: "flex", gap: "5px", alignItems: "center", flexWrap: "wrap" }}>
              {/* Undo/Redo */}
              <button onClick={undo} disabled={!canUndo} style={{ padding: "5px 8px", borderRadius: "7px", border: `1px solid ${t.headerBorder}`, background: "transparent", color: canUndo ? t.labelColor : t.subtleColor, cursor: canUndo ? "pointer" : "default", fontSize: "11px", opacity: canUndo ? 1 : 0.4 }} title="Undo (Ctrl+Z)">↩</button>
              <button onClick={redo} disabled={!canRedo} style={{ padding: "5px 8px", borderRadius: "7px", border: `1px solid ${t.headerBorder}`, background: "transparent", color: canRedo ? t.labelColor : t.subtleColor, cursor: canRedo ? "pointer" : "default", fontSize: "11px", opacity: canRedo ? 1 : 0.4 }} title="Redo (Ctrl+Y)">↪</button>
              <div style={{ width: "1px", height: "18px", background: t.headerBorder, margin: "0 2px" }} />
              {/* Save/Load Plans */}
              <button onClick={savePlan} style={{ padding: "5px 11px", borderRadius: "7px", border: `1px solid rgba(52,211,153,0.2)`, background: "rgba(52,211,153,0.06)", color: "#34d399", cursor: "pointer", fontSize: "11px", fontWeight: 600 }}>💾 Save</button>
              <div style={{ position: "relative" }}>
                <button onClick={() => setShowPlanSwitcher(!showPlanSwitcher)} style={{ padding: "5px 11px", borderRadius: "7px", border: `1px solid ${t.accentPurpleBorder}`, background: t.accentPurpleBg, color: t.accentPurple, cursor: "pointer", fontSize: "11px", fontWeight: 600 }}>
                  📂 Plans{savedPlans.length > 0 ? ` (${savedPlans.length})` : ''}
                </button>
                {showPlanSwitcher && savedPlans.length > 0 && (
                  <div style={{ position: "absolute", top: "100%", right: 0, zIndex: 50, marginTop: "4px", minWidth: "260px", background: t.dropdownBg, border: `1px solid ${t.dropdownBorder}`, borderRadius: "12px", padding: "8px", boxShadow: t.dropdownShadow }}>
                    {savedPlans.map(p => (
                      <div key={p.id} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 8px", borderRadius: "7px", marginBottom: "2px", background: currentPlanId === p.id ? `rgba(139,92,246,0.1)` : "transparent" }}>
                        <button onClick={() => { loadPlan(p); setShowPlanSwitcher(false); }} style={{ flex: 1, textAlign: "left", background: "none", border: "none", cursor: "pointer", color: t.pageColor, fontSize: "12px", fontWeight: currentPlanId === p.id ? 700 : 400, padding: 0 }}>
                          {p.name}
                          <div style={{ fontSize: "9px", color: t.subtleColor }}>{new Date(p.savedAt).toLocaleDateString('en-AU')}</div>
                        </button>
                        <button onClick={() => deletePlan(p.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#f87171", fontSize: "12px", padding: "2px" }}>✕</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ width: "1px", height: "18px", background: t.headerBorder, margin: "0 2px" }} />
              {/* Import/Export/PDF */}
              <button onClick={importData} style={{ padding: "5px 11px", borderRadius: "7px", border: `1px solid ${t.accentPurpleBorder}`, background: t.accentPurpleBg, color: t.accentPurple, cursor: "pointer", fontSize: "11px", fontWeight: 600 }}>📂 Import</button>
              {sel.size > 0 && <button onClick={exportData} style={{ padding: "5px 11px", borderRadius: "7px", border: `1px solid ${t.accentGreenBg}`, background: t.accentGreenBg, color: t.accentGreen, cursor: "pointer", fontSize: "11px", fontWeight: 600 }}>💾 JSON</button>}
              {sel.size > 0 && <button onClick={exportPdf} style={{ padding: "5px 11px", borderRadius: "7px", border: "1px solid rgba(239,68,68,0.2)", background: "rgba(239,68,68,0.06)", color: "#f87171", cursor: "pointer", fontSize: "11px", fontWeight: 600 }}>📄 PDF</button>}
              {sel.size > 0 && <button onClick={clearAll} style={{ padding: "5px 11px", borderRadius: "7px", border: "1px solid rgba(239,68,68,0.2)", background: "transparent", color: "#f87171", cursor: "pointer", fontSize: "11px" }}>Clear</button>}
              {importMsg && <span style={{ fontSize: "11px", fontWeight: 600, color: importMsg.startsWith("\u2713") ? "#34d399" : "#f87171", padding: "3px 8px", borderRadius: "6px", background: importMsg.startsWith("\u2713") ? "rgba(52,211,153,0.1)" : "rgba(239,68,68,0.1)" }}>{importMsg}</span>}
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "18px 16px 80px" }}>
        {/* PLAN DETAILS */}
        <div style={{ background: t.sectionBg, border: `1px solid ${t.sectionBorder}`, borderRadius: "14px", padding: "16px 18px", marginBottom: "14px" }}>
          <h2 style={{ margin: "0 0 10px", fontSize: "14px", fontWeight: 700, color: t.pageColor }}>\ud83d\udcc5 Plan details</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <label style={{ fontSize: "12px", color: t.labelColor }}>Participant</label>
              <input type="text" value={pName} placeholder="Name (optional)" onChange={e => setPName(e.target.value)} style={{ ...ds, width: "160px" }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <label style={{ fontSize: "12px", color: t.labelColor }}>Location</label>
              <select value={mmm} onChange={e => setMmm(e.target.value)} style={{ ...ds, cursor: "pointer", minWidth: "260px" }}>
                {MMM.map(m => <option key={m.key} value={m.key}>{m.label} \u2014 travel cap {m.cap} min</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", marginTop: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <label style={{ fontSize: "12px", color: t.labelColor }}>Start</label>
              <input type="date" value={planStart} onChange={e => setPlanStart(e.target.value)} style={ds} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <label style={{ fontSize: "12px", color: t.labelColor }}>End</label>
              <input type="date" value={planEnd} onChange={e => setPlanEnd(e.target.value)} style={ds} />
            </div>
            {totDays > 0 && (
              <div style={{ display: "flex", background: t.subtleSurface, borderRadius: "9px", padding: "2px" }}>
                <button onClick={() => setFromToday(true)} style={{ padding: "6px 11px", borderRadius: "7px", border: "none", cursor: "pointer", fontSize: "11px", fontWeight: fromToday ? 600 : 400, background: fromToday ? "rgba(139,92,246,0.25)" : "transparent", color: fromToday ? t.accentPurple : t.mutedColor }}>From Today</button>
                <button onClick={() => setFromToday(false)} style={{ padding: "6px 11px", borderRadius: "7px", border: "none", cursor: "pointer", fontSize: "11px", fontWeight: !fromToday ? 600 : 400, background: !fromToday ? "rgba(139,92,246,0.25)" : "transparent", color: !fromToday ? t.accentPurple : t.mutedColor }}>Full Plan</button>
              </div>
            )}
          </div>
          <div style={{ marginTop: "8px", fontSize: "11px", color: t.mutedColor, background: t.accentAmberBg, border: `1px solid ${t.accentAmberBorder}`, borderRadius: "8px", padding: "7px 10px" }}>
            \ud83d\ude97 <strong style={{ color: t.accentAmber }}>{mmmObj.label}</strong>: Travel capped at <strong>{mmmObj.cap} min</strong> per visit. Therapy at 50% rate. Support workers at primary support rate or lower if agreed.
          </div>
          {totDays > 0 && (
            <div style={{ marginTop: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "5px", flexWrap: "wrap", gap: "6px" }}>
                <span style={{ color: t.labelColor }}>Full plan: <strong style={{ color: t.pageColor }}>{totDays} days</strong> ({d2w(totDays).toFixed(1)} wks)</span>
                {fromToday && <span style={{ color: t.accentPurple }}>Remaining: <strong>{remDays} days</strong> ({d2w(remDays).toFixed(1)} wks / {d2mo(remDays).toFixed(1)} mo)</span>}
                <span style={{ color: t.mutedColor }}>{fmtDate(planStart)} \u2192 {fmtDate(planEnd)}</span>
              </div>
              {fromToday && elapsed > 0 && (
                <>
                  <div style={{ height: "6px", borderRadius: "3px", background: t.progressTrack, overflow: "hidden" }}>
                    <div style={{ height: "100%", borderRadius: "3px", width: `${Math.min(elapsed, 100)}%`, background: elapsed > 75 ? "linear-gradient(90deg, #8b5cf6, #ef4444)" : "linear-gradient(90deg, #8b5cf6, #a78bfa)", transition: "width 0.3s" }} />
                  </div>
                  <div style={{ fontSize: "10px", color: t.mutedColor, marginTop: "3px" }}>{elapsed.toFixed(0)}% elapsed</div>
                </>
              )}
            </div>
          )}
          {!planStart && !planEnd && <p style={{ margin: "6px 0 0", fontSize: "12px", color: t.mutedColor }}>Enter plan dates for exact session counts. Defaults to 12 months.</p>}
        </div>

        {/* ═══ CALCULATOR TAB ═══ */}
        {activeTab === "calculator" && (<>

        {/* SELECT SUPPORTS */}
        <div style={{ background: t.sectionBg2, border: `1px solid ${t.sectionBorder2}`, borderRadius: "14px", padding: "16px 18px", marginBottom: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <h2 style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: t.pageColor }}>Select supports</h2>
            <div style={{ display: "flex", gap: "8px" }}>
              {coreIds.length > 0 && <span style={{ background: "rgba(37,99,235,0.1)", border: "1px solid rgba(37,99,235,0.2)", borderRadius: "14px", padding: "2px 10px", fontSize: "11px", color: t.accentBlue, fontWeight: 600 }}>Core: {coreIds.length}</span>}
              {cbIds.length > 0 && <span style={{ background: t.accentGreenBg, border: `1px solid ${t.accentGreenBg}`, borderRadius: "14px", padding: "2px 10px", fontSize: "11px", color: t.accentGreen, fontWeight: 600 }}>CB: {cbIds.length}</span>}
            </div>
          </div>
          {Object.entries(SUPPORTS).map(([pk, purpose]) => (
            <div key={pk} style={{ marginBottom: "5px" }}>
              <div style={{ fontSize: "9.5px", color: purpose.color, textTransform: "uppercase", letterSpacing: "0.7px", fontWeight: 700, padding: "5px 0 3px" }}>{purpose.label}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                {Object.entries(purpose.groups).map(([gk, group]) => {
                  const isOpen = openGrp === gk;
                  const cnt = group.items.filter(i => sel.has(i.id)).length;
                  return (
                    <div key={gk} style={{ position: "relative" }}>
                      <button onClick={() => setOpenGrp(isOpen ? null : gk)} style={{
                        padding: "5px 11px", borderRadius: "8px", cursor: "pointer", fontSize: "11.5px", fontWeight: 500,
                        border: cnt > 0 ? `1.5px solid ${t.chipSelBorder}` : `1px solid ${t.chipBorder}`,
                        background: isOpen ? t.subtleSurface2 : cnt > 0 ? t.chipSelBg : t.chipBg,
                        color: cnt > 0 ? t.chipSelColor : t.labelColor,
                      }}>
                        {group.label}
                        {cnt > 0 && <span style={{ marginLeft: "4px", background: t.chipSelBg, borderRadius: "7px", padding: "0px 5px", fontSize: "10px" }}>{cnt}</span>}
                        <span style={{ marginLeft: "4px", fontSize: "8px", opacity: 0.4 }}>{isOpen ? "\u25b2" : "\u25bc"}</span>
                      </button>
                      {isOpen && (
                        <div style={{ position: "absolute", top: "100%", left: 0, zIndex: 50, marginTop: "4px", minWidth: "300px", background: t.dropdownBg, border: `1px solid ${t.dropdownBorder}`, borderRadius: "12px", padding: "10px", boxShadow: t.dropdownShadow }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                            {group.items.map(item => <Chip key={item.id} item={item} region={region} sel={sel.has(item.id)} onToggle={toggle} t={t} />)}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* BUDGET POOLS */}
        {sel.size > 0 && (
          <>
            {(!planStart || !planEnd) && (
              <div style={{ background: t.warnBg, border: `1px solid ${t.warnBorder}`, borderRadius: "12px", padding: "12px 16px", marginBottom: "14px", display: "flex", gap: "10px", alignItems: "center" }}>
                <span>\u26a0\ufe0f</span><span style={{ fontSize: "12.5px", color: t.warnColor }}>Enter plan dates above for accurate session counts.</span>
              </div>
            )}
            {coreIds.length > 0 && cbIds.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px", padding: "8px 0" }}>
                <div style={{ flex: 1, height: "1px", background: "linear-gradient(90deg, transparent, rgba(37,99,235,0.3), rgba(5,150,105,0.3), transparent)" }} />
                <span style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "1px", color: t.subtleColor, fontWeight: 600 }}>Separate budget pools below</span>
                <div style={{ flex: 1, height: "1px", background: "linear-gradient(90deg, transparent, rgba(5,150,105,0.3), rgba(37,99,235,0.3), transparent)" }} />
              </div>
            )}
            <BudgetPool cat="core" label="Core Supports" color="#2563eb" itemIds={coreIds} region={region} effDays={effDays} mmmCap={mmmObj.cap} mmmGroup={mmmObj.group} roundHrs={roundHrs} sliderMode={sliderMode} planStart={planStart} planEnd={planEnd} pName={pName} scenarios={coreScenarios} setScenarios={setCoreScenarios} activeIdx={coreActiveIdx} setActiveIdx={setCoreActiveIdx} onAddInstance={addInstance} onRemoveInstance={removeInstance} t={t} />
            <BudgetPool cat="cb" label="Capacity Building" color="#059669" itemIds={cbIds} region={region} effDays={effDays} mmmCap={mmmObj.cap} mmmGroup={mmmObj.group} roundHrs={roundHrs} sliderMode={sliderMode} planStart={planStart} planEnd={planEnd} pName={pName} scenarios={cbScenarios} setScenarios={setCbScenarios} activeIdx={cbActiveIdx} setActiveIdx={setCbActiveIdx} onAddInstance={addInstance} onRemoveInstance={removeInstance} t={t} />
          </>
        )}

        {sel.size === 0 && (
          <div style={{ textAlign: "center", padding: "50px 20px", color: t.subtleColor }}>
            <div style={{ fontSize: "34px", marginBottom: "8px" }}>\u261d\ufe0f</div>
            <div style={{ fontSize: "14px", fontWeight: 600, color: t.mutedColor }}>Select supports above to get started</div>
            <div style={{ fontSize: "12px", color: t.subtleColor, marginTop: "6px" }}>Core and Capacity Building are <strong style={{ color: t.labelColor }}>separate budget pools</strong> with independent scenarios</div>
          </div>
        )}

        <div style={{ marginTop: "32px", padding: "12px 14px", background: t.disclaimerBg, border: `1px solid ${t.disclaimerBorder}`, borderRadius: "10px", fontSize: "10.5px", color: t.subtleColor, lineHeight: 1.6 }}>
          <strong style={{ color: t.mutedColor }}>Disclaimer:</strong> NDIS price limits 2025\u201326 v1.1 (eff. 24 Nov 2025). Core and Capacity Building are separate budget pools. Therapy travel at 50% hourly rate. Support worker travel at primary support rate or lower if agreed. Travel capped at 30min (MMM1\u20133) or 60min (MMM4\u20135). Budget accounts for one-leg travel only \u2014 if return travel is claimable, it must be added and the allocation recalculated. Travel must be pre-agreed, claimed on actuals, and claimed separately via Provider Travel line item. Hours shown at max price limit.{" "}
          <a href="https://www.ndis.gov.au/providers/pricing-arrangements" target="_blank" rel="noopener" style={{ color: t.accentBlue }}>ndis.gov.au</a>
        </div>

        </>)}

        {/* ═══ BUDGET IMPORT TAB ═══ */}
        {activeTab === "import" && (
          <BudgetImporter
            t={t}
            region={region}
            planStart={planStart}
            planEnd={planEnd}
            effDays={effDays}
            onApply={applyBudgetImport}
          />
        )}

        {/* ═══ ANALYSER TAB ═══ */}
        {activeTab === "analyser" && (
          <StatementAnalyser
            t={t}
            planStart={planStart}
            planEnd={planEnd}
            coreScenarios={coreScenarios}
            cbScenarios={cbScenarios}
            coreActiveIdx={coreActiveIdx}
            cbActiveIdx={cbActiveIdx}
            region={region}
          />
        )}

        {/* ═══ SIL/SDA TAB ═══ */}
        {activeTab === "silsda" && (
          <SilSdaCalculator t={t} effDays={effDays} />
        )}

        {/* ═══ RATE COMPARISON TAB ═══ */}
        {activeTab === "rates" && (
          <RateComparison t={t} region={region} selectedIds={sel} />
        )}
      </div>

      {openGrp && <div onClick={() => setOpenGrp(null)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />}
      {showPlanSwitcher && <div onClick={() => setShowPlanSwitcher(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />}
    </div>
  );
}
