# SpendSense — Expense Claim Analyser

A web app for a Finance Reviewer to load monthly expense claims, see where the money goes, automatically flag claims that break policy, approve or reject them, and ask questions about spending in plain English.

## Team

| Member | GitHub username | Module owned |
|---|---|---|
| _Name 1_ | `@username1` | Upload & Overview, data loading, AI auto-categorise |
| _Name 2_ | `@username2` | Spend Dashboard (+ CFO summary stretch) |
| _Name 3_ | `@username3` | Claims Explorer |
| _Name 4_ | `@username4` | Policy Review (rules, duplicate check, approve/reject) |
| _Name 5_ | `@username5` | Ask SpendSense (AI chat) + shared LLM client |

## Screens

| # | Screen | Route | What it does |
|---|---|---|---|
| 1 | Upload & Overview | `/upload` | Upload the CSV; total claims, total amount, date range, empty-category and duplicate counts; preview table; AI auto-categorise |
| 2 | Spend Dashboard | `/dashboard` | Spend by category, department and month; top 5 employees; department + month filters update every chart and number; AI CFO summary |
| 3 | Claims Explorer | `/explorer` | Search, sort and filter all claims; click a claim to see its details and flags |
| 4 | Policy Review | `/review` | Flagged claims with reasons; approve / reject with a comment; Pending / Approved / Rejected counts |
| 5 | Ask SpendSense | `/ask` | Chat about the data; answers use real numbers that match the dashboard |

## Tech stack

- **Frontend:** React 18 + Vite, React Router, Recharts
- **Backend:** Node.js 22 + Express
- **Storage:** SQLite (built into Node 22, `node:sqlite`) — reviews, comments and categories survive a page refresh and a server restart
- **LLM:** Groq (default model `llama-3.3-70b-versatile`) via the official `groq-sdk`, called **only from the server** (the key never reaches the browser)

## Run it locally

Requires **Node.js 22.13 or newer** (`node -v`).

```bash
# 1. Server
cd server
npm install
cp .env.example .env        # then put your key in .env: GROQ_API_KEY=gsk_...  (get one at console.groq.com/keys)
npm run dev                 # http://localhost:5000

# 2. Client (second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173  (proxies /api to :5000)
```

Open http://localhost:5173 → **Upload & Overview** → *Upload CSV* (or *Load sample data pack*).

Single-port alternative: `cd client && npm run build`, then `cd server && npm start` and open http://localhost:5000.

Run the tests: `cd server && npm test`.

## Business rules (enforced in `server/rules.js`)

Limits are read from `server/data/expense_policy.csv` — edit the CSV to change a limit; no code change needed.

| Rule | Flag |
|---|---|
| Meals > ₹1,500 per claim | `OVER_LIMIT` |
| Travel - Local > ₹3,000 per claim | `OVER_LIMIT` |
| Hotel > ₹6,000 **per night** (nights read from the description, e.g. "2 nights"; default 1) | `OVER_LIMIT` |
| Any claim > ₹25,000 | `FINANCE_REVIEW` |
| Same `employee_id + claim_date + merchant + amount_inr` (lowest claim_id = original) | `DUPLICATE` |
| Category empty | `NO_CATEGORY` |

A claim can have several flags; each shows its own reason.

**Rules on review actions** (the server refuses with a clear message):
- A rejection needs a comment (≥ 5 characters).
- A duplicate cannot be approved — reject it instead.
- A claim with no category cannot be approved.
- Approving an over-limit or > ₹25,000 claim needs a justification comment.
- A decided claim cannot be decided again; it must be re-opened first.

## AI features

1. **Auto-categorise** (`server/routes/categorise.js`): for claims with no category, the LLM suggests one from the merchant and description. The answer is accepted only if it is one of the 8 known categories. The reviewer accepts it or picks another.
2. **Ask SpendSense** (`server/routes/ask.js`): the LLM turns the question into a JSON calculation plan → the server validates it (allow-listed functions, filter values must exist in the data) → `server/analytics.js` computes the numbers (the same functions the dashboard uses) → the LLM explains the result. The LLM never calculates numbers.
3. **Stretch — CFO summary** (`server/routes/summary.js`): one paragraph for a chosen month, written only from computed facts.

**Error handling** (`server/llm.js`): timeouts, rate limits, a missing or invalid key, an unknown model, network errors, Groq server errors, cut-off and malformed output all become a readable message in the UI; the app never crashes. If the explanation step fails, Ask SpendSense still shows the calculated numbers.

## Decisions

- **Spend excludes Rejected claims.** Duplicates count until a reviewer rejects them. The dashboard and Ask SpendSense use the same rule because they call the same code.
- Re-uploading the same CSV keeps existing review decisions and AI/reviewer categories (matched by claim_id).
- No login: a single Finance Reviewer role, as the brief allows.

## Demo flow

1. Upload & Overview → load the CSV → 156 claims, 8 empty categories, 4 duplicates.
2. Dashboard → choose *Department = Sales* (every chart and number updates).
3. Policy Review → reject `CLM1153` as "Duplicate of CLM1144" (try Approve first to show the rule message).
4. Upload & Overview → *Suggest categories with AI* → accept one → it shows the **AI** tag in the Explorer.
5. Ask SpendSense → "Which department spent the most on meals in October?" → compare with the dashboard (Month = Oct 2026, the Meals bar in each department).
6. Refresh the browser → the review status and comment are still there.

## Project structure

```
server/
  index.js            Express app, mounts routes            (M1)
  db.js               SQLite schema, CSV parsing, loading    (M1)
  llm.js              LLM client + error handling            (M5)
  analytics.js        All spend calculations                 (M2)
  rules.js, policy.js Policy rules + duplicate check         (M4)
  routes/             upload, categorise (M1) · stats, summary (M2) · claims (M3) · review (M4) · ask (M5)
  tests/              rules.test.js (M4) · analytics.test.js (M2)
  data/               expense_claims.csv · expense_policy.csv
client/src/
  pages/              Upload (M1) · Dashboard (M2) · Explorer (M3) · PolicyReview (M4) · Ask (M5)
  components/         NavBar (M1) · KpiCard, FilterBar (M2) · ClaimDrawer (M3) · FlagBadge (M4) · ChatMessage, ErrorBanner (M5)
  api/                http (M1) and one API file per module
```

No API keys are stored in this repository. `server/.env` is git-ignored.
