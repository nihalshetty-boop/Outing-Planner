> This document serves as the complete design and technical documentation for the project.

# Design Goals

## Why this problem?

Planning a dinner or game night in a group chat falls apart. Availability, venue ideas, and votes get mixed together in one scrolling thread, and nobody can tell what was actually decided.

While group chats are designed for open-ended conversation, they fail at driving consensus. Suggestions for different restaurants and times get buried under dozens of unrelated messages, forcing someone to scroll back endlessly or ask, "What did we decide?" Furthermore, tools like When2meet answer "when are we free?" but say nothing about where—and real outings are rarely just a single place: it's a bookstore, then ramen, then a park.

**Outing Planner** answers "when and where?" by unifying time scheduling with venue selection into a single, structured decision-making workflow.

The host proposes a few times and builds the trip out of ordered stops, each with its own venue options, and shares one link. Friends type their name (no sign-up friction), click the times they're free once for the whole trip, and upvote a venue at every stop. Guests can even propose alternative venues or time slots on the fly if they want to suggest something else, turning the app into a collaborative planning hub.

Everyone watches the group converge live via real-time WebSocket updates, and the host locks in one time plus a winning place for each stop. Once finalized, attendees can export the itinerary directly to Google Maps or Apple Maps via lightweight deep links, or save the event straight to their personal calendar.

This project is designed as a lightweight group-decision tool, not a social network, not a calendar app, and not a booking platform.

The design goals below guided every product, UX, and technical decision.

## Design Goals

- **Zero friction for guests**  
Opening a link and typing a name is the entire onboarding. No accounts, no passwords, no app install.
- **Availability and place are planned together**  
Time and venue live on one page and in one flow. The trip shares a single set of time options, and each stop has its own venue vote.
- **The group sees consensus form**  
A live availability heatmap and vote tallies make agreement visible without anyone having to count messages. Updates from friends appear without a refresh.
- **The host decides, the group informs**  
The app highlights a leading time and a leading venue per stop, but the host makes the final call. Locking the plan in makes it read-only so the decision sticks.
- **AI stays optional and honest**  
Gemini can suggest venues, but every suggestion is verified against Google Places before it is shown.
- **Mobile-first**  
Most group chats live on phones, so the link has to work well on a small screen.

---



# Design System

The interface uses a **"transit map" design language**: signage-style ink on off-white, where each stop is a colored transit line with a numbered roundel and data reads like a departure board. The metaphor fits the product, since an outing is literally a route with ordered stops.

## Typography



### Fonts

- **Interface and content**: Space Grotesk (sans-serif)  
Used for headings, body text, buttons, and venue names. A geometric grotesque with the confident, legible feel of wayfinding signage.
- **Data and labels**: Space Mono (monospace)  
Used for small uppercase labels, times, counts, and vote tallies. The monospace face gives numbers a departure-board look and keeps columns aligned.

**Why these fonts?**

- The two faces share a family feel, so the pairing reads as one system
- Monospace for numbers makes tallies and times scannable at a glance
- Heavy weights and tight letter-spacing on headings echo transit signage



## Colors



### Core Palette

- **Background**: `#F4F3EE` - Warm off-white page color  
Feels like printed transit paper and avoids the harshness of pure white.
- **Surface**: `#FFFFFF` - Cards and panels  
Lifts content off the background with a bold ink outline and a hard offset shadow.
- **Ink**: `#111111` - Text, borders, and primary actions  
Near-black rather than pure black, used for anything actionable or final.
- **Muted**: `#5E5E5A` - Secondary text  
Labels, hints, and metadata that shouldn't compete with primary content.
- **Rule**: `#DAD8D0` - Subtle dividers
- **Signal**: `#FFD100` - "Leading" highlight (yellow)
- **Go**: `#00A86B` - Availability (green)
- **Danger**: `#D7261E` - Errors (red)



### Line Colors (one per stop)

`#FF5A1F` orange, `#1F6FEB` blue, `#8E44EC` purple, `#E5007E` magenta, `#00A3AD` teal, `#A0522D` brown.

**Color = meaning**

- A **line color** identifies a stop, so a stop keeps its color wherever it appears
- **Green** always means availability
- **Yellow** always means "currently leading"
- **Ink** always means an action or a final decision

**Design principles applied:**

- Color is never decorative; each hue carries one meaning
- Hard 2px ink strokes and offset shadows give a printed, signage feel
- A route gutter on the left of each stop card places numbered roundels on a vertical track, visually connecting the stops in order
- Motion is disabled for users who prefer reduced motion

