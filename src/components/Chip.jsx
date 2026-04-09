import React from 'react';
import { f$ } from '../utils/calculations';

export default function Chip({ item, sel, onToggle, region, t }) {
  return (
    <button onClick={() => onToggle(item.id)} style={{
      display: "inline-flex", alignItems: "center", gap: "6px", padding: "7px 14px", borderRadius: "20px", cursor: "pointer",
      fontSize: "12.5px", fontWeight: sel ? 600 : 400,
      border: sel ? `1.5px solid ${t.chipSelBorder}` : `1px solid ${t.chipBorder}`,
      background: sel ? t.chipSelBg : t.chipBg,
      color: sel ? t.chipSelColor : t.chipColor,
    }}>
      {sel && <span style={{ fontSize: "10px" }}>✓</span>}
      {item.name}
      <span style={{ fontSize: "11px", opacity: 0.5 }}>{f$(item[region])}</span>
    </button>
  );
}
