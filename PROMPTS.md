# PROMPTS.md — LLM prompts used at runtime

Every LLM call goes through `server/llm.js`, which uses the official `groq-sdk`: model `llama-3.3-70b-versatile` by default (override with `LLM_MODEL`), temperature 0.2, a 30 s timeout and 1 retry. The plan and categorise calls use Groq JSON mode (`response_format: json_object`).
The LLM **never calculates numbers**. Code calculates; the LLM categorises, chooses a calculation, or writes text.

---

## 1. Auto-categorise — `server/routes/categorise.js`

**System**
```
You categorise company expense claims. Reply with JSON only, no prose.
```

**User**
```
Allowed categories (use the exact spelling):
- Meals
- Travel - Local
- Travel - Air
- Hotel
- Internet & Phone
- Office Supplies
- Software & Subscriptions
- Client Entertainment

For each claim below, choose the single best category from the allowed list, based on the merchant and description.
Reply with a JSON object like {"suggestions": [{"claim_id": "CLM0000", "category": "Meals", "reason": "short reason"}]}.

Claims:
CLM1032 | merchant: Zomato | description: Working lunch | amount: ₹340
...
```

**Why:** one call for all uncategorised claims (fast, cheap). The allowed list is in the prompt so the model picks from known categories.
**Guardrails in code:** the reply must parse as JSON with a `suggestions` array; each item must name a pending claim_id and a category from the allowed list. Anything else is dropped and the reviewer is told to pick that claim manually. The suggestion is stored separately (`ai_suggested_category`) and becomes the real category only when the reviewer accepts it.

---

## 2. Ask SpendSense — `server/routes/ask.js` (two calls)

### 2a. Plan (choose the calculation)

**System**
```
You convert questions into calculation plans. Reply with JSON only.
```

**User** (the lists are filled from the live data)
```
You translate a finance reviewer's question into ONE calculation for our expense-claims app.
Available functions:
- "totals": total spend, number of claims and average claim amount.
- "spendBy": spend grouped by one of ["category","department","month","employee","payment_mode"] ...
- "topEmployees": the top N employees by spend (n between 1 and 20).
- "flagSummary": how many claims break policy, grouped by flag type and review status.
Optional filters (use EXACT values from these lists, omit a filter if not mentioned):
- department: ["Engineering","Finance","HR","Marketing","Sales"]
- month (YYYY-MM): ["2026-09","2026-10","2026-11"]
- category: [...]
- employee: [...]
If the question cannot be answered with these functions, use "function": "none" and give a short "reason".
Reply with JSON only, e.g.
{"function": "spendBy", "groupBy": "department", "n": null, "filters": {"category": "Meals", "month": "2026-10"}}

Question: <user question>
```

**Guardrails in code (`validatePlan`)**: the function must be on the allow-list, groupBy must be valid, and every filter value must exist in the data. An invalid plan → "The AI picked a calculation SpendSense could not run. Try rephrasing…". The plan then runs against `server/analytics.js`, the same functions the dashboard uses, so the numbers always match.

### 2b. Explain (words only)

**System**
```
You are SpendSense, a finance assistant. Answer in 1-3 short sentences using ONLY the numbers in the result.
Amounts are Indian Rupees; format like ₹12,345. Never invent numbers. Rejected claims are excluded from spend.
```

**User**
```
Question: <question>
Calculation: <validated plan JSON>
Result: <numbers computed by our code>
```

**Fallback:** if this call fails, the UI still shows the computed numbers, with a warning.

---

## 3. CFO summary (stretch) — `server/routes/summary.js`

**System**
```
You write concise finance summaries for a CFO. Use only the numbers given. Amounts are Indian Rupees (₹).
```

**User**
```
Write ONE paragraph (4-6 sentences) summarising expense claims for <month>. Mention total spend, the biggest
category and department, notable employees, and policy flags still pending review. Use only these facts:
<JSON facts computed by analytics.js + rules.js>
```

---

## Error messages shown to the user (`server/llm.js`)

| Situation | Message |
|---|---|
| Timeout | The AI took too long to respond (timeout). Please try again. |
| Rate limit (429) | The AI service is busy (rate limit reached). Wait a few seconds and try again. |
| Missing key | The Groq API key is missing. Set GROQ_API_KEY in server/.env and restart the server. |
| Invalid key (401) | The Groq API key is invalid. Check GROQ_API_KEY in server/.env and restart the server. |
| Unknown model (404) | The AI model was not found. Set LLM_MODEL in server/.env to a model your Groq account offers. |
| No network | Could not reach the AI service. Check your internet connection. |
| Groq server error (5xx) | The AI service is having problems right now. Please try again in a moment. |
| Cut off / empty / not JSON | The AI response was cut off… / returned an empty answer… / returned an answer in an unexpected format… |

## Tested
- "Which department spent the most on meals in October?" → Finance, ₹4,190 (matches Dashboard, Month = Oct 2026)
