# finance-app

Spending-by-category tracker. Same stack and visual system as outfit-picker
(Next 16, React 19, Tailwind v4, Arial, black/opacity greys, rounded-xl
tile-spotlight cards, inline SVG icons, class-based dark mode).

    npm install
    npm run dev

## Structure
- app/page.tsx               Overview screen (state: selected month, open categories)
- components/Header.tsx      72px header, tab underline — mirrors outfit-picker
- components/SpendingBar.tsx Stacked bar + legend (click to open a category)
- components/CategoryRow.tsx Expandable category card with transactions
- components/MonthPicker.tsx
- components/icons.tsx       Inline SVG icons (1.5 stroke)
- lib/data.ts                Mock transactions — swap for a Convex query
- lib/finance.ts             Grouping/formatting helpers (money in cents)

## Next steps
- Replace lib/data.ts with a Convex `transactions` table + query.
- Wire ADD EXPENSE to a modal (reuse the ADD ITEM modal pattern).
- Add a dark-mode toggle (classes are already in place).
