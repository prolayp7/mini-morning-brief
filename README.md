# Mini Morning Brief

A Next.js and TypeScript interface for reviewing end-of-day stock facts and rule-based flags for a personal watchlist. The UI reads instruments, watchlists, and calculated briefs from the NestJS API.

## Run locally

Requires Node.js 20.9 or later and a configured PostgreSQL database for the API.

Start the API from `../mini-morning-brief-api` first:

```bash
npm install
npm run start:dev
```

The API listens on port 3000 by default. In the frontend project, set `MMB_API_URL` if the API uses a different address; for example, add `MMB_API_URL=http://localhost:3000` to `.env.local`.

Then start the UI:

```bash
npm install
npm run dev
```

If the API already uses port 3000, Next.js will choose another available port for the UI.

## Checks

```bash
npm test
npm run lint
npm run build
```

## API behavior

- The brief opens on the latest date available for the selected watchlist. Use the date field to request another date.
- The UI loads instruments and watchlists through same-origin Next.js API routes, which proxy to the NestJS API.
- Adding or removing an instrument replaces the selected watchlist's memberships through `PATCH /watchlist/:id/instruments`.
- The brief uses the API's calculated facts, flags, and ordering. The API also reports “Not enough history” and no flags when there are fewer than 21 trading rows including the brief date.
- API failures are shown in the UI; changes to watchlist membership are persisted by the backend.
- The interface reports facts and rule-based flags only. It does not provide recommendations, targets, or forecasts.
