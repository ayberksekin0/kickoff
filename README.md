# Kickoff ⚽

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

A lineup builder for casual 5 to 8-a-side football. Open the site, tap a position on the pitch, type a name. No sign-up.

**[Open the live app](https://kickoff-xywr.onrender.com)** (the first visit after a break takes about a minute, because the free server sleeps)

![Two teams laid out on the pitch with player ratings and team averages](docs/pitch.jpg)

## Features

- **Everything happens on the pitch:** tap a position to set the player's name, rating (1–10) and an optional photo or GIF
- **Team averages** update as you go
- **Striped kits:** pick one of 12 colour combinations for each team; players without a photo wear their team's shirt
- **5 to 8 players per team** with a bench: change the size any time, and spare players move to the bench or back onto the pitch
- **Every two- and three-line formation** for the chosen size (15 of them for 7-a-side), each with fixed positions
- **Player cards:** a collectible-style card with overall score, nickname and six stats, worked out from the rating or set by hand
- **Share as an image:** one tap turns the lineup, or a single player card, into a picture for the group chat
- **Rearrange:** drag a player with the mouse, or use "Yerini değiştir" on a phone; players swap if the spot is taken
- **Balance:** one button splits the players into two teams with the closest possible averages
- **Made for weekly games:** players you typed once are suggested next time, and last week's lineup can be copied
- **Share a link:** anyone with the link sees the lineup live and can make their own copy, but only the creator can change it

## Tech stack

| Part | Choice |
|---|---|
| Frontend | React, React Router, Vite |
| Backend | Node.js, Express 5, Zod, Sharp, ws |
| Database | PostgreSQL, Prisma |
| Quality | Vitest, Supertest, GitHub Actions, Docker |

The reasoning behind the design is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (Turkish),
and the development journal is in [docs/LEARNING.md](docs/LEARNING.md).

## Run locally

Requires Node.js 22.18 or newer. PostgreSQL does not need to be installed: `npm run db` runs a real one from an npm package.

First-time setup, in `backend/`:

```bash
npm install
cp .env.example .env
```

Then use three terminals:

| Terminal | Folder | Command |
|---|---|---|
| 1 | `backend` | `npm run db` |
| 2 | `backend` | `npm run db:deploy && npm run dev` |
| 3 | `frontend` | `npm install && npm run dev` |

Open http://localhost:5173.

Run the tests with `npm test` in `backend/`. They use their own temporary database.

To run the production image instead:

```bash
docker compose up --build
```

## Deploy

The server runs on [Render](https://render.com) and the database on [Neon](https://neon.com). Both have a free plan.

1. **Neon:** create a project in the Frankfurt region, open **Connect**, turn **Connection pooling** off and copy the connection string.
2. **Render:** choose New → Blueprint, select this repository and paste the string as `DATABASE_URL`. [render.yaml](render.yaml) sets up the rest.

Migrations run on every start, and each push to `main` deploys a new version.
Any other host that runs a Dockerfile works too; set `DATABASE_URL` and `TRUST_PROXY` (the number of proxies in front of the app).

Render's free plan sleeps after 15 minutes without traffic, so the first visit after a break takes about a minute.

`TRUST_PROXY` is 3 on Render, confirmed on the live site. On another host, the `pk` value in the `RateLimit-Policy` response header is
a hash of the visitor's address as the server sees it. It should differ between two networks and stay the same when a request
sends a made-up `X-Forwarded-For` header.

## Known limits

- Edit rights belong to the browser that created the lineup. Clearing cookies loses them; the shared link still works and can be copied.
- Lineups, names and photos are visible to anyone who has the link.
- Live updates stay inside one server process. Running several instances needs a shared channel such as Redis.
- Photos are stored in PostgreSQL. That survives redeploys, but object storage fits better at larger scale.
