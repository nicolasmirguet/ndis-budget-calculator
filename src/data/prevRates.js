// ─── 2024-25 NDIS Price Limits (previous year) ─────────────────────
// Used for rate change comparison. National rates only for delta display.
// Where 2025-26 = same, prev is identical. Key changes:
//   - Support worker rates increased ~3.9%
//   - Physio decreased $193.99 → $183.99
//   - Dietetics/Podiatry decreased $193.99 → $188.99
//   - Psych increased $214.41 → $232.99

export const PREV_RATES = {
  // Core — Daily Living Standard
  sc_wd:   { national: 67.56, remote: 94.58, veryRemote: 101.34 },
  sc_we:   { national: 74.44, remote: 104.22, veryRemote: 111.66 },
  sc_wn:   { national: 75.82, remote: 106.15, veryRemote: 113.73 },
  sc_sat:  { national: 95.10, remote: 133.14, veryRemote: 142.65 },
  sc_sun:  { national: 122.62, remote: 171.67, veryRemote: 183.93 },
  sc_ph:   { national: 150.15, remote: 210.21, veryRemote: 225.23 },
  // Core — High Intensity
  hi_wd:   { national: 73.11, remote: 102.35, veryRemote: 109.67 },
  hi_we:   { national: 80.56, remote: 112.78, veryRemote: 120.84 },
  hi_sat:  { national: 102.89, remote: 144.05, veryRemote: 154.34 },
  hi_sun:  { national: 132.65, remote: 185.71, veryRemote: 198.98 },
  hi_ph:   { national: 162.42, remote: 227.39, veryRemote: 243.63 },
  // Core — Household
  domestic:  { national: 56.83, remote: 79.56, veryRemote: 85.25 },
  yard:      { national: 54.83, remote: 76.76, veryRemote: 82.25 },
  cleaning:  { national: 55.84, remote: 78.18, veryRemote: 83.76 },
  sleepover: { national: 286.43, remote: 401.00, veryRemote: 429.65 },
  // Core — Community
  com_wd:  { national: 67.56, remote: 94.58, veryRemote: 101.34 },
  com_we:  { national: 74.44, remote: 104.22, veryRemote: 111.66 },
  com_sat: { national: 95.10, remote: 133.14, veryRemote: 142.65 },
  com_sun: { national: 122.62, remote: 171.67, veryRemote: 183.93 },
  grp_wd:  { national: 67.56, remote: 94.58, veryRemote: 101.34 },
  // Core — ICBS
  icbs_wd:  { national: 73.11, remote: 102.35, veryRemote: 109.67 },
  icbs_we:  { national: 80.56, remote: 112.78, veryRemote: 120.84 },
  icbs_sat: { national: 102.89, remote: 144.05, veryRemote: 154.34 },
  icbs_sun: { national: 132.65, remote: 185.71, veryRemote: 198.98 },
  // CB — Therapy
  ot:        { national: 193.99, remote: 271.59, veryRemote: 290.99 },
  physio:    { national: 193.99, remote: 271.59, veryRemote: 290.99 },   // decreased TO 183.99
  speech:    { national: 193.99, remote: 271.59, veryRemote: 290.99 },
  psych:     { national: 214.41, remote: 300.17, veryRemote: 321.62 },   // increased TO 232.99
  counsellor:{ national: 153.80, remote: 215.32, veryRemote: 230.70 },
  dietitian: { national: 193.99, remote: 271.59, veryRemote: 290.99 },   // decreased TO 188.99
  podiatrist:{ national: 193.99, remote: 271.59, veryRemote: 290.99 },   // decreased TO 188.99
  ep:        { national: 166.99, remote: 233.79, veryRemote: 250.49 },
  sw:        { national: 193.99, remote: 271.59, veryRemote: 290.99 },
  art_th:    { national: 153.80, remote: 215.32, veryRemote: 230.70 },
  music_th:  { national: 153.80, remote: 215.32, veryRemote: 230.70 },
  other_pro: { national: 193.99, remote: 271.59, veryRemote: 290.99 },
  ta1:       { national: 54.00, remote: 75.60, veryRemote: 81.00 },
  ta2:       { national: 83.50, remote: 116.90, veryRemote: 125.25 },
  pt:        { national: 64.48, remote: 90.27, veryRemote: 96.72 },
  // CB — Behaviour
  bsp:       { national: 214.41, remote: 300.17, veryRemote: 321.62 },
  bsp_plan:  { national: 193.99, remote: 271.59, veryRemote: 290.99 },
  social_sk: { national: 77.04, remote: 107.86, veryRemote: 115.56 },
  // CB — Support Coordination
  sc1:       { national: 65.47, remote: 91.66, veryRemote: 98.21 },
  sc2:       { national: 100.14, remote: 140.19, veryRemote: 150.21 },
  sc3:       { national: 190.54, remote: 266.75, veryRemote: 285.80 },
  prc:       { national: 101.47, remote: 142.06, veryRemote: 152.21 },
  // CB — Nursing
  en_wd:     { national: 96.11, remote: 134.55, veryRemote: 144.17 },
  rn_wd:     { national: 118.98, remote: 166.57, veryRemote: 178.47 },
  np_wd:     { national: 170.18, remote: 238.25, veryRemote: 255.27 },
  // CB — Other
  plan_mgmt: { national: 104.45, remote: 104.45, veryRemote: 104.45 },
  employ:    { national: 77.04, remote: 107.86, veryRemote: 115.56 },
  skill:     { national: 67.56, remote: 94.58, veryRemote: 101.34 },
  carer_tr:  { national: 77.04, remote: 107.86, veryRemote: 115.56 },
};

export const PREV_YEAR_LABEL = "2024–25";
export const CURR_YEAR_LABEL = "2025–26";
