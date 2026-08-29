# API Reference

Base URL: `http://localhost:3000`

All `/api/*` endpoints except `/api/health` require the API key header.
Set `API_KEY` in `.env` and send it as:

```bash
KEY=$(sed -n 's/^API_KEY=//p' .env)
```

---

## `POST /api/send` — send one message

Enqueues a single WhatsApp message and responds immediately. The actual send
happens asynchronously via the rate-limited queue (2-6s randomized delay).

### Request

```bash
curl -X POST http://localhost:3000/api/send \
  -H "X-API-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{"to": "94771234567", "message": "Hello from whatsapp-api!"}'
```

| Field | Type | Description |
| --- | --- | --- |
| `to` | string | Phone number with country code, e.g. `94771234567` (Sri Lanka) or `+14155552671` (US). Must match `/^\+?\d{8,15}$/`. |
| `message` | string | The message text to send (non-empty). |

### Response — `202 Accepted`

```json
{"id": "3f2c6a1e-...", "status": "queued"}
```

### Errors

| Status | Body |
| --- | --- |
| `400` | `{"error": "\"to\" must be a phone number with country code (e.g. 94771234567 or +94771234567)"}` |
| `400` | `{"error": "\"message\" is required and must be a non-empty string"}` |
| `401` | missing / invalid / revoked API key |

---

## `POST /api/send-bulk` — send a batch

Enqueues up to 100 messages in one request. All messages share a `batch_id`;
the queue sends them serially, spaced 2-6 seconds apart.

### Request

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

| Field | Type | Description |
| --- | --- | --- |
| `messages` | array | 1-100 items, each `{ to, message }` with the same rules as `/api/send`. |

### Response — `202 Accepted`

```json
{"batchId": "5a1c9f2e-...", "messageIds": ["3f2c6a1e-...", "9b01...", "d7e4..."]}
```

### Errors

| Status | Body |
| --- | --- |
| `400` | `{"error": "\"messages\" must not be empty"}` |
| `400` | `{"error": "\"messages\" must not exceed 100 items"}` |
| `400` | `{"error": "Each message must have a valid \"to\" (phone with country code) and non-empty \"message\""}` |
| `401` | missing / invalid / revoked API key |

---

## `GET /api/messages/:id` — get one message

Returns the full row for a single message, including status and timestamps.

```bash
curl -H "X-API-Key: $KEY" http://localhost:3000/api/messages/3f2c6a1e-...
```

### Response — `200 OK`

```json
{"message": {"id": "3f2c6a1e-...", "apiKeyId": "...", "toNumber": "94771234567", "body": "Hello from whatsapp-api!", "status": "sent", "error": null, "batchId": null, "createdAt": "2026-08-29T15:17:07.447Z", "sentAt": "2026-08-29T15:17:12.123Z"}}
```

| Field | Description |
| --- | --- |
| `status` | `queued` \| `sent` \| `failed` \| `delivered` |
| `error` | Failure reason when `status` is `failed`, else `null` |
| `createdAt` / `sentAt` | ISO 8601 timestamps; `sentAt` is `null` until sent |

### Errors

| Status | Body |
| --- | --- |
| `404` | `{"error": "Message not found"}` |
| `401` | missing / invalid / revoked API key |

---

## `GET /api/messages?batchId=...` — get a batch

Returns every message belonging to one batch, with their current statuses.

```bash
curl -H "X-API-Key: $KEY" "http://localhost:3000/api/messages?batchId=5a1c9f2e-..."
```

### Response — `200 OK`

```json
{"batchId": "5a1c9f2e-...", "count": 3, "messages": ["...rows..."]}
```

### Errors

| Status | Body |
| --- | --- |
| `400` | `{"error": "\"batchId\" query parameter is required"}` |
| `401` | missing / invalid / revoked API key |

---

## `GET /api/status` — server + queue status

```bash
curl -H "X-API-Key: $KEY" http://localhost:3000/api/status
```

### Response — `200 OK`

```json
{"status": "ok", "whatsapp": {"connected": true, "connection": "connected"}, "queueDepth": 0, "uptime": 11.03}
```

---

## `GET /api/health` — liveness check (no API key)

```bash
curl http://localhost:3000/api/health
```

### Response — `200 OK`

```json
{"status": "ok", "whatsapp": "connected"}
```

---

## Status values

| Status | Meaning |
| --- | --- |
| `queued` | Inserted into the DB, waiting in the outbound queue |
| `sent` | Sent to WhatsApp (at protocol level), `sentAt` set |
| `failed` | Send failed after 1 retry; reason saved in `error` |
| `delivered` | Reserved for delivery confirmations |