---



# Screen List & Information Architecture

The app intentionally has **two screens**. Everything else happens inline, so no one gets lost.

## 1. Create Outing (`/`)

**Contains**

- Title and optional description
- Time options for the whole trip
- Ordered stops, each with an initial set of venue options
- Venue search with Google Places autocomplete (manual entry as a fallback)
- "✨ Ideas" drawer for AI venue suggestions on each stop

**Why this screen exists**

- The host sets up the whole trip in one pass and gets back a shareable link.
- Stops and venues can be added now or left for the group to suggest later.

**Result**

- The host receives a guest link and a private host link. The host token is stored in the browser.

---



## 2. Outing Page (`/o/:id`)

**Contains**

- Name gate (first visit only)
- **When** section: one availability heatmap for the whole trip, plus "+ Add a time"
- **Stop sections**: one per stop, each with its venue list, vote buttons, "suggest a venue", and up/down reorder controls
- Live leading time and leading venue per stop
- Host-only finalize controls
- Locked-in plan view with a calendar download and Google Maps links

**Why this is one screen**

- Guests answer two questions, "when am I free?" and "where do I want to go?", and both fit in a single scroll.
- Seeing everyone else's responses next to your own is what drives people to finish.

**Interaction Design**

- Click a cell to toggle availability, click a venue to toggle your upvote
- Selections save instantly and optimistically; there is no Save button
- Anyone can add a time, a stop, or a venue while voting is open
- Once finalized, the page becomes read-only for guests

---



# User Flow Design



## Host Flow

Open Create page
→ Name the outing
→ Add time options
→ Add stops and venues (search, or ask ✨ Ideas)
→ Create
→ Share the guest link
→ Watch votes arrive
→ Pick a time and a venue for every stop
→ Lock in
→ Download the `.ics` and share

## Guest Flow

Open link
→ Enter name
→ Click the times you're free
→ Upvote venues at each stop
→ (Optionally) suggest a venue or add a time
→ See the final plan once the host locks it in

---



## Why There Is No Sign-Up

- Accounts add the exact friction the product exists to remove.
- A name is enough to attribute a response inside one outing.



## Why Time Is Chosen Once for the Whole Trip

- The stops in a trip happen back to back, so one time selection answers availability for all of them.
- Asking per-stop availability would multiply the clicks and create conflicting answers.
- Each stop only varies in the thing the group actually disagrees about: the place.



## Why the Host Finalizes

- A computed winner can hide a close call or a tie that the host wants to resolve.
- The leader is shown as a recommendation, with ties broken by the earliest time or the first-suggested venue.
- A stop with no venues can be finalized as "place not decided" instead of blocking the plan.

---



# Technical Architecture



## System Overview

```
React (Vite, TanStack Query) ──HTTP──▶ Express API ──Prisma──▶ SQLite
        ▲                                     │
        └──────── Socket.IO "outing:updated" ◀┘  (room per outing)
```

The app is an npm workspace monorepo with three parts:

- `client/` - React single-page app
- `server/` - Express API, Socket.IO, Prisma
- `shared/` - Type-only DTOs used by both sides, so the API contract is checked at compile time



## Realtime Updates

Each outing has its own Socket.IO room (`outing:<id>`). Whenever a response, time, stop, venue, or finalize action changes the outing, the server loads the fresh aggregate and broadcasts it to everyone in the room. The client that made the change already has the data from its HTTP response, so it is excluded from the broadcast.

On the client, `socket.ts` writes each push straight into the TanStack Query cache, so the heatmap and tallies update without refetching.

## Optimistic, Serialized Saves

A participant's whole selection (`slotIds` and `venueIds`) is saved as one replace-all request.

- The UI updates immediately (optimistic mutation).
- Saves for one outing run **serially** (mutation scope), so rapid clicks can't arrive out of order.
- Only the last queued save writes the server snapshot back into the cache. Earlier ones would briefly undo clicks that are still queued.
- On error the outing is re-fetched to restore the true state.



## Consensus Logic

`services/consensus.ts` holds pure, unit-tested functions:

- `computeSlotLeader` - the time with the most available people; ties go to the earliest slot.
- `computeVenueLeader` - one stop's most-upvoted venue; ties go to the venue suggested first.
- Both return a null id when nobody has voted, so nothing is "leading" until a real signal exists.



## Identity Without Accounts

Two lightweight tokens replace accounts:

