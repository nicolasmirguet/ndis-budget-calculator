import React, { useState, useMemo } from 'react';
import { f$ } from '../utils/calculations';

// ─── SIL Rate Data (2025-26 national) ───────────────────────────────
// SIL uses standard support worker rates divided by roster ratio
const SIL_BASE_RATES = {
  weekday_day:    70.23,
  weekday_eve:    77.38,
  weekday_night:  78.81,
  saturday:       98.83,
  sunday:         127.43,
  public_holiday: 156.03,
  active_night:   78.81,
  sleepover:      297.60, // per night flat
};

const SIL_HI_RATES = {
  weekday_day:    75.98,
  weekday_eve:    83.72,
  weekday_night:  85.20,
  saturday:       106.93,
  sunday:         137.87,
  public_holiday: 168.81,
  active_night:   85.20,
  sleepover:      297.60,
};

const ROSTER_RATIOS = [
  { key: '1:1', label: '1:1 (sole participant)', divisor: 1 },
  { key: '1:2', label: '1:2 (2 participants)', divisor: 2 },
  { key: '1:3', label: '1:3 (3 participants)', divisor: 3 },
  { key: '1:4', label: '1:4 (4 participants)', divisor: 4 },
  { key: '1:5', label: '1:5 (5 participants)', divisor: 5 },
];

// ─── SDA Rate Data (2025-26 annual) ─────────────────────────────────
const SDA_CATEGORIES = [
  {
    type: 'Improved Liveability',
    desc: 'Enhanced physical access, improved lighting, communication technology',
    rates: { single: 16427, shared2: 12094, shared3: 10748 },
  },
  {
    type: 'Fully Accessible',
    desc: 'Wheelchair accessible, wider doorways, accessible bathroom/kitchen',
    rates: { single: 28563, shared2: 20856, shared3: 17905 },
  },
  {
    type: 'Robust',
    desc: 'Resilient fittings and fixtures, designed to withstand damage',
    rates: { single: 23191, shared2: 17186, shared3: 14891 },
  },
  {
    type: 'High Physical Support',
    desc: 'Highest physical access, ceiling hoists, assistive technology, emergency power',
    rates: { single: 46209, shared2: 33476, shared3: 27977 },
  },
  {
    type: 'High Physical Support + Robust',
    desc: 'Combined high access with resilient construction',
    rates: { single: 56672, shared2: 41118, shared3: 34426 },
  },
];

const SDA_LOCATIONS = [
  { key: 'metro', label: 'Metropolitan', multiplier: 1.0 },
  { key: 'regional', label: 'Regional/Rural', multiplier: 1.15 },
  { key: 'remote', label: 'Remote', multiplier: 1.3 },
];


