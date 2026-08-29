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

All `/api/*` endpoints except `/api/health` require the API key header:

```bash
KEY=$(sed -n 's/^API_KEY=//p' .env)
```

### Send one message — `POST /api/send`

```bash
curl -X POST http://localhost:3000/api/send \
  -H "X-API-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{"to": "94771234567", "message": "Hello from whatsapp-api!"}'
```

Response (`202 Accepted`) — the send happens asynchronously:

```json
{"id": "3f2c6a1e-...", "status": "queued"}
```

`to` must be a phone number with country code, e.g. `94771234567` (Sri Lanka)
or `+14155552671` (US).

### Send a batch — `POST /api/send-bulk`

```bash
curl -X POST http://localhost:3000/api/send-bulk \
  -H "X-API-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{"messages": [
    {"to": "94771234567", "message": "msg 1"},
    {"to": "94771234568", "message": "msg 2"},
    {"to": "94771234569", "message": "msg 3"}
  ]}'
```

Response (`202 Accepted`):

```json
{"batchId": "5a1c9f2e-...", "messageIds": ["3f2c6a1e-...", "9b01...", "d7e4..."]}
```

Up to 100 messages per batch. All share the same `batchId`; the queue sends
them one at a time, spaced 2-6 seconds apart.

### Track messages

```bash
# One message by id
curl -H "X-API-Key: $KEY" http://localhost:3000/api/messages/3f2c6a1e-...

# All messages in a batch
curl -H "X-API-Key: $KEY" "http://localhost:3000/api/messages?batchId=5a1c9f2e-..."

# Connection status + queue depth
curl -H "X-API-Key: $KEY" http://localhost:3000/api/status
```

### Health check (no API key)

```bash
curl http://localhost:3000/api/health
```

Response: `{"status": "ok", "whatsapp": "connected"}`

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
