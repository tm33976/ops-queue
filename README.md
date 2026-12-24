# Ops Queue

Request triage and assignment for a small team. Next.js, TypeScript and SQLite.

Needs Node 22.13 or newer.

    npm install
    npm run dev     # http://localhost:3000
    npm test

Data is saved in `data/ops.db`. Delete that folder to start over from `seed.json`.

## Screenshot

![Assigned seed queue](docs/queue.png)

## API

- `GET /api/agents`
- `GET /api/requests`
- `POST /api/requests` with `{ "title", "priority", "skill", "effortPoints" }`
- `POST /api/assign` returns `assignedCount` and `unassignedIds`

## Design Notes

### Data model

SQLite keeps two tables.

- `agents`: `id`, `name`, `skills`, `capacityPoints`. Skills are stored as a comma-separated string.
- `requests`: `num`, `title`, `priority`, `skill`, `effortPoints`, `createdAt`, `agentId`, `reason`. The public id is `R` plus `num`, so seed request `R101` is stored as `101`.

Remaining capacity is not stored. A run subtracts the effort of already assigned requests from each agent's `capacityPoints`. That way a later run still sees work from earlier runs.

On first start, if the agents table is empty, the app loads `seed.json`. After that the database is the source of truth, including new requests and assignments.

### Algorithm

Assignment runs in one SQLite transaction.

1. Load agents and requests.
2. Compute capacity left from current assignments.
3. Take only unassigned requests.
4. Sort them by priority ascending, then `createdAt`, then request number.
5. For each request, keep agents who have the skill and enough capacity left.
6. Pick the agent with the most capacity left. If two agents tie, pick the lowest agent id.
7. Subtract that request's effort before moving to the next one.
8. If nobody has the skill, store `no_matching_skill`. If the skill exists but nobody has room, store `no_capacity`.

Because every eligible agent would spend the same effort, choosing the agent with the most capacity left before the assignment is the same as choosing the agent with the most capacity left after it.

A later run skips requests that already have an `agentId`, so existing assignments stay put. Running twice with no new requests returns the same state.

### Confirmation

I confirm that I haven't used any AI tools in planning, coding, debugging, testing, or writing this project.

### Assumptions

- New requests stay unassigned until someone clicks Run assignment.
- Assigned work keeps using capacity. There is no done or unassign action.
- Title length is checked after trimming spaces.
- Request ids are compared as numbers, so `R110` comes after `R109`.
- Before the first assignment run, `reason` is empty and the UI shows Waiting.

### Improvement with more time

I would store each assignment run: time, assigned ids, and leftover reasons. That would make it easier to see why a request stayed unassigned after later changes.

## Left out

- Login, manual assignment, and editing requests. The brief does not ask for these.
- No automated UI or API route tests. Assignment and validation are covered by `npm test`.

## Time spent

About 4.5 hours.
