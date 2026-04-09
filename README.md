# NDIS Budget Calculator 2025–26

A React + Vite application for calculating and managing NDIS budget allocations across Core and Capacity Building support pools.

## Features

- **Separate Core & Capacity Building pools** — each with independent budgets, scenarios, and allocations
- **Multiple scenarios** — create Option A, B, C etc. to compare different funding distributions
- **Set Hours mode** — lock a provider to a specific number of hours and see the total budget required
- **Live Rebalance** — drag one provider's budget slider and watch others adjust proportionally
- **Travel calculations** — MMM1–5 travel caps with one-leg travel at 50% or primary rate
- **Report hours** — separate non-face-to-face allocation per provider
- **Round hours down** — whole-hour rounding with savings tracking
- **JPEG export** — downloadable summary card per provider
- **Email generator** — copy-paste provider email with full allocation details
- **Import/Export** — save and load plan configurations as JSON

## Getting Started

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
src/
├── main.jsx                 # React entry point
├── App.jsx                  # Main application shell
├── data/
│   └── supports.js          # NDIS 2025-26 price data & constants
├── utils/
│   ├── calculations.js      # Date, budget & allocation calculations
│   └── exports.js           # JPEG download & email generation
└── components/
    ├── Chip.jsx              # Support item selection chip
    ├── Card.jsx              # Provider allocation card
    └── BudgetPool.jsx        # Budget pool container with scenarios
```

## Price Data

Based on NDIS Pricing Arrangements and Price Limits 2025–26 v1.1 (effective 24 November 2025).

## Deployment

After `npm run build`, deploy the `dist/` folder to any static host (Netlify, Vercel, GitHub Pages, Firebase Hosting, etc.).

For **Google IDX / Project IDX**, open this folder as a project and run `npm install && npm run dev`.
