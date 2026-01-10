PhishGuard is an AI-powered phishing detector built with Next.js, Prisma, NextAuth, and AI (OpenAI or Gemini).

## Getting Started

1. Create a `.env` file based on the available environment variables:

**Required:**
- `DATABASE_URL` - PostgreSQL connection string
- `NEXTAUTH_URL` - Your app URL (e.g., `http://localhost:3000`)
- `NEXTAUTH_SECRET` - Random secret for NextAuth (generate with `openssl rand -base64 32`)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` - For Google OAuth (optional if not using)

**AI Provider (choose one):**
- **OpenAI:** `OPENAI_API_KEY` (and optional `OPENAI_MODEL`, default: `gpt-4o-mini`)
- **Gemini:** `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, default: `gemini-pro`)

**AI Provider Selection:**
- Set `AI_PROVIDER=openai` or `AI_PROVIDER=gemini` (defaults to `openai` if not set)

2. Run database migrations:

```bash
npx prisma migrate dev
```

3. Start the dev server:

```bash
npm run dev
```

Then open `http://localhost:3000`.

## Features

- URL and email phishing analysis via `/api/scan/url` and `/api/scan/email`
- Auth with email/password and Google
- Dashboard, threat feed, and profile with reputation
- Feedback system that rewards accurate reports
- Public scan endpoint for the included browser extension
- Modern UI with dark/light theme support

## AI Providers

PhishGuard supports both OpenAI and Google Gemini APIs. To switch providers:

1. Set the `AI_PROVIDER` environment variable to `openai` or `gemini`
2. Provide the corresponding API key (`OPENAI_API_KEY` or `GEMINI_API_KEY`)
3. Optionally set the model name (`OPENAI_MODEL` or `GEMINI_MODEL`)

**Example `.env` for Gemini:**
```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-pro
```

**Available Gemini Models:**
The SDK will automatically try these models in order until one works:
- `gemini-1.5-flash-001` - Latest Flash model (fast, recommended)
- `gemini-1.5-pro-001` - Latest Pro model (more capable)
- `gemini-1.5-flash` - Flash without version suffix
- `gemini-1.5-pro` - Pro without version suffix
- `gemini-pro` - Legacy model name

**Note:** Model availability varies by region and API key type. If you get 404 errors, try setting `GEMINI_MODEL` to one of the models above that's available in your region. You can check available models at [Google AI Studio](https://makersuite.google.com/app/apikey).

## Tests

Run unit tests (Vitest):

```bash
npm test
```
