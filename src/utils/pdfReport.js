import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { ALL, ITEM_CAT } from '../data/supports';
import { f$, fH, cardSummary, lockedCost, newAlloc, d2w, d2mo, fmtDate } from './calculations';

const baseId = (key) => key.split("::")[0];

export function generatePdfReport({
  pName, planStart, planEnd, region, mmm, mmmCap,
  coreIds, cbIds, coreScenarios, cbScenarios, coreActiveIdx, cbActiveIdx,
  effDays, roundHrs, fundingPeriods, numFundingPeriods,
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 14; // margin
  let y = M;

  const addPage = () => { doc.addPage(); y = M; };
  const checkSpace = (needed) => { if (y + needed > 280) addPage(); };

  // ── Colors ──
  const blue = [37, 99, 235];
  const green = [5, 150, 105];
  const purple = [139, 92, 246];
  const dark = [15, 23, 42];
  const muted = [100, 116, 139];

  // ── Header ──
  doc.setFillColor(...purple);
  doc.rect(0, 0, W, 32, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('NDIS Budget Report', M, 14);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`2025–26 Price Limits  •  Generated ${new Date().toLocaleDateString('en-AU')}`, M, 22);
  if (pName) doc.text(pName, W - M, 14, { align: 'right' });
  y = 40;

  // ── Plan Details ──
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...dark);
  doc.text('Plan Details', M, y); y += 7;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...muted);
  const details = [
    ['Participant', pName || '—'],
    ['Plan Period', `${fmtDate(planStart) || '—'} → ${fmtDate(planEnd) || '—'}`],
    ['Effective Days', `${effDays} days (${d2w(effDays).toFixed(1)} weeks)`],
    ['Region', region.charAt(0).toUpperCase() + region.slice(1)],
    ['MMM', `${mmm} — travel cap ${mmmCap} min`],
  ];
  details.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...dark);
    doc.text(`${label}:`, M, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...muted);
    doc.text(val, M + 40, y);
    y += 5;
  });
  y += 6;

  // ── Helper: process pool ──
  const processPool = (label, color, itemIds, scenarios, activeIdx) => {
    const sc = scenarios[activeIdx] || { name: "Option A", allocs: {}, budget: "" };
    const budgetNum = parseFloat(sc.budget) || 0;
    const allocs = sc.allocs || {};

    // Compute auto share
    let locked = 0, manual = 0;
    const autoIds = [];
    itemIds.forEach(id => {
      const a = allocs[id] || newAlloc();
      if (a.mode === "hours" && (a.hours > 0 || (a.reportHrs || 0) > 0)) locked += lockedCost(ALL[baseId(id)], region, a, effDays, mmmCap, a.returnTravel).total;
      else if (a.mode === "budget" && a.budget > 0) manual += a.budget;
      else autoIds.push(id);
    });
    let autoReportSum = 0;
    autoIds.forEach(id => { autoReportSum += ((allocs[id] || newAlloc()).reportHrs || 0) * ALL[baseId(id)][region]; });
    const leftover = budgetNum > 0 ? Math.max(0, budgetNum - locked - manual - autoReportSum) : 0;
    const autoShare = autoIds.length > 0 ? Math.round((leftover / autoIds.length) * 100) / 100 : 0;

    checkSpace(20);
    doc.setFillColor(...color);
    doc.rect(M, y - 1, W - M * 2, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text(`${label} — ${sc.name}`, M + 3, y + 5);
    if (budgetNum > 0) doc.text(`Pool: ${f$(budgetNum)}`, W - M - 3, y + 5, { align: 'right' });
    y += 12;

    // Table rows
    const rows = [];
    let totalBudget = 0, totalF2f = 0, totalReport = 0;

    itemIds.forEach(id => {
      const a = allocs[id] || newAlloc();
      const item = ALL[baseId(id)];
      const isAuto = a.mode === "budget" && a.budget === 0;
      let eff = 0;
      if (a.mode === "hours" && (a.hours > 0 || (a.reportHrs || 0) > 0)) eff = lockedCost(item, region, a, effDays, mmmCap, a.returnTravel).total;
      else if (a.budget > 0) eff = a.budget;
      else if (isAuto) eff = autoShare + ((a.reportHrs || 0) * item[region]);
      const sm = cardSummary(item, region, a, effDays, eff, roundHrs, mmmCap);

      if (sm.roundedBudget > 0) {
        rows.push([
          item.name,
          `${f$(item[region])}/${item.unit}`,
          a.mode === 'hours' ? 'Hours' : 'Budget',
          f$(sm.roundedBudget),
          `${sm.roundedFtf}h`,
          fH(sm.wkH),
          sm.reportHrs > 0 ? `${sm.reportHrs}h` : '—',
        ]);
        totalBudget += sm.roundedBudget;
        totalF2f += sm.roundedFtf;
        totalReport += sm.reportHrs;
      }
    });

    if (rows.length > 0) {
      doc.autoTable({
        startY: y,
        margin: { left: M, right: M },
        head: [['Support', 'Rate', 'Mode', 'Budget', 'F2F Hrs', 'Hrs/Wk', 'Reports']],
        body: rows,
        foot: [['TOTAL', '', '', f$(totalBudget), `${totalF2f}h`, '', totalReport > 0 ? `${totalReport}h` : '—']],
        styles: { fontSize: 8, cellPadding: 2, textColor: dark },
        headStyles: { fillColor: color, textColor: [255, 255, 255], fontStyle: 'bold' },
        footStyles: { fillColor: [241, 245, 249], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: 45 },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
        },
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    // Funding periods
    if (fundingPeriods && numFundingPeriods > 1 && rows.length > 0) {
      checkSpace(16);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...purple);
      doc.text(`Funding Periods: ${numFundingPeriods} periods`, M, y); y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...muted);
      doc.setFontSize(9);
      doc.text(`Per period: ${f$(totalBudget / numFundingPeriods)} budget  •  ${Math.round(totalF2f / numFundingPeriods * 10) / 10}h F2F`, M, y);
      y += 8;
    }

    return { totalBudget, totalF2f, totalReport };
  };

  // ── Process Core ──
  let coreTotals = { totalBudget: 0, totalF2f: 0, totalReport: 0 };
  if (coreIds.length > 0) {
    coreTotals = processPool('Core Supports', blue, coreIds, coreScenarios, coreActiveIdx);
  }

  // ── Process CB ──
  let cbTotals = { totalBudget: 0, totalF2f: 0, totalReport: 0 };
  if (cbIds.length > 0) {
    cbTotals = processPool('Capacity Building', green, cbIds, cbScenarios, cbActiveIdx);
  }

  // ── Grand Total ──
  checkSpace(30);
  doc.setFillColor(241, 245, 249);
  doc.rect(M, y, W - M * 2, 20, 'F');
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...dark);
  doc.text('Grand Total', M + 3, y + 8);
  doc.text(f$(coreTotals.totalBudget + cbTotals.totalBudget), W - M - 3, y + 8, { align: 'right' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...muted);
  doc.text(`F2F: ${coreTotals.totalF2f + cbTotals.totalF2f}h  •  Reports: ${coreTotals.totalReport + cbTotals.totalReport}h  •  Total: ${coreTotals.totalF2f + cbTotals.totalF2f + coreTotals.totalReport + cbTotals.totalReport}h`, M + 3, y + 15);
  y += 28;

  // ── Footer ──
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text(`NDIS Budget Report — ${pName || 'Participant'} — Page ${i}/${pageCount}`, W / 2, 290, { align: 'center' });
    doc.text('Generated by NDIS Budget Calculator', W / 2, 294, { align: 'center' });
  }

  // ── Save ──
  const filename = `NDIS-Report-${pName ? pName.replace(/[^a-zA-Z0-9]/g, '_') : 'Plan'}-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
}
