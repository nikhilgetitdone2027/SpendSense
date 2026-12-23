# SpendSense — Expense Claim Analyser

A web app for a company's Finance Reviewer. It loads the monthly expense-claims CSV, shows where the money goes, automatically flags claims that break policy, lets the reviewer approve or reject them with a comment, and answers questions about spending in plain English.

It replaces a manual Excel check that took two people three days every month.

## Team

| Member | GitHub username | Module owned | Main files |
|---|---|---|---|
| Member 1 | [@nikhilgetitdone2027](https://github.com/nikhilgetitdone2027) | Upload & Overview, data loading, AI auto-categorise | `server/db.js`, `server/index.js`, `server/routes/upload.js`, `server/routes/categorise.js`, `client/src/pages/Upload.jsx`, `client/src/App.jsx` |
| Member 2 | [@17AnkitSingh17](https://github.com/17AnkitSingh17) | Spend Dashboard (+ AI CFO summary) | `server/analytics.js`, `server/routes/stats.js`, `server/routes/summary.js`, `client/src/pages/Dashboard.jsx` |
| Member 3 | [@40jujutsu](https://github.com/40jujutsu) | Claims Explorer | `server/routes/claims.js`, `client/src/pages/Explorer.jsx`, `client/src/components/ClaimDrawer.jsx` |
| Member 4 | [@SwatiKumari04](https://github.com/SwatiKumari04) | Policy Review (business rules, duplicate check, approve/reject) | `server/rules.js`, `server/policy.js`, `server/routes/review.js`, `client/src/pages/PolicyReview.jsx`, `client/src/components/FlagBadge.jsx` |
| Member 5 | [@VashisthX](https://github.com/VashisthX) | Ask SpendSense (AI chat) + shared LLM client | `server/llm.js`, `server/routes/ask.js`, `client/src/pages/Ask.jsx`, `client/src/components/ChatMessage.jsx` |

## Screens

| # | Screen | Route | What it does |
|---|---|---|---|
| 1 | Upload & Overview | `/upload` | Upload the CSV; total claims, total amount, date range, empty-category and duplicate counts; preview table; AI auto-categorise for claims with no category |
| 2 | Spend Dashboard | `/dashboard` | Spend by category, department and month; top 5 employees; department + month filters update every chart and number; AI CFO summary |
| 3 | Claims Explorer | `/explorer` | Table of all claims with search, sort and filters; click a claim to see its details and flags |
| 4 | Policy Review | `/review` | Flagged claims with reasons; Approve / Reject with a comment; Pending / Approved / Rejected counts |
| 5 | Ask SpendSense | `/ask` | Chat box for questions about the data; answers use real numbers that match the dashboard |

## Tech stack

- **Frontend:** React 18 + Vite, React Router, Recharts
- **Backend:** Node.js 22 + Express
- **Storage:** SQLite, built into Node 22 (`node:sqlite`). Reviews, comments and categories survive a page refresh and a server restart.
- **LLM:** Groq (default model `llama-3.3-70b-versatile`) via the official `groq-sdk`. It is called **only from the server**, so the API key never reaches the browser.

## Run it locally

**Requirements:** Node.js **22.13 or newer** (`node -v`) and a Groq API key from https://console.groq.com/keys.

**1. Server** (terminal 1)

Windows (PowerShell):
```powershell
cd server
npm install
copy .env.example .env
notepad .env                # set GROQ_API_KEY=gsk_... and save
npm run dev                 # http://localhost:5000
```

macOS / Linux:
```bash
cd server
npm install
cp .env.example .env        # then set GROQ_API_KEY=gsk_... in .env
npm run dev                 # http://localhost:5000
```

**2. Client** (terminal 2)
```bash
cd client
npm install
npm run dev                 # http://localhost:5173  (proxies /api to :5000)
```

Open http://localhost:5173, go to **Upload & Overview**, and click **Upload CSV** (choose `server/data/expense_claims.csv`) or **Load sample data pack**.

- **Single-port option:** run `cd client && npm run build`, then `cd server && npm start`, and open http://localhost:5000.
- **Tests:** run `cd server && npm test` (12 tests covering business rules and spend calculations).
- **Fresh start:** stop the server and delete `server/spendsense.db`.

### Environment variables (`server/.env`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GROQ_API_KEY` | yes | — | Groq API key used by all AI features |
| `LLM_MODEL` | no | `llama-3.3-70b-versatile` | Groq model; change it if Groq retires the default |
| `LLM_TIMEOUT_MS` | no | `30000` | Timeout for each LLM call |
| `PORT` | no | `5000` | Server port |

## Business rules (enforced in code: `server/rules.js`)

Limits are read from `server/data/expense_policy.csv`. To change a limit, edit the CSV; no code change is needed.

| Rule | Flag |
|---|---|
| Meals over ₹1,500 per claim | `OVER_LIMIT` |
| Travel - Local over ₹3,000 per claim | `OVER_LIMIT` |
| Hotel over ₹6,000 **per night** (nights are read from the description, e.g. "2 nights"; default 1) | `OVER_LIMIT` |
| Any claim over ₹25,000 | `FINANCE_REVIEW` |
| Same `employee_id + claim_date + merchant + amount_inr` (the lowest claim_id is treated as the original) | `DUPLICATE` |
| Category is empty | `NO_CATEGORY` |

A claim can have more than one flag, and each flag shows its own reason.

**Rules on review actions.** The server refuses these and the UI shows the reason:
- Rejecting a claim needs a comment (at least 5 characters).
- A duplicate cannot be approved; reject it instead.
- A claim with no category cannot be approved.
- Approving an over-limit claim, or a claim over ₹25,000, needs a justification comment.
- A claim that is already decided cannot be decided again; re-open it first.

On the data pack, the rules give 24 flagged claims, 4 duplicates and 2 claims over ₹25,000 (CLM1151, CLM1152).

## AI features

1. **Auto-categorise** (`server/routes/categorise.js`). For the 8 claims with no category, the LLM suggests one from the merchant and description. The suggestion is accepted only if it is one of the 8 known categories. The reviewer then accepts it or picks another, and accepted claims show an **AI** tag.
2. **Ask SpendSense** (`server/routes/ask.js`). The LLM turns the question into a JSON calculation plan. The server validates the plan (functions must be on an allow-list; filter values must exist in the data), `server/analytics.js` computes the numbers, and the LLM explains the result. The dashboard uses the same analytics functions, so the answers match it. **The LLM never calculates numbers.**
3. **Stretch: CFO summary** (`server/routes/summary.js`). One paragraph for a chosen month, written only from computed facts.

**LLM error handling** (`server/llm.js`). A timeout, rate limit, missing or invalid key, unknown model, network error, Groq server error, cut-off answer or malformed answer becomes a clear message in the UI; the app does not crash. If the explanation step fails, Ask SpendSense still shows the calculated numbers.

All prompts are documented in [PROMPTS.md](PROMPTS.md).

## API reference

| Method | Endpoint | Owner | Purpose |
|---|---|---|---|
| POST | `/api/upload` | M1 | Load claims from CSV text `{ csv }` |
| POST | `/api/upload/sample` | M1 | Load the bundled data pack |
| GET | `/api/overview` | M1 | Totals, date range, empty-category and duplicate counts, preview |
| GET | `/api/categories` | M1 | Allowed categories |
| GET | `/api/categorise/pending` | M1 | Claims with no category |
| POST | `/api/categorise` | M1 | AI category suggestions |
| POST | `/api/claims/:id/category` | M1 | Save the chosen category `{ category }` |
| GET | `/api/stats?department=&month=` | M2 | All dashboard numbers for the filters |
| POST | `/api/summary` | M2 | AI CFO summary `{ month }` |
| GET | `/api/claims?search=&department=&category=&status=&flagged=&sort=&order=` | M3 | Search, filter and sort claims |
| GET | `/api/claims/:id` | M3 | One claim with its flags |
| GET | `/api/review?status=` | M4 | Flagged claims and status counts |
| POST | `/api/review/:id` | M4 | Approve / Reject / Re-open `{ status, comment }` |
| POST | `/api/ask` | M5 | Ask SpendSense `{ question }` |

## Decisions

- **Spend excludes Rejected claims.** Duplicates count until a reviewer rejects them. The dashboard and Ask SpendSense follow the same rule because they call the same code.
- Re-uploading the same CSV keeps existing review decisions and AI or reviewer categories (matched by claim_id).
- There is no login: a single Finance Reviewer role, as the brief allows.

## Demo flow

1. **Upload & Overview:** load the CSV. It shows 156 claims, ₹4,06,060 in total, 8 empty categories and 4 duplicates.
2. **Dashboard:** choose *Department = Sales*. Every chart and number updates.
3. **Policy Review:** open the duplicate `CLM1153`. Click **Approve** to show the rule message, then **Reject** with the comment "Duplicate of CLM1144".
4. **Upload & Overview:** click **Suggest categories with AI** and accept one suggestion. The claim now shows the **AI** tag in the Claims Explorer.
5. **Ask SpendSense:** ask "Which department spent the most on meals in October?" The expected answer is **Finance, ₹4,190**. To match it on the Dashboard, set Month = Oct 2026 and Department = Finance; the Meals bar shows ₹4,190.
6. **Refresh the browser:** the review status and comment are still there.

## Project structure

```
server/
  index.js            Express app, mounts routes            (M1)
  db.js               SQLite schema, CSV parsing, loading    (M1)
  llm.js              Groq client + error handling           (M5)
  analytics.js        All spend calculations                 (M2)
  rules.js, policy.js Policy rules + duplicate check         (M4)
  routes/             upload, categorise (M1) · stats, summary (M2) · claims (M3) · review (M4) · ask (M5)
  tests/              rules.test.js (M4) · analytics.test.js (M2)
  data/               expense_claims.csv · expense_policy.csv
client/src/
  pages/              Upload (M1) · Dashboard (M2) · Explorer (M3) · PolicyReview (M4) · Ask (M5)
  components/         NavBar (M1) · KpiCard, FilterBar (M2) · ClaimDrawer (M3) · FlagBadge (M4) · ChatMessage, ErrorBanner (M5)
  api/                http (M1) and one API file per module
slides/               Presentation outline and slides
```

## Troubleshooting

| Problem | Fix |
|---|---|
| "The Groq API key is missing" | Put `GROQ_API_KEY=gsk_...` in `server/.env` and restart the server |
| "The AI model … was not found" | Set `LLM_MODEL` in `server/.env` to a model listed in your Groq console |
| "Cannot reach the SpendSense server" | Start the server (`cd server && npm run dev`) before the client |
| `node:sqlite` error | Upgrade Node.js to 22.13 or newer |

## Security

No API keys or tokens are stored in this repository. `server/.env` is git-ignored; only `server/.env.example`, with an empty key, is committed.
