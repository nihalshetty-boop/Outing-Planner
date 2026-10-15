# Outing Planner

**When2meet answers "when are we free?" This answers "when *and where*?"**

Planning a dinner or game night in a group chat falls apart. Availability, venue ideas and votes get mixed together, and nobody knows what was decided. Here the host proposes a few times and builds the trip out of ordered stops — bookstore, then ramen, then the park — each with its own venue options, and shares a link. Friends enter their name (no sign-up), click the times they're free once for the whole trip, and upvote a venue at every stop. Everyone watches a live heatmap and vote tallies, and the host locks in one time plus a place for each stop.

## Run it

```bash
cp server/.env.example server/.env
npm install
npm run db:setup    # runs the SQLite migration and seeds a demo outing
npm run dev         # API on :4000, React on :5173
```

- Guest view: http://localhost:5173/o/demo
- Host view: http://localhost:5173/o/demo?host=demo-host
- `npm test` runs the consensus unit tests. `npm run typecheck` checks both packages.
- Optional: set `GOOGLE_PLACES_API_KEY` in `server/.env` (Places API (New) enabled) for venue autocomplete with photos, ratings and price. Without a key the UI falls back to manual entry.
- Optional: also set `GEMINI_API_KEY` for **✨ Ideas**: a drawer on each stop that asks Gemini for 3 more places ("show me more ramen places which are vegan friendly in downtown SF") and suggests them to the group. It needs the Places key too, since every idea is checked in Places. `GEMINI_MODEL` defaults to `gemini-3.8-flash`.

Open the host link and the guest link in two windows, enter a different name in each, and mark times or venues. The heatmap and vote counts stay in sync. Locking the outing in from the host link makes the guest view read-only.

## Architecture

```
React (Vite, TanStack Query) ──HTTP──▶ Express API ──Prisma──▶ SQLite
        ▲                                     │
        └──────── Socket.IO "outing:updated" ◀┘  (room per outing)
```

| Path | What it is |
|---|---|
| [server/prisma/schema.prisma](server/prisma/schema.prisma) | Outing → TimeSlots, Stops (ordered legs of the trip) → Venues; Outing → Participants. Two join tables: Availability and VenueVote |
| [server/src/routes/outings.ts](server/src/routes/outings.ts) | REST endpoints: create, get, save response, add a time, add/reorder a stop, add a venue to a stop, finalize |
| [server/src/services/consensus.ts](server/src/services/consensus.ts) | Pure functions that pick the trip's leading time and each stop's leading venue (unit tested) |
| [server/src/services/outingView.ts](server/src/services/outingView.ts) | Loads one outing as the single DTO the UI needs, with the time leader and each stop's venue leader |
| [server/src/realtime.ts](server/src/realtime.ts) | Socket.IO rooms and broadcast |
| [server/src/routes/places.ts](server/src/routes/places.ts) | Google Places proxy (calls live in `services/places.ts`) |
| [server/src/routes/ideas.ts](server/src/routes/ideas.ts) | Gemini ideas: asks Gemini for 3 places, checks each in Places (`services/gemini.ts`, `services/ideas.ts`) |
| [client/src/components/IdeasDrawer.tsx](client/src/components/IdeasDrawer.tsx) | The "✨ Ideas" drawer: one text box per stop, results with Suggest |
| [shared/types.ts](shared/types.ts) | DTO types shared by API and client |
| [client/src/queries.ts](client/src/queries.ts) | Query and mutation hooks: optimistic saves, serialized per outing |
| [client/src/socket.ts](client/src/socket.ts) | Joins the room and writes pushes into the query cache |
| [client/src/components/WhenSection.tsx](client/src/components/WhenSection.tsx) | The trip's one availability heatmap, plus "+ Add a time" |
| [client/src/components/StopSection.tsx](client/src/components/StopSection.tsx) | One stop's venue list, with up/down reorder controls |
| [client/src/components/AvailabilityHeatmap.tsx](client/src/components/AvailabilityHeatmap.tsx) | Day × time grid, shaded by the share of people available |

### API

| Method | Path | Notes |
|---|---|---|
| POST | `/api/outings` | Body has `slots` for the whole trip and `stops: [{name, venues}]`. Returns `{ outing, hostToken }`. The token is stored in localStorage. |
| GET | `/api/outings/:id` | Full view, including the trip's `slotLeader` and each stop's venue `leader` |
| PUT | `/api/outings/:id/participants/:name/response` | `{ slotIds, venueIds }` replaces the participant's whole selection, venue ids spanning any of the outing's stops in one call |
| POST | `/api/outings/:id/stops` | Anyone can add a new stop while voting is open, same openness as suggesting a venue |
| POST | `/api/outings/:id/slots` | Anyone can add a time option for the whole trip while voting is open |
| POST | `/api/outings/:id/stops/:stopId/venues` | Guests can suggest a venue for an existing stop while voting is open |
| POST | `/api/outings/:id/stops/:stopId/reorder` | `{ direction: 'up' \| 'down' }` swaps this stop with its neighbor |
| POST | `/api/outings/:id/finalize` | Body `{ slotId, choices: [{stopId, venueId}] }`: one time for the trip and an entry for every stop. `venueId` is null only for a stop with no venues ("place not decided"). Needs the `X-Host-Token` header. Returns 400 if a stop is missing or needs a venue, 403 without the header, 409 if already finalized. |
| GET | `/api/outings/:id/calendar.ics` | The locked-in plan as a calendar event (`text/calendar`). Returns 409 until the outing is locked in. |
| GET | `/api/places/status`, `/autocomplete?q=`, `/details/:placeId` | Google Places proxy |
| GET | `/api/ideas/status` | `{ enabled }`: true when both the Gemini and Places keys are set |
| POST | `/api/ideas` | `{ stopName, nearby, query, exclude, excludePlaceIds }` → up to 3 places (same shape as Places details). Stateless, so it works in the create form too. Limited to 10 requests per 10 minutes per IP (429). |
