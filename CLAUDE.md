# FlavourAI backend + web app

Next.js 16 (App Router, React 19, React Compiler on) serving both the web app and the JSON API.
Deployed on Vercel at https://flavour-ai.vercel.app. Plain JavaScript (no TypeScript); `@/` maps to the repo root.

The mobile app (Expo) lives in a separate repo next to this one: `../Frontend`
(github.com/jatinpathania/FlavourAI-Mobile). It calls this API over HTTPS, so **the API is a public contract now**.

## Commands

```bash
npm run dev               # local dev server on http://localhost:3000
npm run build             # production build — run it to catch build errors before pushing
npm run lint              # eslint
npm test                  # node:test unit tests in tests/*.test.mjs (pure helpers in lib/kitchen)
npm run knowledge:build   # embed data/knowledge/*.json into Mongo for RAG (needs MONGODB_URI + GEMINI_API_KEY)
```

Unit tests cover the pure helpers only (diet checks, meal amounts, family targets). Verify API changes by calling the route (curl / Postman) against `npm run dev`.

## Layout

- `app/api/**/route.js` — API routes: `auth`, `chat`, `recipes`, `meal-plans`, `calories`, `cooking-sessions`, `users`
- `app/*` (other folders) — web pages: `kitchen`, `favourites`, `settings`, `login`, `signup`
- `lib/models/` — Mongoose models · `lib/db/connectDB.js` — cached connection, call it at the top of every handler
- `lib/middleware/auth.js` — `verifyAuth(request)` and `generateToken(userId)`
- `lib/ai/gemini.js` — Gemini REST client (no SDK) · `lib/ai/kitchen.js` — prompts · `lib/ai/retrieve.js` — RAG lookup
- `lib/server/guestQuota.js` — 3 free AI prompts for guests, counted in a signed httpOnly cookie
- `lib/server/aiLimit.js` — daily AI allowance per account (free / pro) and per guest network, plus the shared answer cache
- `lib/ai/prefs.js` — `sanitizePrefs()`: every AI route passes client preferences through it before they reach a prompt
- `lib/kitchen/` — pure helpers shared by server and screens: `family.js` (who the user cooks for, daily kcal/protein targets), `diet.js`, `meal.js`
- `app/api/payments/order` and `/verify` — Razorpay Standard Checkout for one month of Pro (`lib/payments/razorpay.js`, REST, no SDK); the price is set on the server and the plan changes only after the signature is verified
- `app/api/users/preferences` — diet, allergies and family stored on the account (web and mobile read the same copy)
- `components/`, `context/`, `utils/api.js` — web UI only (the mobile app does not use these)

## API conventions

- Every handler: `await connectDB()`, then `const user = await verifyAuth(request)`; return 401 if a signed-in user is required.
- `verifyAuth` accepts `Authorization: Bearer <jwt>` (email/password login, what the mobile app uses) **or** the NextAuth cookie (Google sign-in on the web). Keep both paths working.
- JWTs last 14 days and are refused if issued before the user's last password change.
- Responses use one shape — keep it, and use it for new routes (a few older AI routes, e.g. `chat/plan-week`, return only `{ message }` on errors):
  - success: `{ success: true, message, data }`
  - failure: `{ success: false, message }` with the right HTTP status (400 / 401 / 404 / 500)
- Login returns the token at `data.token`.
- `POST /api/auth/google` `{ idToken }` is Google sign-in for the mobile app: it verifies Google's ID token (`lib/auth/googleToken.js`, audience must be `GOOGLE_CLIENT_ID` or one of `GOOGLE_EXTRA_CLIENT_IDS`) and returns the same `data.token` as login.

**Changing an existing route:** don't rename, remove, or change the type of a response field without checking `../Frontend/src` for uses — old app builds in users' hands can't be updated instantly. Prefer adding fields over changing them.

## AI (Gemini)

- All model calls go through `generate()` in `lib/ai/gemini.js`. Default model `gemini-3.5-flash-lite` (chosen for ~1s latency; the full flash models were slow or 503'd).
- Thinking defaults to `'minimal'`; pass `thinking: 'low'` only where the model must calculate (quantities, calorie sums) and leave `maxTokens` room for it.
- Never log prompts or replies.
- Every AI route calls `takeAiTurn()` before the model and returns `dailyLimitResponse()` (429, `code: 'DAILY_LIMIT'`) when the caller is past their allowance. Limits: `AI_FREE_DAILY` (20), `AI_PRO_DAILY` (200), `AI_GUEST_IP_DAILY` (20). `User.plan` is `'free'` or `'pro'`.
- The assistant answers food, cooking, everyday nutrition and meal planning only; anything else gets the fixed `OFF_TOPIC_REPLY`.

## Secrets & env

Secrets live in `.env` (git-ignored) locally and in Vercel env vars in production — never commit them or put them in client code.
Payments (optional, the Pro button is hidden without them): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `PRO_PRICE_PAISE` (default 14900).
Required: `MONGODB_URI`, `JWT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `GEMINI_API_KEY`, `CLOUD_NAME`/`CLOUD_API_KEY`/`CLOUD_API_SECRET` (Cloudinary), `SMTP_*` (email OTPs), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`.

## Git

- Commit messages: short, lowercase, imperative (e.g. `lock username in profile settings`).
- **No `Co-Authored-By` or any AI attribution lines in commits or PRs.**
- Only commit or push when asked.
