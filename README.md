# whatsapp-api

HTTP API for sending WhatsApp messages, built with Node.js + TypeScript on top of
[@whiskeysockets/baileys](https://github.com/whiskeysockets/Baileys).

## Features

- Send single and bulk WhatsApp messages via a simple HTTP API
- Serial, rate-limited outbound queue (randomized 2-6s delay between sends)
- API key auth (`X-API-Key` header) on all `/api/*` routes except `/api/health`
- Persistent WhatsApp session — restarts reconnect without re-scanning
- SQLite storage of messages, statuses, and API keys

## Requirements

- Node.js >= 18
- npm

## Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` and set at least `API_KEY` to any value you choose. Every `/api/*`
request (except `/api/health`) must send it in the `X-API-Key` header.

## Running & linking WhatsApp

```bash
npm run dev    # dev mode with auto-restart (ts-node-dev)
npm run build  # compile TypeScript to dist/
npm start      # run the compiled build (uses dist/)
```

On **first** start the server prints a QR code in the terminal:

1. Open WhatsApp on your phone → **Settings → Linked Devices → Link a Device**
2. Scan the QR code printed by the server
3. The terminal logs `[whatsapp] Connected to WhatsApp`

The session is persisted in `SESSION_PATH` (default `./data/session`), so later
restarts reconnect automatically without re-scanning. You can also open
`http://localhost:3000/qr` in a browser to get the QR as a PNG image.

> ⚠️ **Deleting the `data/session` folder (or whatever `SESSION_PATH` points at)
> logs the device out of WhatsApp — you must scan a fresh QR code the next
> time you start the server.**

## Data storage

| Data | Location |
| --- | --- |
| WhatsApp session | `./data/session/` (default `SESSION_PATH`) |
| SQLite database (messages, API keys) | `./data/whatsapp.db` (default `DB_PATH`) |

Both are created automatically on first run and are gitignored.

## API

See [API.md](API.md) for the full endpoint reference (send, send-bulk,
message lookup, status, health) with curl examples and error codes.

## Environment variables

| Variable | Description |
| --- | --- |
| `API_KEY` | API key required by `/api/*` endpoints (except `/api/health`) |
| `PORT` | HTTP port (default 3000) |
| `DB_PATH` | Path to the SQLite database file (default `./data/whatsapp.db`) |
| `SESSION_PATH` | Directory where the WhatsApp session is persisted (default `./data/session`) |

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
