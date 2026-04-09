import React from 'react';
import { ALL } from '../data/supports';
import { PREV_RATES, PREV_YEAR_LABEL, CURR_YEAR_LABEL } from '../data/prevRates';
import { f$ } from '../utils/calculations';

export default function RateComparison({ t, region, selectedIds }) {
  const items = Array.from(selectedIds)
    .map(id => {
      const item = ALL[id];
      const prev = PREV_RATES[id];
      if (!item || !prev) return null;
      const currRate = item[region];
      const prevRate = prev[region];
      const delta = currRate - prevRate;
      const pct = prevRate > 0 ? ((delta / prevRate) * 100) : 0;
      return { id, name: item.name, unit: item.unit, prevRate, currRate, delta, pct };
    })
    .filter(Boolean)
    .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));

  if (items.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 20px', color: t.subtleColor }}>
        <div style={{ fontSize: '28px', marginBottom: '8px' }}>📈</div>
        <div style={{ fontSize: '14px', fontWeight: 600, color: t.mutedColor }}>Select supports in the Calculator tab to see rate changes</div>
      </div>
    );
  }

  const increased = items.filter(i => i.delta > 0);
  const decreased = items.filter(i => i.delta < 0);
  const unchanged = items.filter(i => i.delta === 0);

  const card = { background: t.cardBg, border: `1px solid ${t.cardBorder}`, borderRadius: '14px', padding: '16px 18px', marginBottom: '14px' };

  return (
    <div>
      {/* Summary chips */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
        {increased.length > 0 && (
          <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '10px', padding: '10px 16px', flex: '1 1 100px', textAlign: 'center' }}>
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#f87171', fontFamily: "'JetBrains Mono', monospace" }}>{increased.length}</div>
            <div style={{ fontSize: '10px', color: '#f87171', textTransform: 'uppercase' }}>Increased</div>
          </div>
        )}
        {decreased.length > 0 && (
          <div style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.2)', borderRadius: '10px', padding: '10px 16px', flex: '1 1 100px', textAlign: 'center' }}>
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#34d399', fontFamily: "'JetBrains Mono', monospace" }}>{decreased.length}</div>
            <div style={{ fontSize: '10px', color: '#34d399', textTransform: 'uppercase' }}>Decreased</div>
          </div>
        )}
        {unchanged.length > 0 && (
          <div style={{ background: t.subtleSurface3, border: `1px solid ${t.cardBorder}`, borderRadius: '10px', padding: '10px 16px', flex: '1 1 100px', textAlign: 'center' }}>
            <div style={{ fontSize: '20px', fontWeight: 700, color: t.mutedColor, fontFamily: "'JetBrains Mono', monospace" }}>{unchanged.length}</div>
            <div style={{ fontSize: '10px', color: t.subtleColor, textTransform: 'uppercase' }}>Unchanged</div>
          </div>
        )}
      </div>

      {/* Table */}
      <div style={card}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '12px' }}>
          📈 {PREV_YEAR_LABEL} → {CURR_YEAR_LABEL} Rate Changes ({region})
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${t.cardBorder}` }}>
                <th style={{ textAlign: 'left', padding: '8px', color: t.labelColor, fontWeight: 600 }}>Support Item</th>
                <th style={{ textAlign: 'right', padding: '8px', color: t.mutedColor, fontWeight: 600 }}>{PREV_YEAR_LABEL}</th>
                <th style={{ textAlign: 'right', padding: '8px', color: t.pageColor, fontWeight: 600 }}>{CURR_YEAR_LABEL}</th>
                <th style={{ textAlign: 'right', padding: '8px', fontWeight: 600 }}>Change</th>
                <th style={{ textAlign: 'right', padding: '8px', fontWeight: 600 }}>%</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.id} style={{ borderBottom: `1px solid ${t.cardBorder}30` }}>
                  <td style={{ padding: '7px 8px', color: t.pageColor, fontWeight: 500 }}>{item.name}</td>
                  <td style={{ textAlign: 'right', padding: '7px 8px', color: t.mutedColor, fontFamily: "'JetBrains Mono', monospace", textDecoration: item.delta !== 0 ? 'line-through' : 'none', opacity: item.delta !== 0 ? 0.6 : 1 }}>
                    {f$(item.prevRate)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '7px 8px', color: t.pageColor, fontWeight: 600, fontFamily: "'JetBrains Mono', monospace" }}>
                    {f$(item.currRate)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '7px 8px', fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, color: item.delta > 0 ? '#f87171' : item.delta < 0 ? '#34d399' : t.subtleColor }}>
                    {item.delta > 0 ? '+' : ''}{f$(item.delta)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '7px 8px', fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: '12px', color: item.delta > 0 ? '#f87171' : item.delta < 0 ? '#34d399' : t.subtleColor }}>
                    {item.pct > 0 ? '+' : ''}{item.pct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Notable changes */}
      {(decreased.length > 0 || increased.filter(i => Math.abs(i.pct) > 5).length > 0) && (
        <div style={card}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: t.pageColor, marginBottom: '10px' }}>⚡ Notable Changes</div>
          {decreased.map(item => (
            <div key={item.id} style={{ fontSize: '11.5px', color: '#34d399', padding: '4px 0', paddingLeft: '14px', borderLeft: '2px solid rgba(52,211,153,0.3)', marginBottom: '4px', lineHeight: 1.5 }}>
              <strong>{item.name}</strong> decreased by {f$(Math.abs(item.delta))} ({Math.abs(item.pct).toFixed(1)}%) — more hours available for the same budget
            </div>
          ))}
          {increased.filter(i => Math.abs(i.pct) > 5).map(item => (
            <div key={item.id} style={{ fontSize: '11.5px', color: '#f87171', padding: '4px 0', paddingLeft: '14px', borderLeft: '2px solid rgba(239,68,68,0.3)', marginBottom: '4px', lineHeight: 1.5 }}>
              <strong>{item.name}</strong> increased by {f$(item.delta)} ({item.pct.toFixed(1)}%) — fewer hours for the same budget
            </div>
          ))}
        </div>
      )}

      <div style={{ fontSize: '10.5px', color: t.subtleColor, padding: '10px 14px', background: t.disclaimerBg, border: `1px solid ${t.disclaimerBorder}`, borderRadius: '10px', lineHeight: 1.6 }}>
        <strong style={{ color: t.mutedColor }}>Note:</strong> Rate changes are between the {PREV_YEAR_LABEL} and {CURR_YEAR_LABEL} NDIS Pricing Arrangements. Showing {region} region rates. Select different supports in the Calculator tab to compare more items.
      </div>
    </div>
  );
}
