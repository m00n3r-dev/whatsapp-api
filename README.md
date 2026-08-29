# whatsapp-api

HTTP API for sending WhatsApp messages, built with Node.js + TypeScript on top of
[@whiskeysockets/baileys](https://github.com/whiskeysockets/Baileys).

> Scaffold stage: the project boots but no endpoints are implemented yet.

## Requirements

- Node.js >= 18
- npm

## Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` and set at least `API_KEY` (used to protect the API) and `PORT`.

## Running

```bash
npm run dev    # dev mode with auto-restart (ts-node-dev)
npm run build  # compile TypeScript to dist/
npm start      # run the compiled build
```

The server logs a "listening" line once it is up.

## Environment variables

| Variable | Description |
| --- | --- |
| `API_KEY` | API key required by `/api/*` endpoints |
| `PORT` | HTTP port (default 3000) |
| `DB_PATH` | Path to the SQLite database file |
| `SESSION_PATH` | Directory where the WhatsApp session is persisted |

## Project structure

```
src/
  whatsapp/        Baileys connection + auth state persistence
  queue/           outbound message queue (p-queue)
  api/middleware/  API key auth middleware
  api/routes/      send / send-bulk / status / health routes
  db/              SQLite schema + client
  server.ts        entry point
```

More detail to come in later steps.
