import React, { useState, useCallback, useMemo } from 'react';
import { ALL } from '../data/supports';
import { f$, newAlloc, lockedCost, cardSummary } from '../utils/calculations';
import Card from './Card';

// ── Instance key helpers ──────────────────────────────────────────────
// itemIds are now "baseId::instanceNum" (or plain "baseId" for legacy)
const baseId = (key) => key.split("::")[0];
const instanceLabel = (key) => {
  const parts = key.split("::");
  return parts.length > 1 ? ` (Worker ${parseInt(parts[1]) + 1})` : "";
};

export default function BudgetPool({
  cat, label, color, itemIds, region, effDays, mmmCap, mmmGroup,
  roundHrs, sliderMode, planStart, planEnd, pName,
  scenarios, setScenarios, activeIdx, setActiveIdx,
  onAddInstance, onRemoveInstance, t
}) {
  if (itemIds.length === 0) return null;

  const sc = scenarios[activeIdx] || { name: "Option A", allocs: {}, budget: "" };
  const budgetNum = parseFloat(sc.budget) || 0;
  const allocs = sc.allocs || {};
  const [rebalanceMode, setRebalanceMode] = useState(false);
  const [editingName, setEditingName] = useState(null);
  const [fundingPeriodsEnabled, setFundingPeriodsEnabled] = useState(false);
  const [numFundingPeriods, setNumFundingPeriods] = useState(4);

  const updScenario = (patch) => {
    setScenarios(prev => {
      const next = [...prev];
      next[activeIdx] = { ...next[activeIdx], ...patch };
      return next;
    });
  };

  const setBudget = (v) => updScenario({ budget: v });

  const setAllocs = (updater) => {
    setScenarios(prev => {
      const next = [...prev];
      const cur = next[activeIdx].allocs || {};
      next[activeIdx] = { ...next[activeIdx], allocs: typeof updater === "function" ? updater(cur) : updater };
      return next;
    });
  };

  const upd = (id, patch) => setAllocs(prev => ({ ...prev, [id]: { ...(prev[id] || newAlloc()), ...patch } }));
  const rm = (id) => {
    setAllocs(prev => { const x = { ...prev }; delete x[id]; return x; });
    if (onRemoveInstance) onRemoveInstance(id);
  };

  // ── FIX 3: Scenario management ────────────────────────────────────────
  const addScenarioEmpty = () => {
    const name = `Option ${String.fromCharCode(65 + scenarios.length)}`;
    setScenarios(prev => [...prev, { name, allocs: {}, budget: "" }]);
    setActiveIdx(scenarios.length);
  };

  const dupScenario = () => {
    const name = `${sc.name} copy`;
    setScenarios(prev => [...prev, { name, allocs: JSON.parse(JSON.stringify(sc.allocs)), budget: sc.budget }]);
    setActiveIdx(scenarios.length);
  };

  const removeScenario = (idx) => {
    if (scenarios.length <= 1) return;
    setScenarios(prev => prev.filter((_, i) => i !== idx));
    setActiveIdx(Math.max(0, Math.min(activeIdx, scenarios.length - 2)));
  };

  const renameScenario = (idx, newName) => {
    setScenarios(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], name: newName };
      return next;
    });
  };

  // ── FIX 1: Rebalance — allow exceeding pool ───────────────────────────
  const onRebalanceSlide = useCallback((slidId, newVal) => {
    setAllocs(prev => {
      const next = { ...prev, [slidId]: { ...(prev[slidId] || newAlloc()), budget: newVal, mode: "budget" } };
      const otherBudgetIds = itemIds.filter(id => {
        if (id === slidId) return false;
        const a = next[id] || newAlloc();
        return a.mode === "budget";
      });
      // If no budget = set (or no pool budget) just set value directly — no redistribution
      if (otherBudgetIds.length === 0 || budgetNum <= 0) return next;

      let lockedTotal = 0;
      itemIds.forEach(id => {
        const a = next[id] || newAlloc();
        if (a.mode === "hours" && (a.hours > 0 || a.reportHrs > 0)) {
          lockedTotal += lockedCost(ALL[baseId(id)], region, a, effDays, mmmCap).total;
        }
      });

      // FIX 1: allow negative remaining (over budget) — removed Math.max(0, ...)
      const remaining = budgetNum - lockedTotal - newVal;
      const currentOtherTotal = otherBudgetIds.reduce((sum, id) => sum + ((next[id] || newAlloc()).budget || 0), 0);
      otherBudgetIds.forEach(id => {
        let share;
        if (currentOtherTotal > 0) {
          const ratio = ((next[id] || newAlloc()).budget || 0) / currentOtherTotal;
          share = Math.round(remaining * ratio * 100) / 100;
        } else {
          share = Math.round((remaining / otherBudgetIds.length) * 100) / 100;
        }
        next[id] = { ...(next[id] || newAlloc()), budget: share, mode: "budget" };
      });
      return next;
    });
  }, [itemIds, budgetNum, region, effDays, mmmCap]);

  // Auto-share calc (uses baseId for rate lookups)
  const { autoShare, allocTotal, lockedTotal, manualTotal, autoTotal, lockedCount, manualCount, autoCount } = useMemo(() => {
    let locked = 0, manual = 0, lc = 0, mc = 0;
    const autoIds = [];
    itemIds.forEach(id => {
      const a = allocs[id] || newAlloc();
      if (a.mode === "hours" && (a.hours > 0 || a.reportHrs > 0)) { locked += lockedCost(ALL[baseId(id)], region, a, effDays, mmmCap, a.returnTravel).total; lc++; }
      else if (a.mode === "budget" && a.budget > 0) { manual += a.budget; mc++; }
      else { autoIds.push(id); }
    });
    let autoReportSum = 0;
    autoIds.forEach(id => { autoReportSum += ((allocs[id] || newAlloc()).reportHrs || 0) * ALL[baseId(id)][region]; });
    const leftover = budgetNum > 0 ? Math.max(0, budgetNum - locked - manual - autoReportSum) : 0;
    const sessionShare = autoIds.length > 0 ? Math.round((leftover / autoIds.length) * 100) / 100 : 0;
    let at = 0;
    autoIds.forEach(id => { at += sessionShare + ((allocs[id] || newAlloc()).reportHrs || 0) * ALL[baseId(id)][region]; });
    return { autoShare: sessionShare, allocTotal: locked + manual + at, lockedTotal: locked, manualTotal: manual, autoTotal: at, lockedCount: lc, manualCount: mc, autoCount: autoIds.length };
  }, [itemIds, allocs, region, effDays, budgetNum, mmmCap]);

  const roundSavings = useMemo(() => {
    if (!roundHrs) return 0;
    let s = 0;
    itemIds.forEach(id => {
      const a = allocs[id] || newAlloc();
      const isAuto = a.mode === "budget" && a.budget === 0;
      const eff = a.mode === "hours" ? lockedCost(ALL[baseId(id)], region, a, effDays, mmmCap, a.returnTravel).total : a.budget > 0 ? a.budget : (isAuto ? autoShare + (a.reportHrs || 0) * ALL[baseId(id)][region] : 0);
      s += cardSummary(ALL[baseId(id)], region, a, effDays, eff, true, mmmCap).savings;
    });
    return s;
  }, [itemIds, allocs, region, effDays, roundHrs, autoShare, mmmCap]);

  const remaining = budgetNum - allocTotal + roundSavings;

  const grandTotals = useMemo(() => {
    let totalBudget = 0, totalF2f = 0, totalReport = 0;
    const cardBreakdowns = [];
    itemIds.forEach(id => {
      const a = allocs[id] || newAlloc();
      const isAuto = a.mode === "budget" && a.budget === 0;
      let eff = 0;
      if (a.mode === "hours" && (a.hours > 0 || a.reportHrs > 0)) eff = lockedCost(ALL[baseId(id)], region, a, effDays, mmmCap, a.returnTravel).total;
      else if (a.budget > 0) eff = a.budget;
      else if (isAuto) eff = autoShare + (a.reportHrs || 0) * ALL[baseId(id)][region];
      const sm = cardSummary(ALL[baseId(id)], region, a, effDays, eff, roundHrs, mmmCap);
      totalBudget += sm.roundedBudget;
      totalF2f += sm.roundedFtf;
      totalReport += sm.reportHrs;
      cardBreakdowns.push({ id, name: ALL[baseId(id)].name, instLabel: instanceLabel(id), sm });
    });
    return { totalBudget, totalF2f, totalReport, cardBreakdowns };
  }, [itemIds, allocs, region, effDays, roundHrs, autoShare, mmmCap]);

  const splitEvenly = () => {
    if (budgetNum <= 0 || itemIds.length === 0) return;
    setAllocs(prev => {
      let lockedSum = 0; const unlockedIds = [];
      itemIds.forEach(id => {
        const a = prev[id] || newAlloc();
        if (a.mode === "hours" && (a.hours > 0 || a.reportHrs > 0)) lockedSum += lockedCost(ALL[baseId(id)], region, a, effDays, mmmCap, a.returnTravel).total;
        else unlockedIds.push(id);
      });
      if (unlockedIds.length === 0) return prev;
      let rptSum = 0; const rc = {};
      unlockedIds.forEach(id => { const rh = (prev[id] || newAlloc()).reportHrs || 0; const c = rh * ALL[baseId(id)][region]; rc[id] = c; rptSum += c; });
      const each = Math.round((Math.max(0, budgetNum - lockedSum - rptSum) / unlockedIds.length) * 100) / 100;
      const next = { ...prev };
      unlockedIds.forEach(id => { next[id] = { ...(prev[id] || newAlloc()), mode: "budget", budget: Math.round((each + rc[id]) * 100) / 100, hours: 0 }; });
      return next;
    });
  };

  const accentLight = color === "#2563eb" ? "#93c5fd" : "#6ee7b7";
  const accentMid = color === "#2563eb" ? "#3b82f6" : "#10b981";

  return (
    <div style={{ background: `linear-gradient(135deg, ${color}0a, ${color}04)`, border: `2px solid ${color}30`, borderRadius: "18px", padding: "20px 22px", marginBottom: "18px", color: t ? t.pageColor : undefined }}>

      {/* ── POOL HEADER ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", paddingBottom: "14px", borderBottom: `1px solid ${color}20` }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: `linear-gradient(135deg, ${color}, ${accentMid})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", fontWeight: 800, color: "#fff" }}>
            {cat === "core" ? "C" : "CB"}
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: t ? t.pageColor : "#f1f5f9" }}>{label}</h2>
            <div style={{ fontSize: "11px", color: t ? t.mutedColor : "#64748b", marginTop: "2px" }}>{itemIds.length} entr{itemIds.length > 1 ? "ies" : "y"} · separate budget pool</div>
          </div>
        </div>
        {itemIds.length > 1 && budgetNum > 0 && (
          <button onClick={() => setRebalanceMode(!rebalanceMode)} style={{
            padding: "6px 14px", borderRadius: "8px", cursor: "pointer", fontSize: "11px", fontWeight: rebalanceMode ? 700 : 500,
            border: rebalanceMode ? "1.5px solid rgba(192,132,252,0.4)" : `1px solid ${t ? t.headerBorder : "rgba(255,255,255,0.1)"}`,
            background: rebalanceMode ? "rgba(192,132,252,0.12)" : t ? t.subtleSurface2 : "rgba(255,255,255,0.03)",
            color: rebalanceMode ? "#c084fc" : t ? t.mutedColor : "#64748b",
          }}>
            {rebalanceMode ? "✓ " : ""}↔ Live Rebalance
          </button>
        )}
      </div>

      {/* Rebalance info */}
      {rebalanceMode && (
        <div style={{ background: "rgba(192,132,252,0.06)", border: "1px solid rgba(192,132,252,0.15)", borderRadius: "10px", padding: "10px 14px", marginBottom: "14px", fontSize: "12px", color: "#c4b5fd", lineHeight: 1.5 }}>
          <strong>↔ Live Rebalance</strong> is active — can exceed pool budget. Drag any budget-mode entry's slider and others adjust proportionally. Hours-locked entries stay fixed.
        </div>
      )}

      {/* ── SCENARIO TABS ── */}
      <div style={{ display: "flex", gap: "4px", marginBottom: "14px", alignItems: "center", flexWrap: "wrap" }}>
        {scenarios.map((s, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center" }}>
            {editingName === i ? (
              <input autoFocus value={s.name}
                onChange={e => renameScenario(i, e.target.value)}
                onBlur={() => setEditingName(null)}
                onKeyDown={e => e.key === "Enter" && setEditingName(null)}
                style={{ padding: "5px 10px", borderRadius: "7px", border: `1px solid ${color}60`, background: `${color}15`, color: accentLight, fontSize: "11.5px", fontWeight: 600, outline: "none", width: "100px" }}
              />
            ) : (
              <button onClick={() => setActiveIdx(i)} onDoubleClick={() => setEditingName(i)} style={{
                padding: "5px 12px", borderRadius: scenarios.length > 1 ? "7px 0 0 7px" : "7px", border: "none", cursor: "pointer",
                fontSize: "11.5px", fontWeight: i === activeIdx ? 700 : 400,
                background: i === activeIdx ? `${color}25` : t ? t.subtleSurface2 : "rgba(255,255,255,0.03)",
                color: i === activeIdx ? accentLight : t ? t.mutedColor : "#64748b",
              }} title="Double-click to rename">{s.name}</button>
            )}
            {/* FIX 3: delete button on ALL tabs (not just active), shown when >1 scenario */}
            {scenarios.length > 1 && editingName !== i && (
              <button onClick={() => removeScenario(i)} style={{ padding: "5px 6px", borderRadius: "0 7px 7px 0", border: "none", cursor: "pointer", background: "rgba(239,68,68,0.08)", color: "#f87171", fontSize: "10px" }} title="Delete this scenario">✕</button>
            )}
          </div>
        ))}
        {/* FIX 3: "New" = always blank, "Duplicate" = copy current */}
        <button onClick={addScenarioEmpty} style={{ padding: "5px 10px", borderRadius: "7px", border: `1px dashed ${t ? t.sectionBorder2 : "rgba(255,255,255,0.12)"}`, background: "transparent", color: t ? t.mutedColor : "#64748b", cursor: "pointer", fontSize: "11px" }}>+ New (blank)</button>
        <button onClick={dupScenario} style={{ padding: "5px 10px", borderRadius: "7px", border: `1px dashed ${t ? t.sectionBorder2 : "rgba(255,255,255,0.12)"}`, background: "transparent", color: t ? t.mutedColor : "#64748b", cursor: "pointer", fontSize: "11px" }}>⎘ Duplicate</button>
        <span style={{ fontSize: "9.5px", color: t ? t.subtleColor : "#475569", marginLeft: "6px" }}>Double-click tab to rename</span>
      </div>

      {/* ── POOL BUDGET INPUT ── */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", marginBottom: budgetNum > 0 ? "12px" : "4px" }}>
        <div style={{ position: "relative" }}>
          <span style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: t ? t.mutedColor : "#64748b", fontSize: "15px", fontWeight: 700 }}>$</span>
          <input type="number" min="0" step="1000" value={sc.budget} placeholder={`Total ${label.toLowerCase()} budget`}
            onChange={e => setBudget(e.target.value)}
            style={{ width: "200px", padding: "9px 11px 9px 26px", background: t ? t.inputBg : "rgba(255,255,255,0.06)", border: `1px solid ${color}30`, borderRadius: "9px", color: t ? t.inputColor : "#f1f5f9", fontSize: "16px", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", outline: "none" }}
          />
        </div>
        <span style={{ fontSize: "12px", color: t ? t.mutedColor : "#64748b", fontWeight: 500 }}>{label} pool</span>
        <button onClick={splitEvenly} style={{ padding: "9px 14px", borderRadius: "9px", cursor: "pointer", border: `1px solid ${color}40`, background: `${color}10`, color: accentLight, fontSize: "12px", fontWeight: 600 }}>Split Remaining Evenly</button>
      </div>

      {/* ── ALLOCATION SUMMARY ── */}
      {budgetNum > 0 && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", fontSize: "11px", marginBottom: "6px" }}>
            {lockedCount > 0 && <span style={{ color: "#34d399" }}>⏱ Locked: <strong>{f$(lockedTotal)}</strong> ({lockedCount})</span>}
            {manualCount > 0 && <span style={{ color: "#fbbf24" }}>$ Manual: <strong>{f$(manualTotal)}</strong> ({manualCount})</span>}
            {autoCount > 0 && <span style={{ color: "#94a3b8" }}>↻ Auto: <strong>{f$(autoTotal)}</strong> ({autoCount})</span>}
            {roundHrs && roundSavings > 0 && <span style={{ color: "#6ee7b7" }}>↓ Rounding saves: {f$(roundSavings)}</span>}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11.5px", marginBottom: "4px" }}>
            <span style={{ color: t ? t.labelColor : "#94a3b8" }}>Allocated: <strong style={{ color: accentLight }}>{f$(allocTotal)}</strong></span>
            <span style={{ color: remaining < -1 ? "#f87171" : Math.abs(remaining) < 1 ? "#6ee7b7" : "#fbbf24", fontWeight: 600 }}>
              {remaining < -1 ? `⚠ Over by ${f$(Math.abs(remaining))}` : Math.abs(remaining) < 1 ? "✓ Fully allocated" : `${f$(remaining)} remaining`}
            </span>
          </div>
          <div style={{ height: "5px", borderRadius: "3px", background: t ? t.progressTrack : "rgba(255,255,255,0.06)", overflow: "hidden" }}>
            <div style={{ height: "100%", borderRadius: "3px", width: `${Math.min(((allocTotal - roundSavings) / budgetNum) * 100, 100)}%`, background: remaining < -1 ? "linear-gradient(90deg, #10b981, #ef4444)" : `linear-gradient(90deg, ${color}, ${color}cc)`, transition: "width 0.3s" }} />
          </div>
        </div>
      )}

      {/* ── GRAND TOTALS ── */}
      {grandTotals.totalBudget > 0 && (
        <div style={{ background: `${color}08`, border: `1px solid ${color}15`, borderRadius: "12px", padding: "12px 16px", marginBottom: "14px", display: "flex", flexWrap: "wrap", gap: "20px", justifyContent: "center" }}>
          {[
            { label: "Total Budget", val: f$(grandTotals.totalBudget), color: accentLight },
            { label: "F2F Hours", val: `${grandTotals.totalF2f}h`, color: "#34d399" },
            ...(grandTotals.totalReport > 0 ? [{ label: "Report Hours", val: `${grandTotals.totalReport}h`, color: "#a78bfa" }] : []),
            { label: "Total Hours", val: `${grandTotals.totalF2f + grandTotals.totalReport}h`, color: t ? t.pageColor : "#e2e8f0" },
          ].map(({ label: lbl, val, color: c }) => (
            <div key={lbl} style={{ textAlign: "center" }}>
              <div style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.5px", color: t ? t.mutedColor : "#64748b" }}>{lbl}</div>
              <div style={{ fontSize: "20px", fontWeight: 700, color: c, fontFamily: "'JetBrains Mono', monospace" }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {/* ── FUNDING PERIODS ── */}
      {grandTotals.totalBudget > 0 && (
        <div style={{ background: fundingPeriodsEnabled ? "rgba(99,102,241,0.06)" : `${color}04`, border: `1px solid ${fundingPeriodsEnabled ? "rgba(99,102,241,0.2)" : `${color}10`}`, borderRadius: "12px", padding: "12px 16px", marginBottom: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button onClick={() => setFundingPeriodsEnabled(!fundingPeriodsEnabled)} style={{
                width: "38px", height: "20px", borderRadius: "10px", border: "none", cursor: "pointer", position: "relative",
                background: fundingPeriodsEnabled ? "rgba(99,102,241,0.5)" : t ? t.progressTrack : "rgba(255,255,255,0.1)",
                transition: "background 0.2s"
              }}>
                <div style={{
                  width: "16px", height: "16px", borderRadius: "50%", background: "#fff", position: "absolute", top: "2px",
                  left: fundingPeriodsEnabled ? "20px" : "2px", transition: "left 0.2s"
                }} />
              </button>
              <span style={{ fontSize: "12px", fontWeight: 600, color: fundingPeriodsEnabled ? "#a78bfa" : t ? t.mutedColor : "#64748b" }}>Funding Periods</span>
            </div>
            {fundingPeriodsEnabled && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "11px", color: t ? t.labelColor : "#94a3b8" }}>Periods:</span>
                {[2, 3, 4, 6, 12].map(n => (
                  <button key={n} onClick={() => setNumFundingPeriods(n)} style={{
                    padding: "4px 10px", borderRadius: "6px", border: "none", cursor: "pointer", fontSize: "11px", fontWeight: n === numFundingPeriods ? 700 : 400,
                    background: n === numFundingPeriods ? "rgba(99,102,241,0.25)" : t ? t.subtleSurface2 : "rgba(255,255,255,0.04)",
                    color: n === numFundingPeriods ? "#c4b5fd" : t ? t.mutedColor : "#64748b",
                  }}>{n}</button>
                ))}
              </div>
            )}
          </div>
          {fundingPeriodsEnabled && (
            <div style={{ marginTop: "12px" }}>
              <div style={{ fontSize: "11px", color: t ? t.mutedColor : "#64748b", marginBottom: "8px" }}>
                Budget released in <strong style={{ color: "#c4b5fd" }}>{numFundingPeriods} periods</strong> · Unused funds roll over to next period
              </div>

              {/* Per-period pool summary */}
              <div style={{ display: "flex", gap: "12px", marginBottom: "10px", flexWrap: "wrap" }}>
                {[
                  { label: "Per Period Budget", val: f$(grandTotals.totalBudget / numFundingPeriods), c: accentLight },
                  { label: "Per Period F2F", val: `${Math.round((grandTotals.totalF2f / numFundingPeriods) * 10) / 10}h`, c: "#34d399" },
                  ...(grandTotals.totalReport > 0 ? [{ label: "Per Period Reports", val: `${Math.round((grandTotals.totalReport / numFundingPeriods) * 10) / 10}h`, c: "#a78bfa" }] : []),
                ].map(({ label: lbl, val, c }) => (
                  <div key={lbl} style={{ background: t ? t.subtleSurface3 : "rgba(255,255,255,0.03)", borderRadius: "8px", padding: "8px 14px", textAlign: "center", flex: "1 1 100px" }}>
                    <div style={{ fontSize: "16px", fontWeight: 700, color: c, fontFamily: "'JetBrains Mono', monospace" }}>{val}</div>
                    <div style={{ fontSize: "9px", color: t ? t.subtleColor : "#475569", textTransform: "uppercase", marginTop: "2px" }}>{lbl}</div>
                  </div>
                ))}
              </div>

              {/* Per-provider per-period table */}
              {grandTotals.cardBreakdowns.length > 0 && (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${t ? t.cardBorder : "rgba(255,255,255,0.08)"}` }}>
                        <th style={{ textAlign: "left", padding: "6px 8px", color: t ? t.labelColor : "#94a3b8", fontWeight: 600 }}>Provider / Support</th>
                        <th style={{ textAlign: "right", padding: "6px 8px", color: t ? t.labelColor : "#94a3b8", fontWeight: 600 }}>Total Budget</th>
                        <th style={{ textAlign: "right", padding: "6px 8px", color: "#c4b5fd", fontWeight: 600 }}>Per Period $</th>
                        <th style={{ textAlign: "right", padding: "6px 8px", color: "#34d399", fontWeight: 600 }}>Per Period F2F</th>
                        {grandTotals.totalReport > 0 && <th style={{ textAlign: "right", padding: "6px 8px", color: "#a78bfa", fontWeight: 600 }}>Per Period Reports</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {grandTotals.cardBreakdowns.filter(cb => cb.sm.roundedBudget > 0).map(cb => {
                        const ppBudget = cb.sm.roundedBudget / numFundingPeriods;
                        const ppF2f = cb.sm.roundedFtf / numFundingPeriods;
                        const ppReport = cb.sm.reportHrs / numFundingPeriods;
                        return (
                          <tr key={cb.id} style={{ borderBottom: `1px solid ${t ? t.cardBorder : "rgba(255,255,255,0.05)"}` }}>
                            <td style={{ padding: "6px 8px", color: t ? t.pageColor : "#e2e8f0" }}>{cb.name}{cb.instLabel && <span style={{ color: t ? t.mutedColor : "#64748b", fontSize: "10px" }}>{cb.instLabel}</span>}</td>
                            <td style={{ textAlign: "right", padding: "6px 8px", color: t ? t.labelColor : "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>{f$(cb.sm.roundedBudget)}</td>
                            <td style={{ textAlign: "right", padding: "6px 8px", color: "#c4b5fd", fontWeight: 600, fontFamily: "'JetBrains Mono', monospace" }}>{f$(ppBudget)}</td>
                            <td style={{ textAlign: "right", padding: "6px 8px", color: "#34d399", fontFamily: "'JetBrains Mono', monospace" }}>{Math.round(ppF2f * 10) / 10}h</td>
                            {grandTotals.totalReport > 0 && <td style={{ textAlign: "right", padding: "6px 8px", color: "#a78bfa", fontFamily: "'JetBrains Mono', monospace" }}>{Math.round(ppReport * 10) / 10}h</td>}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── CARDS ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "12px" }}>
        {itemIds.map(id => {
          const a = allocs[id] || newAlloc();
          const isAuto = a.mode === "budget" && a.budget === 0;
          const cardAuto = isAuto ? autoShare + (a.reportHrs || 0) * ALL[baseId(id)][region] : 0;
          return (
            <Card key={id} instanceKey={id} baseItemId={baseId(id)} instanceLabel={instanceLabel(id)}
              item={ALL[baseId(id)]} region={region} a={a} upd={upd} rm={rm}
              days={effDays} poolBudget={budgetNum} autoShare={cardAuto} roundHrs={roundHrs}
              planStart={planStart} planEnd={planEnd} pName={pName} mmmCap={mmmCap}
              mmmGroup={mmmGroup} sliderMode={sliderMode} rebalanceMode={rebalanceMode}
              poolLabel={label} onRebalanceSlide={onRebalanceSlide}
              onAddInstance={onAddInstance ? () => onAddInstance(baseId(id), cat) : null}
              t={t} />
          );
        })}
      </div>
    </div>
  );
}
