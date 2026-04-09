import { f$, fH, fmtDate } from './calculations';

// ─── JPEG Download ──────────────────────────────────────────────────
export function downloadJpeg(item, sm, planStart, planEnd, pName, mmmGroup, poolLabel) {
  const W = 820, H = 560;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");

  const bg = x.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0f172a");
  bg.addColorStop(1, "#1e293b");
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);

  x.fillStyle = "rgba(37,99,235,0.15)";
  x.fillRect(0, 0, W, 70);
  x.fillStyle = "#e2e8f0";
  x.font = "bold 22px system-ui";
  x.fillText(item.name, 24, 42);
  x.fillStyle = "#94a3b8";
  x.font = "13px system-ui";
  x.fillText(`${poolLabel} · ${fmtDate(planStart)} – ${fmtDate(planEnd)}`, 24, 60);

  if (pName) {
    x.fillStyle = "#64748b";
    x.font = "12px system-ui";
    const pt = `Participant: ${pName}`;
    x.fillText(pt, W - 24 - x.measureText(pt).width, 42);
  }

  let y = 100;
  const lbl = (t, yy) => { x.fillStyle = "#64748b"; x.font = "12px system-ui"; x.fillText(t, 24, yy); };
  const val = (t, yy, col) => { x.fillStyle = col || "#f1f5f9"; x.font = "bold 16px system-ui"; x.fillText(t, 240, yy); };

  lbl("Hourly rate:", y); val(f$(sm.rate) + "/hr", y); y += 28;
  lbl("Total budget allocated:", y); val(f$(sm.roundedBudget), y, "#fbbf24"); y += 28;
  if (sm.reportHrs > 0) { lbl("Report / non-f2f hours:", y); val(`${sm.reportHrs} hrs (${f$(sm.reportCost)})`, y, "#a78bfa"); y += 28; }
  if (sm.travelMins > 0) { lbl("Travel per visit:", y); val(`Up to ${sm.travelMins} min at 50% hourly rate (${f$(sm.tr)}/hr) – ${mmmGroup} cap`, y, "#f59e0b"); y += 28; }
  lbl("Face-to-face hours:", y); val(`${sm.roundedFtf} hrs total`, y, "#34d399"); y += 28;
  lbl("Breakdown:", y); val(`${fH(sm.wkH)} /wk  ·  ${fH(sm.fnH)} /fn  ·  ${fH(sm.moH)} /mo`, y); y += 28;
  if (sm.reportHrs > 0) { lbl("Total billable hours:", y); val(`${sm.totalHrs} hrs`, y); y += 28; }
  if (sm.savings > 0) { lbl("Rounding savings:", y); val(f$(sm.savings) + " leftover", y, "#6ee7b7"); y += 28; }

  y += 10;
  x.strokeStyle = "rgba(255,255,255,0.08)";
  x.lineWidth = 1;
  x.beginPath(); x.moveTo(24, y); x.lineTo(W - 24, y); x.stroke();
  y += 18;
  x.fillStyle = "#94a3b8"; x.font = "12px system-ui";
  x.fillText("One-leg travel only (to participant). Return travel not included — recalculate if applicable.", 24, y);
  x.fillStyle = "#475569"; x.font = "11px system-ui";
  x.fillText("NDIS price limit 2025–26 v1.1. Actual provider rates may differ.", 24, H - 24);

  c.toBlob(blob => {
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.download = `NDIS-${item.name.replace(/[^a-zA-Z0-9]/g, "_")}.jpg`;
    a.href = u;
    a.click();
    URL.revokeObjectURL(u);
  }, "image/jpeg", 0.95);
}

// ─── Email Generation ───────────────────────────────────────────────
export function genEmail(item, sm, planStart, planEnd, pName, mmmGroup, mmmCap, poolLabel) {
  const l = [];
  l.push(`Hi,`);
  l.push(``);
  l.push(`I'm writing to confirm the proposed ${poolLabel} budget allocation for ${item.name} services${pName ? ` for ${pName}` : ""} and to request a service agreement.`);
  l.push(``);
  l.push(`Plan period: ${fmtDate(planStart)} – ${fmtDate(planEnd)}`);
  l.push(``);
  l.push(`--- Budget Allocation ---`);
  l.push(`Total budget: ${f$(sm.roundedBudget)}`);
  l.push(`Hourly rate: ${f$(sm.rate)}/hr (NDIS price limit 2025–26)`);
  l.push(`Face-to-face hours: ${sm.roundedFtf} hrs`);
  if (sm.reportHrs > 0) l.push(`Report / non-face-to-face hours: ${sm.reportHrs} hrs (${f$(sm.reportCost)})`);
  if (sm.travelMins > 0) {
    l.push(`Travel: up to ${sm.travelMins} minutes per visit at ${item.travel50 ? `50% of the hourly rate (${f$(sm.tr)}/hr)` : `the same hourly rate agreed for the primary support (${f$(sm.tr)}/hr)`}, claimed on actual travel time in line with NDIS ${mmmGroup} caps`);
  }
  l.push(``);
  l.push(`--- Session Frequency ---`);
  l.push(`Approximately ${fH(sm.wkH)} per week / ${fH(sm.fnH)} per fortnight / ${fH(sm.moH)} per month`);
  if (sm.reportHrs > 0) l.push(`Total billable hours (including reports): ${sm.totalHrs} hrs`);
  if (sm.savings > 0) l.push(`Note: hours have been rounded down, leaving ${f$(sm.savings)} as a buffer.`);
  l.push(``);
  l.push(`--- Travel Claiming Notes ---`);
  l.push(`Travel time will be claimed on actuals, up to the NDIA cap for the participant's ${mmmGroup} area, maximum ${mmmCap} minutes travel time to attend the participant, per eligible worker.`);
  l.push(``);
  l.push(`Please note:`);
  l.push(`• Provider travel can only be claimed where it is allowed for the support item, is face-to-face, and is agreed in advance within the service agreement.`);
  l.push(`• Return travel may be claimable only in specific circumstances, typically from the last participant back to the provider's usual place of work, and only where the provider must pay the worker for that return travel time, capped at ${mmmCap} minutes in ${mmmGroup}.`);
  l.push(`• ${item.travel50 ? "Therapy travel is claimable at 50% of the relevant hourly price limit." : "Travel time must be claimed separately to the primary support using the Provider Travel option, at the same hourly rate agreed for the primary support, or lower if agreed."}`);
  l.push(`• Where a worker visits more than one participant in a region, it is reasonable to apportion travel time between participants, with agreement in advance.`);
  l.push(`• Travel claims must reflect actual travel time incurred, not a flat per-visit charge.`);
  l.push(`• This budget accounts for one-leg travel only (travel TO the participant). Return travel has not been included. If you are eligible to claim return travel on specific visits, this additional cost will need to be added to the budget and the allocation recalculated accordingly.`);
  l.push(``);
  l.push(`Could you please prepare a service agreement based on these figures? I've attached a summary card for your reference.`);
  l.push(``);
  l.push(`Please let me know if you have any questions or if these figures need adjusting.`);
  l.push(``);
  l.push(`Kind regards`);
  return l.join("\n");
}