// ═══════════════════════════════════════════════════════════════════
export default function SilSdaCalculator({ t, effDays }) {
  const [tab, setTab] = useState('sil');

  // SIL state
  const [rosterRatio, setRosterRatio] = useState('1:1');
  const [highIntensity, setHighIntensity] = useState(false);
  const [weekdayDayHrs, setWeekdayDayHrs] = useState(0);
  const [weekdayEveHrs, setWeekdayEveHrs] = useState(0);
  const [saturdayHrs, setSaturdayHrs] = useState(0);
  const [sundayHrs, setSundayHrs] = useState(0);
  const [phHrs, setPhHrs] = useState(0);
  const [nightType, setNightType] = useState('none'); // none, sleepover, active
  const [activeNightHrs, setActiveNightHrs] = useState(0);
  const [sleepoverNights, setSleepoverNights] = useState(0);

  // SDA state
  const [sdaCategory, setSdaCategory] = useState(0);
  const [sdaOccupancy, setSdaOccupancy] = useState('single');
  const [sdaLocation, setSdaLocation] = useState('metro');

  const weeks = effDays ? effDays / 7 : 52;
  const roster = ROSTER_RATIOS.find(r => r.key === rosterRatio) || ROSTER_RATIOS[0];
  const rates = highIntensity ? SIL_HI_RATES : SIL_BASE_RATES;

  // ── SIL calculations ──
  const silCalc = useMemo(() => {
    const d = roster.divisor;
    const lines = [];

    if (weekdayDayHrs > 0) lines.push({ label: 'Weekday Day', hrs: weekdayDayHrs, rate: rates.weekday_day, perParticipant: rates.weekday_day / d, weeksMultiplier: 5 });
    if (weekdayEveHrs > 0) lines.push({ label: 'Weekday Evening', hrs: weekdayEveHrs, rate: rates.weekday_eve, perParticipant: rates.weekday_eve / d, weeksMultiplier: 5 });
    if (saturdayHrs > 0) lines.push({ label: 'Saturday', hrs: saturdayHrs, rate: rates.saturday, perParticipant: rates.saturday / d, weeksMultiplier: 1 });
    if (sundayHrs > 0) lines.push({ label: 'Sunday', hrs: sundayHrs, rate: rates.sunday, perParticipant: rates.sunday / d, weeksMultiplier: 1 });
    if (phHrs > 0) lines.push({ label: 'Public Holiday', hrs: phHrs, rate: rates.public_holiday, perParticipant: rates.public_holiday / d, weeksMultiplier: 0.154 }); // ~8 PH per year / 52 weeks
    if (nightType === 'active' && activeNightHrs > 0) lines.push({ label: 'Active Night', hrs: activeNightHrs, rate: rates.active_night, perParticipant: rates.active_night / d, weeksMultiplier: 7 });
    if (nightType === 'sleepover' && sleepoverNights > 0) lines.push({ label: 'Sleepover', hrs: sleepoverNights, rate: rates.sleepover, perParticipant: rates.sleepover / d, weeksMultiplier: 1, isFlat: true });

    let weeklyTotal = 0;
    lines.forEach(l => {
      if (l.isFlat) {
        l.weeklyCost = l.hrs * l.perParticipant * l.weeksMultiplier;
      } else {
        l.weeklyCost = l.hrs * l.perParticipant * l.weeksMultiplier;
      }
      weeklyTotal += l.weeklyCost;
    });

    const annualTotal = weeklyTotal * weeks;
    const dailyAvg = weeklyTotal / 7;

    return { lines, weeklyTotal, annualTotal, dailyAvg };
  }, [weekdayDayHrs, weekdayEveHrs, saturdayHrs, sundayHrs, phHrs, nightType, activeNightHrs, sleepoverNights, roster, rates, weeks]);

  // ── SDA calculations ──
  const sdaCalc = useMemo(() => {
    const cat = SDA_CATEGORIES[sdaCategory];
    const loc = SDA_LOCATIONS.find(l => l.key === sdaLocation);
    const baseRate = cat.rates[sdaOccupancy] || cat.rates.single;
    const annual = baseRate * loc.multiplier;
    const weekly = annual / 52;
    const daily = annual / 365;
    return { cat, annual, weekly, daily, locationMultiplier: loc.multiplier };
  }, [sdaCategory, sdaOccupancy, sdaLocation]);

  // Combined
  const combinedWeekly = silCalc.weeklyTotal + sdaCalc.weekly;
  const combinedAnnual = silCalc.annualTotal + sdaCalc.annual;

  // ── Styles ──
  const card = { background: t.cardBg, border: `1px solid ${t.cardBorder}`, borderRadius: '14px', padding: '16px 18px', marginBottom: '14px' };
  const statBox = { background: t.subtleSurface3, borderRadius: '10px', padding: '10px 14px', textAlign: 'center', flex: '1 1 120px' };
  const statVal = { fontSize: '20px', fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" };
  const statLabel = { fontSize: '9.5px', color: t.subtleColor, textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '2px' };
  const inp = { width: '70px', padding: '6px 8px', background: t.inputBg, border: `1px solid ${t.inputBorder}`, borderRadius: '7px', color: t.inputColor, fontSize: '14px', fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", textAlign: 'center', outline: 'none' };

  return (
    <div>
      {/* Sub-tabs */}
      <div style={{ display: 'flex', gap: '3px', marginBottom: '16px', background: t.subtleSurface, borderRadius: '10px', padding: '3px' }}>
        {[{ key: 'sil', label: '🏠 SIL Calculator' }, { key: 'sda', label: '🏗 SDA Calculator' }, { key: 'combined', label: '📊 Combined View' }].map(s => (
          <button key={s.key} onClick={() => setTab(s.key)} style={{
            flex: 1, padding: '8px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '12px',
            fontWeight: tab === s.key ? 700 : 400,
            background: tab === s.key ? 'rgba(139,92,246,0.2)' : 'transparent',
            color: tab === s.key ? '#c4b5fd' : t.mutedColor,
          }}>{s.label}</button>
        ))}
      </div>

      {/* ═══ SIL TAB ═══ */}
      {(tab === 'sil' || tab === 'combined') && (
        <>
          <div style={card}>
            <div style={{ fontSize: '14px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>🏠 Supported Independent Living (SIL)</div>

            {/* Roster & intensity */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div>
                <div style={{ fontSize: '10px', color: t.labelColor, fontWeight: 600, marginBottom: '4px', textTransform: 'uppercase' }}>Roster Ratio</div>
                <div style={{ display: 'flex', gap: '3px', background: t.subtleSurface2, borderRadius: '8px', padding: '2px' }}>
                  {ROSTER_RATIOS.map(r => (
                    <button key={r.key} onClick={() => setRosterRatio(r.key)} style={{
                      padding: '5px 10px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '11px',
                      fontWeight: rosterRatio === r.key ? 700 : 400,
                      background: rosterRatio === r.key ? 'rgba(139,92,246,0.25)' : 'transparent',
                      color: rosterRatio === r.key ? '#c4b5fd' : t.mutedColor,
                    }}>{r.key}</button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', color: t.labelColor, fontWeight: 600, marginBottom: '4px', textTransform: 'uppercase' }}>Complexity</div>
                <button onClick={() => setHighIntensity(!highIntensity)} style={{
                  padding: '5px 14px', borderRadius: '6px', border: `1px solid ${highIntensity ? 'rgba(239,68,68,0.3)' : t.cardBorder}`,
                  background: highIntensity ? 'rgba(239,68,68,0.1)' : t.subtleSurface2,
                  color: highIntensity ? '#f87171' : t.mutedColor, cursor: 'pointer', fontSize: '11px', fontWeight: highIntensity ? 700 : 400,
                }}>{highIntensity ? '✓ High Intensity' : 'Standard'}</button>
              </div>
            </div>

            {/* Hours inputs */}
            <div style={{ fontSize: '11px', fontWeight: 700, color: t.labelColor, marginBottom: '8px', textTransform: 'uppercase' }}>Weekly Support Hours</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px', marginBottom: '14px' }}>
              {[
                { label: 'Weekday Day', val: weekdayDayHrs, set: setWeekdayDayHrs, hint: 'hrs/day × 5' },
                { label: 'Weekday Evening', val: weekdayEveHrs, set: setWeekdayEveHrs, hint: 'hrs/day × 5' },
                { label: 'Saturday', val: saturdayHrs, set: setSaturdayHrs, hint: 'total Sat hrs' },
                { label: 'Sunday', val: sundayHrs, set: setSundayHrs, hint: 'total Sun hrs' },
                { label: 'Public Holiday', val: phHrs, set: setPhHrs, hint: 'avg hrs/PH' },
              ].map(({ label, val, set, hint }) => (
                <div key={label} style={{ background: t.subtleSurface3, borderRadius: '8px', padding: '8px 10px' }}>
                  <div style={{ fontSize: '11px', color: t.labelColor, fontWeight: 500, marginBottom: '4px' }}>{label}</div>
                  <input type="number" min="0" step="0.5" value={val || ''} onChange={e => set(parseFloat(e.target.value) || 0)} placeholder="0" style={inp} />
                  <div style={{ fontSize: '9px', color: t.subtleColor, marginTop: '2px' }}>{hint}</div>
                </div>
              ))}
            </div>

            {/* Night support */}
            <div style={{ fontSize: '11px', fontWeight: 700, color: t.labelColor, marginBottom: '8px', textTransform: 'uppercase' }}>Night Support</div>
            <div style={{ display: 'flex', gap: '3px', marginBottom: '10px', background: t.subtleSurface2, borderRadius: '8px', padding: '2px' }}>
              {[{ key: 'none', label: 'None' }, { key: 'sleepover', label: 'Sleepover' }, { key: 'active', label: 'Active Night' }].map(n => (
                <button key={n.key} onClick={() => setNightType(n.key)} style={{
                  flex: 1, padding: '6px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '11px',
                  fontWeight: nightType === n.key ? 700 : 400,
                  background: nightType === n.key ? 'rgba(139,92,246,0.2)' : 'transparent',
                  color: nightType === n.key ? '#c4b5fd' : t.mutedColor,
                }}>{n.label}</button>
              ))}
            </div>
            {nightType === 'sleepover' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <input type="number" min="0" max="7" step="1" value={sleepoverNights || ''} onChange={e => setSleepoverNights(parseInt(e.target.value) || 0)} style={inp} />
                <span style={{ fontSize: '11px', color: t.labelColor }}>nights per week @ {f$(rates.sleepover / roster.divisor)}/night</span>
              </div>
            )}
            {nightType === 'active' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <input type="number" min="0" step="0.5" value={activeNightHrs || ''} onChange={e => setActiveNightHrs(parseFloat(e.target.value) || 0)} style={inp} />
                <span style={{ fontSize: '11px', color: t.labelColor }}>active hours/night × 7 nights @ {f$(rates.active_night / roster.divisor)}/hr</span>
              </div>
            )}
          </div>

          {/* SIL Results */}
          {silCalc.weeklyTotal > 0 && (
            <div style={card}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>SIL Cost Summary ({roster.label})</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                <div style={statBox}>
                  <div style={{ ...statVal, color: '#fbbf24' }}>{f$(silCalc.weeklyTotal)}</div>
                  <div style={statLabel}>Per Week</div>
                </div>
                <div style={statBox}>
                  <div style={{ ...statVal, color: '#a78bfa' }}>{f$(silCalc.annualTotal)}</div>
                  <div style={statLabel}>Annual ({Math.round(weeks)} wks)</div>
                </div>
                <div style={statBox}>
                  <div style={{ ...statVal, fontSize: '16px', color: '#34d399' }}>{f$(silCalc.dailyAvg)}</div>
                  <div style={statLabel}>Daily Average</div>
                </div>
              </div>

              {/* Line-by-line */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${t.cardBorder}` }}>
                    <th style={{ textAlign: 'left', padding: '6px 8px', color: t.labelColor }}>Time Period</th>
                    <th style={{ textAlign: 'right', padding: '6px 8px', color: t.labelColor }}>Rate/hr</th>
                    <th style={{ textAlign: 'right', padding: '6px 8px', color: t.labelColor }}>Your Share</th>
                    <th style={{ textAlign: 'right', padding: '6px 8px', color: t.labelColor }}>Hrs</th>
                    <th style={{ textAlign: 'right', padding: '6px 8px', color: '#fbbf24' }}>Weekly $</th>
                  </tr>
                </thead>
                <tbody>
                  {silCalc.lines.map(l => (
                    <tr key={l.label} style={{ borderBottom: `1px solid ${t.cardBorder}30` }}>
                      <td style={{ padding: '5px 8px', color: t.pageColor }}>{l.label}</td>
                      <td style={{ textAlign: 'right', padding: '5px 8px', color: t.mutedColor, fontFamily: "'JetBrains Mono', monospace" }}>{f$(l.rate)}</td>
                      <td style={{ textAlign: 'right', padding: '5px 8px', color: '#c4b5fd', fontFamily: "'JetBrains Mono', monospace" }}>{f$(l.perParticipant)}</td>
                      <td style={{ textAlign: 'right', padding: '5px 8px', color: t.labelColor }}>{l.hrs}{l.isFlat ? ' nights' : 'h'}</td>
                      <td style={{ textAlign: 'right', padding: '5px 8px', color: '#fbbf24', fontWeight: 600, fontFamily: "'JetBrains Mono', monospace" }}>{f$(l.weeklyCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ═══ SDA TAB ═══ */}
      {(tab === 'sda' || tab === 'combined') && (
        <>
          <div style={card}>
            <div style={{ fontSize: '14px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>🏗 Specialist Disability Accommodation (SDA)</div>

            {/* Category cards */}
            <div style={{ fontSize: '10px', color: t.labelColor, fontWeight: 600, marginBottom: '6px', textTransform: 'uppercase' }}>Design Category</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
              {SDA_CATEGORIES.map((cat, i) => (
                <button key={cat.type} onClick={() => setSdaCategory(i)} style={{
                  textAlign: 'left', padding: '10px 14px', borderRadius: '10px', cursor: 'pointer',
                  border: sdaCategory === i ? '1.5px solid rgba(139,92,246,0.4)' : `1px solid ${t.cardBorder}`,
                  background: sdaCategory === i ? 'rgba(139,92,246,0.08)' : t.subtleSurface2,
                  transition: 'all 0.15s',
                }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: sdaCategory === i ? '#c4b5fd' : t.pageColor }}>{cat.type}</div>
                  <div style={{ fontSize: '10px', color: t.mutedColor, marginTop: '2px' }}>{cat.desc}</div>
                </button>
              ))}
            </div>

            {/* Occupancy */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '10px', color: t.labelColor, fontWeight: 600, marginBottom: '4px', textTransform: 'uppercase' }}>Occupancy</div>
                <div style={{ display: 'flex', gap: '3px', background: t.subtleSurface2, borderRadius: '8px', padding: '2px' }}>
                  {[{ key: 'single', label: 'Single' }, { key: 'shared2', label: '2 Residents' }, { key: 'shared3', label: '3+ Residents' }].map(o => (
                    <button key={o.key} onClick={() => setSdaOccupancy(o.key)} style={{
                      padding: '5px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '11px',
                      fontWeight: sdaOccupancy === o.key ? 700 : 400,
                      background: sdaOccupancy === o.key ? 'rgba(139,92,246,0.25)' : 'transparent',
                      color: sdaOccupancy === o.key ? '#c4b5fd' : t.mutedColor,
                    }}>{o.label}</button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', color: t.labelColor, fontWeight: 600, marginBottom: '4px', textTransform: 'uppercase' }}>Location</div>
                <div style={{ display: 'flex', gap: '3px', background: t.subtleSurface2, borderRadius: '8px', padding: '2px' }}>
                  {SDA_LOCATIONS.map(loc => (
                    <button key={loc.key} onClick={() => setSdaLocation(loc.key)} style={{
                      padding: '5px 12px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '11px',
                      fontWeight: sdaLocation === loc.key ? 700 : 400,
                      background: sdaLocation === loc.key ? 'rgba(139,92,246,0.25)' : 'transparent',
                      color: sdaLocation === loc.key ? '#c4b5fd' : t.mutedColor,
                    }}>{loc.label}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* SDA Results */}
          <div style={card}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>SDA: {SDA_CATEGORIES[sdaCategory].type}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <div style={statBox}>
                <div style={{ ...statVal, color: '#a78bfa' }}>{f$(sdaCalc.annual)}</div>
                <div style={statLabel}>Annual</div>
              </div>
              <div style={statBox}>
                <div style={{ ...statVal, color: '#fbbf24' }}>{f$(sdaCalc.weekly)}</div>
                <div style={statLabel}>Per Week</div>
              </div>
              <div style={statBox}>
                <div style={{ ...statVal, fontSize: '16px', color: '#34d399' }}>{f$(sdaCalc.daily)}</div>
                <div style={statLabel}>Per Day</div>
              </div>
            </div>
            {sdaCalc.locationMultiplier > 1 && (
              <div style={{ fontSize: '10px', color: t.mutedColor, marginTop: '8px', textAlign: 'center' }}>
                Includes {((sdaCalc.locationMultiplier - 1) * 100).toFixed(0)}% location loading
              </div>
            )}
          </div>
        </>
      )}

      {/* ═══ COMBINED VIEW ═══ */}
      {tab === 'combined' && (silCalc.weeklyTotal > 0 || sdaCalc.weekly > 0) && (
        <div style={{ ...card, background: 'rgba(139,92,246,0.04)', border: '1px solid rgba(139,92,246,0.15)' }}>
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#c4b5fd', marginBottom: '12px' }}>📊 Combined SIL + SDA</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <div style={statBox}>
              <div style={{ ...statVal, color: t.pageColor }}>{f$(combinedWeekly)}</div>
              <div style={statLabel}>Combined Weekly</div>
            </div>
            <div style={statBox}>
              <div style={{ ...statVal, color: t.pageColor }}>{f$(combinedAnnual)}</div>
              <div style={statLabel}>Combined Annual</div>
            </div>
            <div style={statBox}>
              <div style={{ ...statVal, fontSize: '16px', color: '#fbbf24' }}>{f$(silCalc.weeklyTotal)}</div>
              <div style={statLabel}>SIL Weekly</div>
            </div>
            <div style={statBox}>
              <div style={{ ...statVal, fontSize: '16px', color: '#a78bfa' }}>{f$(sdaCalc.weekly)}</div>
              <div style={statLabel}>SDA Weekly</div>
            </div>
          </div>
        </div>
      )}

      <div style={{ fontSize: '10.5px', color: t.subtleColor, padding: '10px 14px', background: t.disclaimerBg, border: `1px solid ${t.disclaimerBorder}`, borderRadius: '10px', marginTop: '14px', lineHeight: 1.6 }}>
        <strong style={{ color: t.mutedColor }}>Note:</strong> SIL pricing based on 2025–26 price limits. Actual SIL quotes are negotiated with providers based on the participant's individual support needs, roster model, and provider costs. SDA rates are maximum annual payments — actual payments depend on the SDA enrolled dwelling and provider agreement.
      </div>
    </div>
  );
}
