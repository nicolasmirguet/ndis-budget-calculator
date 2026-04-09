import { FREQ } from '../data/supports';

// ─── Date helpers ───────────────────────────────────────────────────
export function calcDays(s, e) {
  if (!s || !e) return 0;
  return Math.max(0, Math.round((new Date(e) - new Date(s)) / 864e5));
}

export function remainingDays(s, e) {
  if (!s || !e) return 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const start = new Date(s) > now ? new Date(s) : now;
  return Math.max(0, Math.round((new Date(e) - start) / 864e5));
}

export function d2w(d) { return d / 7; }
export function d2fn(d) { return d / 14; }
export function d2mo(d) { return d / 30.44; }

export function fmtDate(d) {
  return d ? new Date(d).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "";
}

// ─── Formatting ─────────────────────────────────────────────────────
export const f$ = v => `$${v.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const fH = v => {
  if (!v || !isFinite(v) || v <= 0) return "–";
  const h = Math.floor(v), m = Math.round((v - h) * 60);
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : m > 0 ? `${m}m` : "0h";
};

// ─── Allocation helpers ─────────────────────────────────────────────
export const newAlloc = () => ({ mode: "budget", budget: 0, hours: 0, freq: "week", travelMins: 0, reportHrs: 0, returnTravel: false });

export function cappedTravel(rawMins, mmmCap) {
  return Math.min(rawMins || 0, mmmCap);
}

export function lockedCost(item, region, a, days, mmmCap, returnTravel) {
  const rate = item[region];
  const tr = item.travel50 ? rate * 0.5 : rate;
  const trvl = cappedTravel(a.travelMins, mmmCap);
  const travelLegs = returnTravel ? 2 : 1;
  const freq = FREQ.find(f => f.key === (a.freq || "week"));
  const periods = freq.periods(days);
  const visitTotal = (a.hours || 0) * rate + (trvl / 60) * tr * travelLegs;
  return { total: visitTotal * periods + (a.reportHrs || 0) * rate, periods, rate, tr };
}

export function cardSummary(item, region, a, days, effBudget, roundHrs, mmmCap) {
  const rate = item[region];
  const tr = item.travel50 ? rate * 0.5 : rate;
  const isHours = a.mode === "hours";
  const freq = FREQ.find(f => f.key === (a.freq || "week"));
  const periods = freq.periods(days);
  const trvl = cappedTravel(a.travelMins, mmmCap);
  const travelLegs = a.returnTravel ? 2 : 1;
  const reportHrs = a.reportHrs || 0;
  const reportCost = reportHrs * rate;
  const costPer1hrVisit = rate + (trvl / 60) * tr * travelLegs;

  let ftfHours, budget;
  if (isHours) {
    ftfHours = (a.hours || 0) * periods;
    budget = lockedCost(item, region, a, days, mmmCap, a.returnTravel).total;
  } else {
    budget = effBudget;
    // Travel is per visit (once per period), not per hour — match hours mode logic
    const travelPerVisit = (trvl / 60) * tr * travelLegs;
    const totalTravelCost = travelPerVisit * periods;
    const availableForFtf = Math.max(0, budget - reportCost - totalTravelCost);
    ftfHours = rate > 0 ? availableForFtf / rate : 0;
  }

  let roundedFtf = ftfHours, savings = 0;
  if (roundHrs && ftfHours > 0) {
    roundedFtf = Math.floor(ftfHours);
    savings = (ftfHours - roundedFtf) * rate;
  }

  const wkH = days > 0 && roundedFtf > 0 ? roundedFtf / d2w(days) : 0;
  const fnH = days > 0 && roundedFtf > 0 ? roundedFtf / d2fn(days) : 0;
  const moH = days > 0 && roundedFtf > 0 ? roundedFtf / d2mo(days) : 0;

  return {
    ftfHours, roundedFtf, reportHrs, totalHrs: roundedFtf + reportHrs,
    budget, roundedBudget: budget - savings, savings,
    wkH, fnH, moH, rate, tr, travelMins: trvl,
    costPer1hrVisit, reportCost, isHours, freq, periods
  };
}
