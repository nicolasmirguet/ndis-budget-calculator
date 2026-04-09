// ─── 2025-26 NDIS Price Limits ─────────────────────────────────────────
export const SUPPORTS = {
  core: {
    label: "Core Supports", color: "#2563eb",
    groups: {
      daily_standard: { label: "Daily Living – Standard", items: [
        { id: "sc_wd", name: "Self-Care – Weekday Day", national: 70.23, remote: 98.32, veryRemote: 105.35, unit: "hr", travel50: false, hasReports: false },
        { id: "sc_we", name: "Self-Care – Weekday Eve", national: 77.38, remote: 108.33, veryRemote: 116.07, unit: "hr", travel50: false, hasReports: false },
        { id: "sc_wn", name: "Self-Care – Weekday Night", national: 78.81, remote: 110.33, veryRemote: 118.22, unit: "hr", travel50: false, hasReports: false },
        { id: "sc_sat", name: "Self-Care – Saturday", national: 98.83, remote: 138.36, veryRemote: 148.25, unit: "hr", travel50: false, hasReports: false },
        { id: "sc_sun", name: "Self-Care – Sunday", national: 127.43, remote: 178.40, veryRemote: 191.15, unit: "hr", travel50: false, hasReports: false },
        { id: "sc_ph", name: "Self-Care – Public Holiday", national: 156.03, remote: 218.44, veryRemote: 234.05, unit: "hr", travel50: false, hasReports: false },
      ]},
      daily_hi: { label: "Daily Living – High Intensity", items: [
        { id: "hi_wd", name: "High Intensity – Weekday Day", national: 75.98, remote: 106.37, veryRemote: 113.97, unit: "hr", travel50: false, hasReports: false },
        { id: "hi_we", name: "High Intensity – Weekday Eve", national: 83.72, remote: 117.21, veryRemote: 125.58, unit: "hr", travel50: false, hasReports: false },
        { id: "hi_sat", name: "High Intensity – Saturday", national: 106.93, remote: 149.70, veryRemote: 160.40, unit: "hr", travel50: false, hasReports: false },
        { id: "hi_sun", name: "High Intensity – Sunday", national: 137.87, remote: 193.02, veryRemote: 206.81, unit: "hr", travel50: false, hasReports: false },
        { id: "hi_ph", name: "High Intensity – Public Holiday", national: 168.81, remote: 236.33, veryRemote: 253.22, unit: "hr", travel50: false, hasReports: false },
      ]},
      household: { label: "Household & Other", items: [
        { id: "domestic", name: "Personal Domestic Activities", national: 59.06, remote: 82.68, veryRemote: 88.59, unit: "hr", travel50: false, hasReports: false },
        { id: "yard", name: "House or Yard Maintenance", national: 56.98, remote: 79.77, veryRemote: 85.47, unit: "hr", travel50: false, hasReports: false },
        { id: "cleaning", name: "House Cleaning", national: 58.03, remote: 81.24, veryRemote: 87.05, unit: "hr", travel50: false, hasReports: false },
        { id: "sleepover", name: "Night-Time Sleepover", national: 297.60, remote: 416.64, veryRemote: 446.40, unit: "ea", travel50: false, hasReports: false },
      ]},
      community: { label: "Community Participation", items: [
        { id: "com_wd", name: "Community Access – Weekday Day", national: 70.23, remote: 98.32, veryRemote: 105.35, unit: "hr", travel50: false, hasReports: false },
        { id: "com_we", name: "Community Access – Weekday Eve", national: 77.38, remote: 108.33, veryRemote: 116.07, unit: "hr", travel50: false, hasReports: false },
        { id: "com_sat", name: "Community Access – Saturday", national: 98.83, remote: 138.36, veryRemote: 148.25, unit: "hr", travel50: false, hasReports: false },
        { id: "com_sun", name: "Community Access – Sunday", national: 127.43, remote: 178.40, veryRemote: 191.15, unit: "hr", travel50: false, hasReports: false },
        { id: "grp_wd", name: "Group Activities – Weekday Day", national: 70.23, remote: 98.32, veryRemote: 105.35, unit: "hr", travel50: false, hasReports: false },
      ]},
      icbs: { label: "Intensive & Complex Behaviour", items: [
        { id: "icbs_wd", name: "ICBS – Weekday Day", national: 75.98, remote: 106.37, veryRemote: 113.97, unit: "hr", travel50: false, hasReports: false },
        { id: "icbs_we", name: "ICBS – Weekday Eve", national: 83.72, remote: 117.21, veryRemote: 125.58, unit: "hr", travel50: false, hasReports: false },
        { id: "icbs_sat", name: "ICBS – Saturday", national: 106.93, remote: 149.70, veryRemote: 160.40, unit: "hr", travel50: false, hasReports: false },
        { id: "icbs_sun", name: "ICBS – Sunday", national: 137.87, remote: 193.02, veryRemote: 206.81, unit: "hr", travel50: false, hasReports: false },
      ]},
    }
  },
  cb: {
    label: "Capacity Building", color: "#059669",
    groups: {
      therapy: { label: "Therapy & Allied Health", items: [
        { id: "ot", name: "Occupational Therapist", national: 193.99, remote: 271.59, veryRemote: 290.99, unit: "hr", travel50: true, hasReports: true },
        { id: "physio", name: "Physiotherapist", national: 183.99, remote: 257.59, veryRemote: 275.99, unit: "hr", travel50: true, hasReports: true },
        { id: "speech", name: "Speech Pathologist", national: 193.99, remote: 271.59, veryRemote: 290.99, unit: "hr", travel50: true, hasReports: true },
        { id: "psych", name: "Psychologist", national: 232.99, remote: 326.19, veryRemote: 349.49, unit: "hr", travel50: true, hasReports: true },
        { id: "counsellor", name: "Counsellor", national: 156.16, remote: 218.62, veryRemote: 234.24, unit: "hr", travel50: true, hasReports: true },
        { id: "dietitian", name: "Dietitian", national: 188.99, remote: 264.59, veryRemote: 283.49, unit: "hr", travel50: true, hasReports: true },
        { id: "podiatrist", name: "Podiatrist", national: 188.99, remote: 264.59, veryRemote: 283.49, unit: "hr", travel50: true, hasReports: true },
        { id: "ep", name: "Exercise Physiologist", national: 166.99, remote: 233.79, veryRemote: 250.49, unit: "hr", travel50: true, hasReports: true },
        { id: "sw", name: "Social Worker", national: 193.99, remote: 271.59, veryRemote: 290.99, unit: "hr", travel50: true, hasReports: true },
        { id: "art_th", name: "Art Therapist", national: 156.16, remote: 218.62, veryRemote: 234.24, unit: "hr", travel50: true, hasReports: true },
        { id: "music_th", name: "Music Therapist", national: 156.16, remote: 218.62, veryRemote: 234.24, unit: "hr", travel50: true, hasReports: true },
        { id: "other_pro", name: "Other Professional", national: 193.99, remote: 271.59, veryRemote: 290.99, unit: "hr", travel50: true, hasReports: true },
        { id: "ta1", name: "Therapy Assistant – Level 1", national: 56.16, remote: 78.62, veryRemote: 84.24, unit: "hr", travel50: true, hasReports: false },
        { id: "ta2", name: "Therapy Assistant – Level 2", national: 86.79, remote: 121.51, veryRemote: 130.19, unit: "hr", travel50: true, hasReports: false },
        { id: "pt", name: "Personal Trainer", national: 67.00, remote: 93.80, veryRemote: 100.50, unit: "hr", travel50: false, hasReports: false },
      ]},
      behaviour: { label: "Behaviour Support", items: [
        { id: "bsp", name: "Specialist Behavioural Intervention", national: 232.99, remote: 326.19, veryRemote: 349.49, unit: "hr", travel50: true, hasReports: true },
        { id: "bsp_plan", name: "Behaviour Plan incl. Training", national: 193.99, remote: 271.59, veryRemote: 290.99, unit: "hr", travel50: true, hasReports: true },
        { id: "social_sk", name: "Individual Social Skills Dev", national: 80.06, remote: 112.08, veryRemote: 120.09, unit: "hr", travel50: false, hasReports: false },
      ]},
      sc: { label: "Support Coordination", items: [
        { id: "sc1", name: "Level 1: Support Connection", national: 80.06, remote: 112.08, veryRemote: 120.09, unit: "hr", travel50: false, hasReports: false },
        { id: "sc2", name: "Level 2: Coordination of Supports", national: 100.14, remote: 140.19, veryRemote: 150.21, unit: "hr", travel50: false, hasReports: true },
        { id: "sc3", name: "Level 3: Specialist Support Coord", national: 190.54, remote: 266.75, veryRemote: 285.80, unit: "hr", travel50: true, hasReports: true },
        { id: "prc", name: "Psychosocial Recovery Coach", national: 105.43, remote: 147.60, veryRemote: 158.15, unit: "hr", travel50: false, hasReports: true },
      ]},
      nursing: { label: "Nursing", items: [
        { id: "en_wd", name: "Enrolled Nurse – Weekday", national: 99.88, remote: 139.83, veryRemote: 149.82, unit: "hr", travel50: false, hasReports: false },
        { id: "rn_wd", name: "Registered Nurse – Weekday", national: 123.65, remote: 173.11, veryRemote: 185.48, unit: "hr", travel50: false, hasReports: true },
        { id: "np_wd", name: "Nurse Practitioner – Weekday", national: 176.85, remote: 247.59, veryRemote: 265.28, unit: "hr", travel50: false, hasReports: true },
      ]},
      other_cb: { label: "Other Capacity Building", items: [
        { id: "plan_mgmt", name: "Plan Management – Monthly", national: 104.45, remote: 104.45, veryRemote: 104.45, unit: "mo", travel50: false, hasReports: false },
        { id: "employ", name: "Employment Assistance", national: 80.06, remote: 112.08, veryRemote: 120.09, unit: "hr", travel50: false, hasReports: true },
        { id: "skill", name: "Skill Development & Training", national: 70.23, remote: 98.32, veryRemote: 105.35, unit: "hr", travel50: false, hasReports: false },
        { id: "carer_tr", name: "Training for Carers/Parents", national: 80.06, remote: 112.08, veryRemote: 120.09, unit: "hr", travel50: false, hasReports: false },
      ]},
    }
  }
};

// Lookup maps
export const ALL = {};
export const ITEM_CAT = {};
Object.entries(SUPPORTS).forEach(([cat, p]) =>
  Object.values(p.groups).forEach(g =>
    g.items.forEach(i => { ALL[i.id] = i; ITEM_CAT[i.id] = cat; })
  )
);

export const REGIONS = { national: "National", remote: "Remote", veryRemote: "Very Remote" };

export const MMM = [
  { key: "mmm1", label: "Major City (MMM1)", cap: 30, group: "MMM1–3" },
  { key: "mmm2", label: "Regional Centre (MMM2)", cap: 30, group: "MMM1–3" },
  { key: "mmm3", label: "Large Rural Town (MMM3)", cap: 30, group: "MMM1–3" },
  { key: "mmm4", label: "Medium Rural Town (MMM4)", cap: 60, group: "MMM4–5" },
  { key: "mmm5", label: "Small Rural / Remote (MMM5)", cap: 60, group: "MMM4–5" },
];

export const FREQ = [
  { key: "week", label: "/week", periods: d => d / 7 },
  { key: "fortnight", label: "/fortnight", periods: d => d / 14 },
  { key: "month", label: "/month", periods: d => d / 30.44 },
  { key: "total", label: "total", periods: () => 1 },
];
