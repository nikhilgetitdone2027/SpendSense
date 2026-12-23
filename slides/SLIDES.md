# SpendSense — 3 slides (outline; Member 2 turns this into slides/SpendSense.pdf)

## Slide 1 — The problem and what we built
- 200-person company, hundreds of claims each month. Two people spend 3 days checking them in Excel.
- SpendSense: upload the CSV → see where the money goes → policy flags raised automatically → approve or reject → ask questions in plain English.
- 5 screens: Upload & Overview · Spend Dashboard · Claims Explorer · Policy Review · Ask SpendSense.

## Slide 2 — How it works (architecture and team)
- React + Vite frontend → Express API → SQLite (data survives refresh and restart).
- `rules.js` reads its limits from `expense_policy.csv`: Meals ₹1,500 · Local travel ₹3,000 · Hotel ₹6,000/night · > ₹25,000 needs Finance review · duplicate check. Several flags per claim, each with a reason.
- `analytics.js` is the only place totals are calculated: the dashboard and the AI chat both use it, so their numbers match.
- Team table: M1 Upload + AI categorise · M2 Dashboard · M3 Explorer · M4 Policy Review · M5 Ask SpendSense.

## Slide 3 — AI, done safely
- Auto-categorise: the LLM suggests one of 8 known categories → the code validates it → the reviewer accepts or changes it.
- Ask SpendSense: the LLM picks a calculation (JSON) → the code validates it → the code computes → the LLM explains. The LLM never invents numbers.
- Failures (timeout, rate limit, bad key, bad JSON) show a clear message; the app never crashes.
- The API key lives only in the server's `.env`; it is not in the repository.
- Change request: _fill in what changed and who built it._
