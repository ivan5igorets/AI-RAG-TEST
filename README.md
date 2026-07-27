# Personal AI Workspace / Agent

A personal AI assistant that manages your Google Calendar through function calling, answers
questions about your own notes and documents via RAG (Retrieval-Augmented Generation), and
streams every response token-by-token to a chat UI in real time.

This is a two-service pet project: a Nest.js API that owns all the AI orchestration and
integrations, and a thin Next.js frontend that renders the chat and a notes-upload page.

## What it does

- **Calendar assistant** — ask in plain language to create, list, or delete events on your
  Google Calendar. The model decides on its own when to call the calendar tools.
- **RAG over personal notes** — add notes/documents through the UI; the assistant will search
  them automatically when a question could be answered from your own material, citing what it
  found.
- **Honest streaming** — responses (including intermediate tool-call status) stream over SSE
  from the very first token, no waiting for the full answer to be generated server-side.

## Architecture

```
apps/
  api/            Nest.js backend — all business logic, AI orchestration, integrations
  web/             Next.js frontend (App Router) — chat UI + notes upload page
packages/
  shared/         Shared TypeScript types (currently minimal, room to grow)
docker-compose.yml  Postgres + pgvector for local development
```

The frontend never talks to Google or Gemini directly — it only calls the Nest API. The API is
the single source of truth for tokens, tool execution, and persistence.

### Data flow

**Chat turn:**
1. Next.js `useChat` (from `@ai-sdk/react`) POSTs the message history to
   `POST /chat/stream` on the Nest API.
2. `ChatService` builds a `streamText` call (Vercel AI SDK) with the Gemini chat model, the full
   conversation, and every available tool (calendar + notes search).
3. Gemini decides, per turn, whether to answer directly or call a tool. Tool calls run
   server-side (hitting Google Calendar or pgvector) and the results are fed back to the model,
   which can loop up to 5 steps before producing a final answer.
4. The whole exchange — text deltas and tool-call lifecycle events — streams back over SSE
   using the AI SDK's UI Message Stream protocol, which `useChat` consumes natively.
5. Once the stream finishes, the full exchange (user message + every assistant/tool message) is
   persisted to Postgres.

**Note ingestion:**
1. The `/documents` page POSTs `{ title, content, sourceType }` to `POST /rag/documents`.
2. The text is split into overlapping chunks, each chunk is embedded with Gemini's embedding
   model, and the `(chunk, embedding)` pairs are stored in `document_chunks`.
3. At query time, the search query is embedded the same way and compared against stored chunks
   using pgvector cosine distance; the top matches are returned to the model as context.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Nest.js (TypeScript), Drizzle ORM |
| Frontend | Next.js (App Router), React, Tailwind CSS, Vercel AI SDK (`@ai-sdk/react`) |
| AI orchestration | Vercel AI SDK (`streamText`, `tool`, `embed`) with `@ai-sdk/google` |
| LLM | Gemini, model id `gemini-flash-latest` (`gemini-2.5-flash` was retired by Google for new projects) |
| Embeddings | Gemini `gemini-embedding-001`, pinned to 768 dimensions (`text-embedding-004` is retired) |
| Database | PostgreSQL + `pgvector` extension |
| Calendar | Google Calendar API v3 via `googleapis`, OAuth 2.0 |
| Monorepo | pnpm workspaces |

## Backend modules (`apps/api/src`)

- **`config/`** — `env.validation.ts` validates all required environment variables with Zod at
  boot time (fails fast with a clear message instead of failing later on first use).
- **`database/`** — the Drizzle client (`drizzle.module.ts`, globally injectable as `DRIZZLE`)
  and the schema (`schema/`): `users`, `chats`, `chat_messages`, `documents`, `document_chunks`.
  Migrations live in `database/migrations` and are managed with `drizzle-kit`.
- **`vector-store/`** — the embedding/search primitives, kept independent of RAG-specific
  concerns:
  - `embedding.service.ts` wraps `embed`/`embedMany` from the AI SDK against the Gemini
    embedding model.
  - `vector-store.service.ts` runs the pgvector cosine-distance queries (via drizzle-orm's
    `cosineDistance`) and inserts new chunks.
- **`rag/`** — document ingestion and retrieval built on top of `vector-store`:
  - `rag.service.ts` chunks incoming text (~800 chars with overlap, breaking on
    sentence/paragraph boundaries where possible), stores documents + chunks, and exposes
    `search()` for semantic lookup.
  - `rag.controller.ts` exposes `POST /rag/documents` (ingest) and `POST /rag/search` (manual
    testing) as plain REST endpoints.
  - `rag.tools.ts` exports `searchNotes`, an AI SDK `tool()` definition the chat model can call
    autonomously.