- **Host token**: generated when the outing is created, shown only to the creator, stored in `localStorage`, and required (`X-Host-Token`) to finalize.
- **Participant secret**: issued the first time a name is claimed in an outing, stored in the claimer's browser, and required (`X-Participant-Secret`) on every later save under that name. This stops someone else from overwriting a friend's votes by typing their name.



## Tech Stack



### Frontend

- **React 18** with **TypeScript 5**
  - **Why**: Familiar, strongly typed, excellent ecosystem + Project Requirement
- **Vite 5**
  - **Why**: Instant dev server and fast builds for a single-page app
- **TanStack Query 5**
  - **Why**: Cache, optimistic updates, and mutation scoping for the save queue
- **React Router 6**
  - **Why**: Two simple routes
- **socket.io-client**
  - **Why**: Realtime push with automatic reconnection
- **Plain CSS with design tokens**
  - **Why**: One stylesheet driven by CSS variables is enough for a two-screen app and keeps the transit-map language consistent



### Backend

- **Node.js + Express 5**
  - **Why**: Minimal and well understood for a small REST surface + Project Requirement
- **Socket.IO**
  - **Why**: Rooms map neatly onto outings
- **Prisma 6 + SQLite**
  - **Why**: Zero-setup local database, typed queries, versioned migrations
- **Zod**
  - **Why**: Runtime validation of every request body and of Gemini's output
- **Vitest**
  - **Why**: Fast unit tests for the consensus, calendar, ideas, and rate-limit logic



### External Services (both optional)

- **Google Places API (New)**
  - Venue autocomplete with photos, ratings, price level, and map links
  - Without a key, the UI falls back to manual venue entry
- **Google Gemini**
  - Powers "✨ Ideas" venue suggestions
  - Model defaults to `gemini-3.8-flash` and is configurable via `GEMINI_MODEL`

---



## Data Model



### Entities

```
Outing ──< TimeSlot
Outing ──< Stop ──< Venue
Outing ──< Participant
Participant >──< TimeSlot   (Availability)
Participant >──< Venue      (VenueVote)
```



#### `Outing`

```typescript
{
  id: string;
  title: string;
  description?: string;
  status: "OPEN" | "FINALIZED";
  hostToken: string;
  finalSlotId?: string;
  createdAt: DateTime;
}
```



#### `Stop`

```typescript
{
  id: string;
  outingId: string;
  name: string;
  order: number;
  finalVenueId?: string;   // null after finalizing = "place not decided"
  createdAt: DateTime;
}
```



#### `TimeSlot`

```typescript
{ id: string; outingId: string; startsAt: DateTime; endsAt: DateTime; }
```



#### `Venue`

```typescript
{
  id: string;
  stopId: string;
  name: string;
  address?: string;
  placeId?: string;
  photoUrl?: string;
  rating?: number;
  priceLevel?: number;     // 0 (free) to 4 (very expensive)
  url?: string;
  createdAt: DateTime;
}
```



#### `Participant`

```typescript
{
  id: string;
  outingId: string;
  name: string;            // unique within an outing
  secret?: string;         // claims the name for one browser
  createdAt: DateTime;
}
```



#### `Availability` and `VenueVote`

Join tables with composite primary keys `(participantId, slotId)` and `(participantId, venueId)`.

**Why this structure?**

- Time slots belong to the **outing**, not to a stop, because the trip happens at one time.
- Composite primary keys make duplicate votes impossible at the database level.
- Cascading deletes keep the database clean when an outing is removed.
- A participant is unique per outing by name, with no global user table.
- Stops are ordered with an explicit `order` column, which the reorder endpoint swaps.

---



## API Routes



### Outings


| Method | Path                                           | Purpose                                                                                       |
| ------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| POST   | `/api/outings`                                 | Create an outing with `slots` and `stops: [{name, venues}]`. Returns `{ outing, hostToken }`. |
| GET    | `/api/outings/:id`                             | Full outing view, including the time leader and each stop's venue leader.                     |
| PUT    | `/api/outings/:id/participants/:name/response` | Replace a participant's whole selection `{ slotIds, venueIds }` in one call.                  |
| POST   | `/api/outings/:id/slots`                       | Add a time option while voting is open.                                                       |
| POST   | `/api/outings/:id/stops`                       | Add a stop while voting is open.                                                              |
| POST   | `/api/outings/:id/stops/:stopId/venues`        | Suggest a venue for a stop while voting is open.                                              |
| POST   | `/api/outings/:id/stops/:stopId/reorder`       | Swap a stop with its neighbor (`up` or `down`).                                               |
| POST   | `/api/outings/:id/finalize`                    | Host only. Body `{ slotId, choices: [{stopId, venueId}] }`.                                   |
| GET    | `/api/outings/:id/calendar.ics`                | The locked-in plan as a calendar event.                                                       |


