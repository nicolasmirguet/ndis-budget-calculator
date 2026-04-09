import React, { useState } from 'react';
import { FREQ } from '../data/supports';
import { f$, fH, cappedTravel, lockedCost, cardSummary } from '../utils/calculations';
import { downloadJpeg, genEmail } from '../utils/exports';

export default function Card({
  instanceKey, baseItemId, instanceLabel,
  item, region, a, upd, rm, days, poolBudget, autoShare, roundHrs,
  planStart, planEnd, pName, mmmCap, mmmGroup, sliderMode, rebalanceMode,
  poolLabel, onRebalanceSlide, onAddInstance, t
}) {
  const id = instanceKey;
  const rate = item[region];
  const tr = item.travel50 ? rate * 0.5 : rate;
  const isHours = a.mode === "hours";
  const trvl = cappedTravel(a.travelMins, mmmCap);
  const returnTravel = !!a.returnTravel;
  const travelLegs = returnTravel ? 2 : 1;
  const reportHrs = a.reportHrs || 0;
  const reportCost = reportHrs * rate;

  let effBudget = 0;
  if (isHours && (a.hours > 0 || reportHrs > 0)) effBudget = lockedCost(item, region, a, days, mmmCap, returnTravel).total;
  else if (!isHours) effBudget = a.budget > 0 ? a.budget : (autoShare || 0);

  const sm = cardSummary(item, region, a, days, effBudget, roundHrs, mmmCap);
  const pct = poolBudget > 0 ? (sm.roundedBudget / poolBudget) * 100 : 0;
  const [emailOpen, setEmailOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [travelInfo, setTravelInfo] = useState(false);
  const emailText = genEmail(item, sm, planStart, planEnd, pName, mmmGroup, mmmCap, poolLabel);
  const copyEmail = () => { navigator.clipboard.writeText(emailText).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); };
  const travelOpts = [0, 15, 30, 45, 60].filter(m => m === 0 || m <= mmmCap);

  const cardBg = t ? (isHours ? t.cardBgHours : t.cardBg) : (isHours ? "rgba(15,23,42,0.85)" : "rgba(15,23,42,0.6)");
  const cardBorder = t ? (isHours ? `1.5px solid ${t.cardBorderHours}` : `1px solid ${t.cardBorder}`) : (isHours ? "1.5px solid rgba(52,211,153,0.25)" : "1px solid rgba(255,255,255,0.08)");

  return (
    <div style={{ background: cardBg, border: cardBorder, borderRadius: "16px", padding: "18px 20px" }}>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "14px" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "15px", fontWeight: 700, color: t ? t.pageColor : "#e2e8f0" }}>
            {item.name}
            {instanceLabel && <span style={{ fontSize: "11px", fontWeight: 500, color: t ? t.mutedColor : "#64748b", marginLeft: "6px" }}>{instanceLabel}</span>}
          </div>
          <div style={{ fontSize: "11px", color: t ? t.mutedColor : "#64748b", marginTop: "3px" }}>
            {f$(rate)}/{item.unit}
            {item.travel50
              ? <span style={{ color: "#f59e0b" }}> · Travel at 50% rate ({f$(tr)}/hr)</span>
              : <span style={{ color: "#f59e0b" }}> · Travel at primary support rate</span>
            }
          </div>
        </div>
        <div style={{ display: "flex", gap: "5px", alignItems: "center", flexShrink: 0 }}>
          {isHours && <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#34d399", background: "rgba(52,211,153,0.1)", padding: "2px 7px", borderRadius: "5px", textTransform: "uppercase" }}>Locked</span>}
          {/* FIX 2: Add worker/instance button */}
          {onAddInstance && (
            <button onClick={onAddInstance} title="Add another worker using this same support" style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "5px", cursor: "pointer", color: "#a78bfa", fontSize: "11px", padding: "2px 7px", fontWeight: 600 }}>+ Worker</button>
          )}
          <button onClick={() => rm(id)} style={{ background: "none", border: "none", cursor: "pointer", color: t ? t.subtleColor : "#475569", fontSize: "15px", padding: "2px" }}>✕</button>
        </div>
      </div>

      {/* PROMINENT BUDGET TOTAL for hours-locked cards */}
      {isHours && sm.roundedBudget > 0 && (
        <div style={{ background: "linear-gradient(135deg, rgba(251,191,36,0.08), rgba(245,158,11,0.04))", border: "1px solid rgba(251,191,36,0.2)", borderRadius: "12px", padding: "12px 14px", marginBottom: "14px", textAlign: "center" }}>
          <div style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.5px", color: t ? t.labelColor : "#94a3b8", marginBottom: "4px" }}>Total Budget Required</div>
          <div style={{ fontSize: "24px", fontWeight: 700, color: "#fbbf24", fontFamily: "'JetBrains Mono', monospace" }}>{f$(sm.roundedBudget)}</div>
          <div style={{ fontSize: "11px", color: t ? t.mutedColor : "#64748b", marginTop: "2px" }}>
            {sm.roundedFtf}h f2f{sm.reportHrs > 0 ? ` + ${sm.reportHrs}h reports` : ""}{sm.travelMins > 0 ? ` + travel${returnTravel ? " (both ways)" : ""}` : ""}
          </div>
        </div>
      )}

      {/* Mode toggle */}
      <div style={{ display: "flex", gap: "3px", marginBottom: "12px", background: t ? t.subtleSurface2 : "rgba(255,255,255,0.03)", borderRadius: "9px", padding: "2px" }}>
        <button onClick={() => upd(id, { mode: "budget" })} style={{ flex: 1, padding: "6px", borderRadius: "7px", border: "none", cursor: "pointer", fontSize: "11.5px", fontWeight: !isHours ? 700 : 400, background: !isHours ? "rgba(251,191,36,0.12)" : "transparent", color: !isHours ? "#fbbf24" : t ? t.mutedColor : "#64748b" }}>$ Budget</button>
        <button onClick={() => upd(id, { mode: "hours" })} style={{ flex: 1, padding: "6px", borderRadius: "7px", border: "none", cursor: "pointer", fontSize: "11.5px", fontWeight: isHours ? 700 : 400, background: isHours ? "rgba(52,211,153,0.12)" : "transparent", color: isHours ? "#34d399" : t ? t.mutedColor : "#64748b" }}>⏱ Set Hours</button>
      </div>

      {/* BUDGET INPUT */}
      {!isHours && (
        <div style={{ marginBottom: "12px" }}>
          <div style={{ position: "relative" }}>
            <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: t ? t.mutedColor : "#64748b", fontSize: "15px", fontWeight: 600 }}>$</span>
            <input type="number" min="0" step="100"
              value={a.budget > 0 ? a.budget : (autoShare > 0 ? autoShare : "")} placeholder="0.00"
              onChange={e => upd(id, { budget: parseFloat(e.target.value) || 0 })}
              style={{ width: "100%", padding: "10px 12px 10px 28px", boxSizing: "border-box", background: t ? t.inputBg : "rgba(255,255,255,0.06)", border: a.budget > 0 ? `1px solid ${t ? t.inputBorder : "rgba(255,255,255,0.12)"}` : autoShare > 0 ? "1px solid rgba(251,191,36,0.15)" : `1px solid ${t ? t.inputBorder : "rgba(255,255,255,0.12)"}`, borderRadius: "9px", color: t ? t.inputColor : "#f1f5f9", fontSize: "16px", fontWeight: 600, fontFamily: "'JetBrains Mono', monospace", outline: "none" }}
            />
          </div>
          {a.budget === 0 && autoShare > 0 && <div style={{ fontSize: "10px", color: "#fbbf24", marginTop: "3px" }}>Auto-filled from remaining</div>}
          {sliderMode && poolBudget > 0 && !rebalanceMode && (
            <input type="range" min="0" max={poolBudget} step={50} value={a.budget > 0 ? a.budget : (autoShare || 0)}
              onChange={e => upd(id, { budget: parseFloat(e.target.value) || 0 })}
              style={{ width: "100%", marginTop: "6px", accentColor: "#fbbf24", cursor: "pointer" }} />
          )}
          {rebalanceMode && poolBudget > 0 && (
            <div style={{ marginTop: "8px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: t ? t.mutedColor : "#64748b", marginBottom: "2px" }}>
                <span>$0</span>
                <span style={{ color: "#c084fc", fontWeight: 600 }}>↔ Drag to rebalance (can exceed pool)</span>
                <span>{f$(poolBudget)}</span>
              </div>
              <input type="range" min="0" max={poolBudget * 1.5} step={50}
                value={a.budget > 0 ? a.budget : (autoShare || 0)}
                onChange={e => onRebalanceSlide(id, parseFloat(e.target.value) || 0)}
                style={{ width: "100%", accentColor: "#c084fc", cursor: "pointer", height: "6px" }} />
            </div>
          )}
        </div>
      )}

      {/* HOURS INPUT */}
      {isHours && (
        <div style={{ marginBottom: "12px" }}>
          <div style={{ display: "flex", gap: "7px", alignItems: "center", flexWrap: "wrap" }}>
            <input type="number" min="0" step="0.5" value={a.hours || ""} placeholder="0"
              onChange={e => upd(id, { hours: parseFloat(e.target.value) || 0 })}
              style={{ width: "75px", padding: "10px", background: t ? t.inputBg : "rgba(255,255,255,0.06)", border: `1px solid ${t ? t.cardBorderHours : "rgba(52,211,153,0.25)"}`, borderRadius: "9px", color: t ? t.accentGreen : "#6ee7b7", fontSize: "16px", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", textAlign: "center", outline: "none" }} />
            <span style={{ fontSize: "12px", color: t ? t.labelColor : "#94a3b8" }}>hrs</span>
            <div style={{ display: "flex", gap: "2px", background: t ? t.subtleSurface2 : "rgba(255,255,255,0.03)", borderRadius: "8px", padding: "2px" }}>
              {FREQ.map(f => (
                <button key={f.key} onClick={() => upd(id, { freq: f.key })} style={{ padding: "5px 9px", borderRadius: "6px", border: "none", cursor: "pointer", fontSize: "10.5px", fontWeight: (a.freq || "week") === f.key ? 700 : 400, background: (a.freq || "week") === f.key ? "rgba(52,211,153,0.18)" : "transparent", color: (a.freq || "week") === f.key ? "#6ee7b7" : t ? t.mutedColor : "#64748b" }}>{f.label}</button>
              ))}
            </div>
          </div>
          {sliderMode && (
            <input type="range" min="0" max="30" step={0.5} value={a.hours || 0}
              onChange={e => upd(id, { hours: parseFloat(e.target.value) || 0 })}
              style={{ width: "100%", marginTop: "6px", accentColor: "#34d399", cursor: "pointer" }} />
          )}
        </div>
      )}

      {/* TRAVEL — FIX 4: return travel toggle */}
      <div style={{ background: t ? t.accentAmberBg : "rgba(245,158,11,0.04)", border: `1px solid ${t ? t.accentAmberBorder : "rgba(245,158,11,0.1)"}`, borderRadius: "10px", padding: "9px 12px", marginBottom: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "13px" }}>🚗</span>
          <span style={{ fontSize: "11.5px", color: "#fbbf24", fontWeight: 600 }}>Travel:</span>
          <div style={{ display: "flex", gap: "2px", background: t ? t.subtleSurface2 : "rgba(255,255,255,0.03)", borderRadius: "7px", padding: "2px" }}>
            {travelOpts.map(m => (
              <button key={m} onClick={() => upd(id, { travelMins: m })} style={{ padding: "4px 8px", borderRadius: "5px", border: "none", cursor: "pointer", fontSize: "10.5px", fontWeight: trvl === m ? 700 : 400, background: trvl === m ? "rgba(245,158,11,0.18)" : "transparent", color: trvl === m ? "#fbbf24" : t ? t.mutedColor : "#64748b" }}>{m === 0 ? "None" : `${m}m`}</button>
            ))}
          </div>
          <span style={{ fontSize: "10px", color: t ? t.mutedColor : "#64748b" }}>{mmmGroup} cap: {mmmCap}min</span>
          <button onClick={() => setTravelInfo(!travelInfo)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "10px", color: "#fbbf24", textDecoration: "underline", padding: 0 }}>{travelInfo ? "Hide" : "ⓘ Rules"}</button>
        </div>

        {/* FIX 4: Return travel toggle — only show if travel > 0 */}
        {trvl > 0 && (
          <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <div style={{ fontSize: "11px", color: t ? t.labelColor : "#94a3b8" }}>
              One-way: <strong style={{ color: "#f59e0b" }}>{f$((trvl / 60) * tr)}</strong>/visit
            </div>
            <button
              onClick={() => upd(id, { returnTravel: !returnTravel })}
              style={{
                padding: "3px 10px", borderRadius: "6px", border: returnTravel ? "1.5px solid rgba(239,68,68,0.45)" : "1px solid rgba(245,158,11,0.25)",
                background: returnTravel ? "rgba(239,68,68,0.12)" : "rgba(245,158,11,0.06)",
                color: returnTravel ? "#f87171" : "#fbbf24", cursor: "pointer", fontSize: "10.5px", fontWeight: returnTravel ? 700 : 500,
              }}
            >
              {returnTravel ? "✓ Both ways" : "One way"} — click to {returnTravel ? "switch to one-way" : "add return"}
            </button>
            {returnTravel && (
              <div style={{ fontSize: "10px", color: "#f87171", background: "rgba(239,68,68,0.06)", borderRadius: "5px", padding: "2px 7px" }}>
                ⚠ Return travel is non-standard — confirm pre-agreement
              </div>
            )}
          </div>
        )}

        {trvl > 0 && (
          <div style={{ fontSize: "11px", color: t ? t.labelColor : "#94a3b8", marginTop: "4px" }}>
            {returnTravel
              ? <>Both ways: <strong style={{ color: "#f87171" }}>{f$((trvl / 60) * tr * 2)}</strong>/visit (2 × {f$((trvl / 60) * tr)})</>
              : <>Up to {trvl}min at {item.travel50 ? "50% of hourly rate" : "primary support rate"} ({f$(tr)}/hr) = <strong style={{ color: "#f59e0b" }}>up to {f$((trvl / 60) * tr)}</strong>/visit</>
            }
          </div>
        )}

        {travelInfo && (
          <div style={{ marginTop: "8px", background: "rgba(0,0,0,0.15)", borderRadius: "8px", padding: "10px 12px", fontSize: "11px", lineHeight: 1.65, color: t ? t.pageColor : "#cbd5e1" }}>
            <div style={{ fontWeight: 700, color: "#fbbf24", marginBottom: "6px" }}>NDIS Travel Rules (2025–26)</div>
            <div style={{ marginBottom: "4px" }}><strong style={{ color: "#f59e0b" }}>1.</strong> Travel TO participant claimable up to {mmmCap}min ({mmmGroup}), per eligible worker.</div>
            <div style={{ marginBottom: "4px" }}><strong style={{ color: "#f59e0b" }}>2.</strong> Return travel only from last participant to usual workplace, only where provider must pay the worker for that time, also capped at {mmmCap}min.</div>
            <div style={{ marginBottom: "4px" }}><strong style={{ color: "#f59e0b" }}>3.</strong> {item.travel50 ? "Therapy travel at 50% of hourly price limit." : "Support worker travel at the same rate agreed for the primary support, or lower if agreed."} Claimed separately via Provider Travel line item.</div>
            <div style={{ marginBottom: "4px" }}><strong style={{ color: "#f59e0b" }}>4.</strong> Must be pre-agreed in service agreement. Face-to-face support only.</div>
            <div style={{ marginBottom: "4px" }}><strong style={{ color: "#f59e0b" }}>5.</strong> Multiple participants in a region: apportion travel between them by agreement.</div>
            <div style={{ marginTop: "6px", padding: "6px 8px", background: "rgba(245,158,11,0.06)", borderRadius: "6px", color: "#fbbf24", fontWeight: 600, fontSize: "10.5px", lineHeight: 1.6 }}>
              ⚠ Return travel is non-standard and must be explicitly pre-agreed and documented. Default is one-leg travel only. All claims on actual time incurred.
            </div>
          </div>
        )}
      </div>

      {/* REPORTS */}
      {item.hasReports && (
        <div style={{ background: t ? t.accentPurpleBg : "rgba(99,102,241,0.04)", border: `1px solid ${t ? t.accentPurpleBorder : "rgba(99,102,241,0.12)"}`, borderRadius: "10px", padding: "9px 12px", marginBottom: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "13px" }}>📝</span>
            <span style={{ fontSize: "11.5px", color: "#a78bfa", fontWeight: 600 }}>Reports & non-f2f:</span>
            <input type="number" min="0" step="1" value={reportHrs || ""} placeholder="0"
              onChange={e => upd(id, { reportHrs: parseFloat(e.target.value) || 0 })}
              style={{ width: "60px", padding: "5px 8px", background: t ? t.inputBg : "rgba(255,255,255,0.06)", border: "1px solid rgba(139,92,246,0.2)", borderRadius: "7px", color: "#c4b5fd", fontSize: "14px", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", textAlign: "center", outline: "none" }} />
            <span style={{ fontSize: "11.5px", color: t ? t.labelColor : "#94a3b8" }}>hrs total</span>
          </div>
          {reportHrs > 0 && <div style={{ fontSize: "11px", color: t ? t.labelColor : "#94a3b8", marginTop: "5px" }}>{reportHrs}hrs × {f$(rate)}/hr = <strong style={{ color: "#a78bfa" }}>{f$(reportCost)}</strong></div>}
        </div>
      )}

      {/* Progress + breakdown */}
      {poolBudget > 0 && sm.roundedBudget > 0 && (
        <div style={{ marginBottom: "10px" }}>
          <div style={{ height: "4px", borderRadius: "2px", background: t ? t.progressTrack : "rgba(255,255,255,0.06)", overflow: "hidden" }}>
            <div style={{ height: "100%", borderRadius: "2px", width: `${Math.min(pct, 100)}%`, background: isHours ? "linear-gradient(90deg, #10b981, #34d399)" : "linear-gradient(90deg, #f59e0b, #fbbf24)", transition: "width 0.3s" }} />
          </div>
          <div style={{ fontSize: "10px", color: t ? t.subtleColor : "#475569", marginTop: "3px", textAlign: "right" }}>{pct.toFixed(1)}% of pool</div>
        </div>
      )}
      {sm.roundedBudget > 0 && days > 0 && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "5px" }}>
            {[{ l: "F2F Total", v: `${sm.roundedFtf}h`, c: "#34d399" }, { l: "F2F /wk", v: fH(sm.wkH), c: "#fbbf24" }, { l: "F2F /fn", v: fH(sm.fnH), c: "#fb923c" }, { l: "F2F /mo", v: fH(sm.moH), c: "#a78bfa" }].map(({ l, v, c }) => (
              <div key={l} style={{ background: t ? t.subtleSurface3 : "rgba(255,255,255,0.03)", borderRadius: "8px", padding: "7px 5px", textAlign: "center" }}>
                <div style={{ fontSize: "14px", fontWeight: 700, color: c, fontFamily: "'JetBrains Mono', monospace" }}>{v}</div>
                <div style={{ fontSize: "9px", color: t ? t.subtleColor : "#475569", marginTop: "1px", textTransform: "uppercase" }}>{l}</div>
              </div>
            ))}
          </div>
          {sm.savings > 0 && <div style={{ marginTop: "6px", textAlign: "center", fontSize: "11px", color: "#6ee7b7", background: "rgba(52,211,153,0.05)", borderRadius: "6px", padding: "4px" }}>Rounded {sm.ftfHours.toFixed(1)}h → {sm.roundedFtf}h · <strong>{f$(sm.savings)}</strong> leftover</div>}
          {sm.reportHrs > 0 && <div style={{ marginTop: "5px", textAlign: "center", fontSize: "11px", color: t ? t.labelColor : "#94a3b8" }}>+ <strong style={{ color: "#a78bfa" }}>{sm.reportHrs}hrs</strong> reports = <strong style={{ color: t ? t.pageColor : "#e2e8f0" }}>{sm.totalHrs}hrs</strong> total billable</div>}
        </>
      )}

      {/* Actions */}
      {sm.roundedBudget > 0 && (
        <div style={{ display: "flex", gap: "6px", marginTop: "14px" }}>
          <button onClick={() => downloadJpeg(item, sm, planStart, planEnd, pName, mmmGroup, poolLabel)} style={{ flex: 1, padding: "8px", borderRadius: "8px", border: "1px solid rgba(99,102,241,0.2)", background: "rgba(99,102,241,0.06)", color: "#a78bfa", cursor: "pointer", fontSize: "11.5px", fontWeight: 600 }}>📷 JPEG</button>
          <button onClick={() => setEmailOpen(!emailOpen)} style={{ flex: 1, padding: "8px", borderRadius: "8px", border: "1px solid rgba(52,211,153,0.2)", background: "rgba(5,150,105,0.06)", color: "#6ee7b7", cursor: "pointer", fontSize: "11.5px", fontWeight: 600 }}>{emailOpen ? "Hide" : "📧 Email"}</button>
        </div>
      )}
      {emailOpen && (
        <div style={{ marginTop: "10px", background: t ? t.subtleSurface2 : "rgba(255,255,255,0.03)", border: `1px solid ${t ? t.dropdownBorder : "rgba(255,255,255,0.08)"}`, borderRadius: "10px", padding: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: t ? t.labelColor : "#94a3b8" }}>Email to provider:</span>
            <button onClick={copyEmail} style={{ padding: "5px 12px", borderRadius: "6px", border: "1px solid rgba(52,211,153,0.2)", background: "rgba(5,150,105,0.08)", color: copied ? "#34d399" : "#6ee7b7", cursor: "pointer", fontSize: "11px", fontWeight: 600 }}>{copied ? "✓ Copied!" : "Copy"}</button>
          </div>
          <pre style={{ margin: 0, fontSize: "12px", color: t ? t.pageColor : "#cbd5e1", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "'DM Sans', system-ui" }}>{emailText}</pre>
        </div>
      )}
    </div>
  );
}
