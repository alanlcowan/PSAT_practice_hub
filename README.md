# PSAT Practice Hub

A static, GitHub Pages-ready Digital PSAT/NMSQT practice web application with:
- **Dashboard & Domain Analytics** (score cards + color-coded accuracy bars for all 8 domains)
- **Selectable Custom Practice Drill Builder** (pick any section, domain, difficulty, and mode)
- **Bluebook-Style Split-Pane Exam Runner** (timer, highlighter, calculator, reference sheet, answer eliminator, SPR grid-in, question navigator)
- **Modular JSON Question Bank** (`data/rw/` and `data/math/`)
- **Browser `localStorage` Progress Tracking** with Export/Import JSON backup

## Adding New Questions
Open the corresponding domain file in `data/rw/` or `data/math/` and append a new object to the `questions` array following the existing schema. Commit and push to GitHub—the live site updates automatically.
