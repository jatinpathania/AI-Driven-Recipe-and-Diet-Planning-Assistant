<div align="center">

<img src="app/logo.png" alt="FlavourAI" width="420" />

# FlavourAI

### AI-Driven Recipe and Diet Planning Assistant

Tell it what's in your fridge, what you're craving, or what your goal is — FlavourAI cooks up the recipe, plans your week, and keeps count of your calories.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-flavour--ai.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://flavour-ai.vercel.app)
[![Mobile App](https://img.shields.io/badge/Mobile%20App-FlavourAI--Mobile-4630EB?style=for-the-badge&logo=expo&logoColor=white)](https://github.com/jatinpathania/FlavourAI-Mobile)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=flat-square&logo=cloudinary&logoColor=white)

</div>

---

## ✨ Features

| | |
|---|---|
| 🧠 **Kitchen AI chat** | Ask anything about food and cooking. Answers are grounded in a curated recipe & kitchen-tips knowledge base (RAG) and stay on topic — non-cooking questions get a polite refusal. |
| 🍳 **Recipe generator** | Turn the ingredients you have into a full recipe: ingredients, step-by-step method, timings, servings, and nutrition. |
| 🗓️ **Weekly meal plans** | Pick the vegetables you have and the days to cover, and the AI plans dishes for the week around them and your diet — with calories for every dish. |
| ⚖️ **Calorie tracking** | Log meals and track your daily intake against a daily calorie goal. |
| ❤️ **Recipes & favourites** | Save recipes to your collection, with photos — your own uploads, or an openly licensed photo of the dish found automatically. |
| 👩‍🍳 **Cooking sessions** | Cook along step by step with built-in timers, while your screen stays awake. |
| 🔐 **Accounts** | Email sign-up with a 6-digit verification code, Google sign-in, password reset by email, and a personal profile. Guests get 3 free AI prompts. |

---

## 🛠️ Tech Stack

| Layer | Tech |
|---|---|
| **Web app** | Next.js 16 (App Router, React Compiler), React 19, Tailwind CSS 4, Framer Motion, Radix UI, Lucide icons |
| **API** | Next.js Route Handlers on Vercel |
| **Database** | MongoDB Atlas + Mongoose, Atlas Vector Search for the knowledge base |
| **AI** | Google Gemini (`gemini-3.5-flash-lite`), `gemini-embedding-001` embeddings for RAG |
| **Auth** | JWT (email/password, used by the mobile app) + NextAuth (Google sign-in) |
| **Media & email** | Cloudinary (images), Nodemailer over SMTP (verification codes) |
| **Mobile** | Expo + React Native — see [FlavourAI-Mobile](https://github.com/jatinpathania/FlavourAI-Mobile) |

---

## 📱 One backend, two apps

```
 ┌──────────────────┐        ┌───────────────────────┐
 │  Web app         │        │  Mobile app (Expo)    │
 │  (this repo)     │        │  FlavourAI-Mobile     │
 └────────┬─────────┘        └───────────┬───────────┘
          │      HTTPS · JSON · JWT      │
          └──────────────┬───────────────┘
                         ▼
          ┌──────────────────────────────┐
          │  Next.js API  (app/api/*)    │
          └──────┬──────────┬────────┬───┘
                 ▼          ▼        ▼
            MongoDB     Gemini    Cloudinary
```

The web app and the mobile app share the same API, deployed at **https://flavour-ai.vercel.app/api**.

### API overview

| Area | Endpoints |
|---|---|
| **Auth** | `POST /api/auth/signup` · `/signup/verify` · `/signup/resend` · `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/password/forgot` · `/verify` · `/reset` · `/resend` |
| **AI** | `POST /api/chat` · `POST /api/chat/generate-recipe` · `POST /api/chat/plan-week` |
| **Recipes** | `GET` `POST /api/recipes` · `GET` `DELETE /api/recipes/:id` · `GET /api/recipes/photo` |
| **Meal plans** | `GET` `POST /api/meal-plans` · `PUT` `DELETE /api/meal-plans/:id` · `POST /api/meal-plans/:id/meals` |
| **Calories** | `GET` `POST /api/calories` · `GET` `POST /api/calories/log` |
| **Cooking** | `GET` `POST /api/cooking-sessions` · `GET` `PUT` `DELETE /api/cooking-sessions/:id` · `PUT /api/cooking-sessions/:id/steps/:stepNumber` |
| **Profile** | `PUT /api/users/profile` |

Authenticated requests send `Authorization: Bearer <token>` (the token comes from `data.token` on login).
Responses are JSON, usually `{ "success": true, "message": "...", "data": { ... } }`, or `{ "success": false, "message": "..." }` with an error status.

---

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- A MongoDB database (MongoDB Atlas free tier works, and is needed for vector search)
- A [Gemini API key](https://aistudio.google.com/apikey)
- A Cloudinary account
- *(optional)* A Gmail app password for sending verification emails, and Google OAuth credentials for Google sign-in

### Setup

```bash
git clone https://github.com/jatinpathania/AI-Driven-Recipe-and-Diet-Planning-Assistant.git
cd AI-Driven-Recipe-and-Diet-Planning-Assistant
npm install

# create a .env file in the project root (see below), then:
npm run dev
```

Open **http://localhost:3000**.

### Environment variables

```env
# Database & auth
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_string
NEXTAUTH_SECRET=another_long_random_string
NEXTAUTH_URL=http://localhost:3000

# AI
GEMINI_API_KEY=your_gemini_api_key
# GEMINI_MODEL=gemini-3.5-flash-lite        (optional)

# Images
CLOUD_NAME=your_cloudinary_cloud_name
CLOUD_API_KEY=your_cloudinary_api_key
CLOUD_API_SECRET=your_cloudinary_api_secret

# Google sign-in (optional)
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret

# Email verification codes (Gmail SMTP, ~500 emails/day, no domain needed)
SMTP_USER=you@gmail.com
SMTP_PASS=your_16_char_app_password          # myaccount.google.com/apppasswords
# EMAIL_FROM_NAME="Flavour AI"               (optional)
# EMAIL_REPLY_TO=you@gmail.com               (optional)
# APP_URL=https://flavour-ai.vercel.app       (optional, link in the email footer)
# SMTP_HOST=smtp.gmail.com  SMTP_PORT=465    (optional, for another provider)
```

> 💡 In development without `SMTP_USER`/`SMTP_PASS`, verification codes are printed to the server console instead of emailed.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | Lint with ESLint |
| `npm run knowledge:build` | Embed the AI knowledge base into MongoDB |

### AI knowledge base (RAG)

The chat is grounded in the curated recipes and kitchen tips in [`data/knowledge/`](data/knowledge/). Build the search index once, and again whenever you edit those files:

```bash
npm run knowledge:build                          # embed data/knowledge/*.json, create the vector index
npm run knowledge:build -- path/to/more.json     # add your own file ({ "kind": "recipe" | "tip", "items": [...] })
npm run knowledge:build -- --prune               # also remove entries no longer in the files
```

Unchanged entries are skipped, so re-running is cheap. Without the knowledge base the chat still works, just without grounding.

---

## 🔍 How a few things work

- **Recipe photos** — recipes without a picture get a real, openly licensed photo of the dish (Wikimedia Commons / Openverse, no API key), copied to Cloudinary. Each dish is looked up once and shared by everyone, with source, licence and author kept. See [`lib/recipe/photoSearch.js`](lib/recipe/photoSearch.js).
- **Sign-up & password reset** — a 6-digit code (valid 10 minutes, 5 tries, resend after 60 s) confirms the email before the account is created. Resetting a password signs the account out on every other device.
- **Guest limit** — guests get 3 free AI prompts, counted in a signed cookie, before being asked to sign in.

---

## 📁 Project Structure

```
├── app/
│   ├── api/            # REST API: auth, chat, recipes, meal-plans, calories, cooking-sessions, users
│   ├── kitchen/        # main signed-in experience
│   ├── favourites/     # saved recipes
│   ├── settings/       # profile & preferences
│   └── login/ signup/  # auth pages
├── components/         # UI components (AI chat, kitchen, layout, ui kit)
├── context/            # React context: guest user, kitchen data, theme, timers
├── lib/
│   ├── ai/             # Gemini client, kitchen prompts, RAG retrieval
│   ├── auth/           # OTP, password reset, usernames
│   ├── models/         # Mongoose schemas
│   ├── middleware/     # auth (JWT + NextAuth)
│   └── recipe/ email/ db/ config/
├── data/knowledge/     # curated recipes & kitchen tips for RAG
└── scripts/            # knowledge-base builder
```

---

## 🗺️ Roadmap

- [x] AI recipe generator, chat, and weekly meal planner
- [x] Calorie tracking and cooking sessions
- [x] RAG knowledge base
- [ ] 📱 Native mobile app — **in progress** at [FlavourAI-Mobile](https://github.com/jatinpathania/FlavourAI-Mobile)
- [ ] 🗣️ Voice search — "What can I cook with potato and tomato?"
- [ ] 📦 Pantry tracker with expiry dates
- [ ] 👨‍👩‍👧 Family meal plans
- [ ] 📸 Search recipes by photo
- [ ] ⚡ Offline access to saved recipes

---

## 👥 Contributors

- **Jatin Pathania** — Full-Stack Developer
- **Vaibhav Kumar** — Full-Stack Developer

---

<div align="center">

### ✨ Cook Smart. Eat Smart. Live Healthy.

**FlavourAI** — your personal AI chef & nutrition assistant.

</div>