**Finalize behavior**

- Requires the `X-Host-Token` header (`403` otherwise)
- Returns `400` if a stop is missing from `choices` or needs a venue
- Returns `409` if the outing is already finalized
- `venueId` may be null only for a stop with no venues



### Places


| Method | Path                           | Purpose                                   |
| ------ | ------------------------------ | ----------------------------------------- |
| GET    | `/api/places/status`           | Whether a Places key is configured        |
| GET    | `/api/places/autocomplete?q=`  | Search suggestions                        |
| GET    | `/api/places/details/:placeId` | Name, address, photo, rating, price, link |


The server proxies Google Places so the API key never reaches the browser.

### Ideas (Gemini)


| Method | Path                | Purpose                                                           |
| ------ | ------------------- | ----------------------------------------------------------------- |
| GET    | `/api/ideas/status` | `{ enabled }`, true only when both Gemini and Places keys are set |
| POST   | `/api/ideas`        | Returns up to 3 verified places for a stop                        |


**Input**: `{ stopName, nearby, query, exclude, excludePlaceIds }`  
**Output**: up to three places in the same shape as Places details.

**Features**

- Stateless, so it also works in the Create form before an outing exists
- Limited to 10 requests per 10 minutes per IP (`429` beyond that)



### Health

`GET /api/health` returns `{ ok: true }`.

---



## AI Ideas Pipeline

A request such as "show me more ramen places which are vegan friendly in downtown SF" flows through four steps:

1. **Prompt build** - Fixed context (stop name, nearby venues, exclusions) comes first. The user's text sits in its own labelled `Request:` section at the end so it reads as a request, not as instructions.
2. **Gemini call** - A system instruction asks for exactly three real, currently operating places and tells the model to ignore conflicting instructions in the request. Output is constrained with a JSON response schema (`name`, `area`).
3. **Validation** - Gemini's response is parsed with Zod; anything off-shape returns a `502` with a friendly message rather than bad data.
4. **Verification in Places** - Each named place is searched in Google Places. Because text search always returns a best guess, even for names that don't exist, a result only counts if it shares at least half of the requested name's *distinctive* words (generic words like "restaurant", "ramen", "park" are ignored). Duplicates and already-suggested places are removed.

**Why this design?**

- Language models can invent plausible venues. Verifying against Places means every suggestion is a real place with a real address, photo, and map link.
- Prompt-injection hardening limits what pasted or hostile text can make the model do.
- Rate limiting protects the API quota without requiring accounts.

---



## Calendar Export

Once an outing is locked in, `calendar.ics` produces a single event:

- **Time**: the chosen slot
- **Location**: the first decided venue
- **Description**: the outing description, the numbered list of stops with places and links, and a link back to the plan

The generator follows RFC 5545: text is escaped, lines are folded at 75 octets (counted in bytes, so multi-byte characters never split), and timestamps are UTC. The endpoint returns `409` until the outing is finalized.

---



## Environment Variables

All configuration lives in `server/.env` (copy from `server/.env.example`). The client has no secrets.

```env
DATABASE_URL="file:./dev.db"
PORT=4000
# Where people open the app; used for the plan link inside calendar files
APP_URL=http://localhost:5173

# Optional: venue autocomplete with photos, ratings and price
GOOGLE_PLACES_API_KEY=

# Optional: "✨ Ideas" suggestions (also needs the Places key)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
```

---



## Running Locally

```bash
cp server/.env.example server/.env
npm install
npm run db:setup    # runs migrations and seeds a demo outing
npm run dev         # API on :4000, React on :5173
```

- Guest view: `http://localhost:5173/o/demo`
- Host view: `http://localhost:5173/o/demo?host=demo-host`
- `npm test` runs the server unit tests
- `npm run typecheck` checks both packages

Open the host and guest links in two windows with different names to see the heatmap and tallies stay in sync.

---



## Code Quality Principles



### Pure Logic, Thin Routes

- Decision logic (consensus, name matching, calendar generation, prompt building) lives in small pure functions under `services/` and is unit tested
- Routes only validate input, call services, and broadcast



### Single Source of Truth for the Contract