- **`auth/`** — Google OAuth 2.0 for Calendar access (this is a single-user personal assistant,
  so there's no app-level login — just the Google account connection):
  - `google-oauth.service.ts` runs the OAuth flow, fetches the account email, and persists
    encrypted tokens; it also transparently refreshes and re-persists the access token when
    Google rotates it.
  - `token-crypto.util.ts` encrypts refresh/access tokens at rest with AES-256-GCM before they
    ever touch the database.
  - `auth.controller.ts` exposes `GET /auth/google` (starts the consent flow) and
    `GET /auth/google/callback`.
- **`calendar/`** — the Google Calendar integration:
  - `calendar.service.ts` wraps `googleapis`' Calendar v3 client for create/list/delete, and
    enforces a temporary safety guard (`CALENDAR_SAFE_DATE`): while set, create/delete are
    refused for any event whose date doesn't match, so development can't accidentally touch a
    real personal calendar. Listing (read-only) is never restricted.
  - `calendar.tools.ts` exports `createCalendarEvent`, `getCalendarEvents`, and
    `deleteCalendarEvent` as AI SDK tools.
  - `calendar.controller.ts` exposes the same operations as plain REST endpoints for manual
    testing, independent of the chat model.
- **`chat/`** — ties everything together:
  - `chat.service.ts` converts the incoming UI message history to model messages, runs
    `streamText` with every calendar + RAG tool attached and a 5-step tool-calling budget, and
    persists the exchange once the stream finishes.
  - `chat.controller.ts` exposes `POST /chat/stream`, piping the AI SDK's UI message stream
    directly into the Express response (SSE) and returning the chat id via an `X-Chat-Id`
    header.
- **`common/`** — `google-provider.ts`, a small shared factory for the authenticated Gemini
  provider instance, used by both the chat model and the embedding model.

## Frontend (`apps/web`)

- **`app/page.tsx`** — the chat UI. Uses `useChat` with a `DefaultChatTransport` pointed at the
  API's `/chat/stream`. Renders text parts as they stream in and tool-call parts as status
  badges (`preparing → running → done/error`), including the raw tool output for transparency.
- **`app/documents/page.tsx`** — a form to add a note (title, content, source type) that POSTs
  directly to `/rag/documents` and shows the resulting chunk count on success.
- **`app/layout.tsx`** — minimal nav between the two pages.
- **`lib/api-client.ts`** — resolves the API base URL from `NEXT_PUBLIC_API_URL`.

The frontend calls the API's cross-origin (`localhost:3000` → `localhost:3001` in development);
CORS on the API is scoped to `WEB_APP_URL`.

## Database schema

```
users            — one row per connected Google account; encrypted OAuth tokens
chats            — a conversation
chat_messages    — every user/assistant/tool message in a chat, stored as jsonb
documents        — a note/upload/url source document
document_chunks  — chunked text + embedding (vector(768), HNSW cosine index)
```

## Running it locally

1. **Start Postgres:**
   ```bash
   docker compose up -d
   ```
2. **Install dependencies:**
   ```bash
   pnpm install
   ```
3. **Configure environment:** copy `apps/api/.env.example` to `apps/api/.env` and
   `apps/web/.env.example` to `apps/web/.env.local`, then fill in:
   - `GOOGLE_GENERATIVE_AI_API_KEY` — from [Google AI Studio](https://aistudio.google.com/apikey)
   - `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` — from a Google Cloud OAuth client
     (Web application, redirect URI `http://localhost:3001/auth/google/callback`), with the
     Calendar API enabled on the project
   - `JWT_SECRET` / `TOKEN_ENCRYPTION_KEY` — any random 32-byte hex strings
4. **Run the initial migration:**
   ```bash
   pnpm --filter api db:migrate
   ```
5. **Start both apps:**
   ```bash
   pnpm dev:api   # Nest.js on :3001
   pnpm dev:web   # Next.js on :3000
   ```
6. **Connect Google Calendar:** open `http://localhost:3001/auth/google` once and grant access.
7. Open `http://localhost:3000` and start chatting.

### Safety note

While developing/testing calendar write operations against a real personal calendar, set
`CALENDAR_SAFE_DATE=YYYY-MM-DD` in `apps/api/.env` — `createCalendarEvent`/`deleteCalendarEvent`
will refuse to touch any event dated differently. Remove the variable to lift the restriction.