- `shared/types.ts` defines every DTO once and is imported by both the API and the client
- The server always returns the same `OutingView` aggregate, from `outingView.ts`, so the UI never stitches together partial responses



### Validation at the Boundary

- Zod schemas validate every request body
- Centralized `HttpError` and error handler produce consistent JSON errors



### Resilience

- `localStorage` access is wrapped in try/catch, so private mode or blocked storage degrades gracefully
- Optional integrations (Places, Gemini) are feature-detected via status endpoints, and the UI hides what isn't configured



### Testing

- Vitest covers consensus tie-breaking, `.ics` escaping and folding, place-name matching, prompt construction, and rate-limit windows

---



## Security & Privacy



### Access Model

- **Capability links**: knowing an outing's URL is what grants access to it. IDs are random (`cuid`), not sequential.
- **Host actions** (finalize) require the host token, compared in constant time.
- **Participant writes** require the participant secret for that name, so a name can't be hijacked by another browser.



### Data Minimization

- Only a display name is collected per outing. No email, password, or account.
- No tracking or analytics.



### API Key Protection

- Google and Gemini keys stay on the server; the browser only talks to the app's own proxy endpoints.



### Abuse Controls

- Request validation with Zod
- Per-IP rate limit on the AI endpoint



### Known Limitations

- Anyone with the link can add times, stops, and venues while the outing is open. This is intentional for collaboration.
- The rate limiter is in-memory and resets on restart, which is enough to stop a runaway client but not a determined attacker.
- Secrets live in browser storage, so a participant who clears it must re-enter their name and loses the ability to edit that name's votes.

---



## Project Structure

```
outing-planner/
├── client/
│   └── src/
│       ├── pages/             # CreateOuting, OutingPage
│       ├── components/        # WhenSection, StopSection, AvailabilityHeatmap,
│       │                      # VenueCard, VenueList, VenueForm, StopEditor,
│       │                      # ResultsPanel, IdeasDrawer, PlacesAutocomplete, NameGate
│       ├── queries.ts         # Query and mutation hooks
│       ├── socket.ts          # Realtime room join and cache writes
│       ├── storage.ts         # Safe localStorage wrapper
│       ├── api.ts             # HTTP client
│       └── styles.css         # Design tokens and component styles
├── server/
│   ├── prisma/                # schema, migrations, seed
│   └── src/
│       ├── routes/            # outings, places, ideas
│       ├── services/          # consensus, outingView, calendar, places, gemini, ideas
│       ├── realtime.ts        # Socket.IO rooms and broadcast
│       ├── rateLimit.ts       # Fixed-window per-IP limiter
│       ├── validation.ts      # Zod schemas
│       └── errors.ts          # HttpError and error handler
├── shared/
│   └── types.ts               # DTOs shared by API and client
└── package.json               # npm workspaces
```

---



## Features Summary



### Implemented Features

1. **Outing Creation**
  - Title, description, and trip-wide time options
  - Multiple ordered stops, each with venues
  - Shareable guest link and private host link
2. **Guest Participation**
  - Name-only entry with no sign-up
  - Click-to-toggle availability and venue upvotes
  - Optimistic, serialized auto-saving
3. **Availability Heatmap**
  - Day × time grid shaded by the share of people free
  - One heatmap for the whole trip
4. **Multi-Stop Planning**
  - Ordered stops with numbered, color-coded roundels
  - Reorder with up/down controls
  - Per-stop venue voting with a leading venue
5. **Collaborative Suggestions**
  - Anyone can add a time, a stop, or a venue while voting is open
6. **Google Places Integration**
  - Autocomplete with photos, ratings, price, and map links
  - Manual entry fallback when no key is configured
7. **✨ Ideas (Gemini)**
  - Natural-language venue requests per stop
  - Every suggestion verified in Places before display
  - Rate limited
8. **Realtime Sync**
  - Live heatmap and vote updates through Socket.IO rooms
9. **Finalization**
  - Host locks in one time and one place per stop
  - Read-only guest view afterward
10. **Calendar Export**
  - RFC 5545 `.ics` download of the locked-in plan
    - Open venues in Google Maps



### Future Enhancements (Documented, Not Implemented)

- User accounts and saved outings
- Ranked-choice or weighted voting
- Per-stop timing and travel time between stops
- Postgres for multi-instance deployment
- Shared rate limiting and persistent sessions
- More dynamic time slots: guests mark availability on a freer grid, the host resolves conflicts and locks the final time and stop list

