# Media Monitoring API

A small backend service for ingesting, normalizing, searching, and aggregating media mentions.

The service is built with Node.js, TypeScript, Fastify, and PostgreSQL. It exposes three main API areas:

* `POST /internal/mentions/bulk` — bulk mention ingestion
* `GET /mentions` — search and pagination
* `GET /mentions/stats` — statistics for dashboard-style charts

## Tech Stack

* Node.js
* TypeScript
* Fastify
* PostgreSQL
* `pg` for PostgreSQL access
* Docker Compose for local PostgreSQL
* Node.js built-in test runner with `tsx`

No ORM is used. The database schema is defined explicitly in SQL migrations.

---

## Requirements

* Node.js 20+ recommended
* npm
* Docker Desktop, if using the included PostgreSQL setup

---

## Local Setup

### 1. Clone the repository
git 
```bash
git clone https://github.com/sandidn/media-monitoring-api.git
cd media-monitoring-api
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root:

```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/media_monitoring
PORT=3000
HOST=0.0.0.0
```

The `.env` file is intentionally excluded from Git.

### 4. Start PostgreSQL

```bash
docker compose up -d
```

Verify that PostgreSQL is running:

```bash
docker compose ps
```

### 5. Run the database migration

The schema is defined in:

```text
migrations/001_create_mentions.sql
```

Apply the migration to the configured PostgreSQL database.

For example:

```bash
psql "$DATABASE_URL" -f migrations/001_create_mentions.sql
```

On Windows PowerShell, if `psql` is available:

```powershell
psql $env:DATABASE_URL -f .\migrations\001_create_mentions.sql
```

### 6. Start the API

For development:

```bash
npm run dev
```

Or build and run:

```bash
npm run build
npm start
```

The API listens on:

```text
http://localhost:3000
```

---

## Health Checks

### Application health

```http
GET /health
```

Example response:

```json
{
  "status": "ok"
}
```

### Database health

```http
GET /health/db
```

Example response:

```json
{
  "status": "ok",
  "database": "connected"
}
```

---

# API

## 1. Bulk Ingestion

### `POST /internal/mentions/bulk`

Accepts an array of raw mentions and normalizes them before persistence.

Example:

```json
{
  "mentions": [
    {
      "external_id": "example-001",
      "source": " The Star ",
      "title": " Example article ",
      "content": "<p>Hello <strong>world</strong></p>",
      "url": "https://example.com/article",
      "author": " Example Author ",
      "published_at": "19/08/2026",
      "engagement": "1,500"
    }
  ]
}
```

The endpoint returns a standardized ingestion result containing successful inserts, duplicates, and failed records.

### Idempotency and duplicate detection

A mention is considered a duplicate when its normalized:

```text
source + external_id
```

combination already exists.

The database enforces this rule with:

```sql
UNIQUE (source, external_id)
```

The source is normalized before insertion by trimming whitespace and converting it to lowercase.

For example:

```text
"The Star"
" the star "
"THE STAR"
```

all normalize to:

```text
"the star"
```

Therefore, the same external identifier from the same normalized source cannot be inserted more than once.

This was chosen because `external_id` is expected to identify a source-specific item, while the same identifier may legitimately exist across different sources.

The database constraint is the final protection against duplicates, rather than relying only on application-level checks. This also makes retries safe under concurrent requests.

---

## Normalization

The ingestion pipeline performs the following normalization.

### Source

Whitespace is trimmed and the value is converted to lowercase.

```text
" The Star " → "the star"
```

### Title

Whitespace is trimmed.

An empty title becomes `null`.

### Content

HTML is removed, including `script` and `style` elements.

Common HTML entities are also normalized and repeated whitespace is collapsed.

For example:

```text
<p>Hello <strong>world</strong></p>
```

becomes:

```text
Hello world
```

### Author

Whitespace is trimmed. Empty values become `null`.

### Engagement

Engagement values may be strings or numbers.

Comma separators are accepted:

```text
"1,500" → 1500
```

Missing engagement values become `0`.

Invalid or negative/non-integer values are reported as failed mentions instead of stopping the entire batch.

### Published date

The API accepts:

* Unix timestamps
* Unix timestamps represented as strings
* `DD/MM/YYYY`
* other values parseable by JavaScript's `Date`
* `null`
* empty strings

Examples:

```text
1787133600
"1787133600"
"19/08/2026"
```

Missing dates are stored as `NULL`.

Invalid dates are reported as failed records.

---

# 2. Search Mentions

### `GET /mentions`

Supported query parameters:

| Parameter | Description                         |
| --------- | ----------------------------------- |
| `q`       | Keyword search in title and content |
| `source`  | Exact normalized source filter      |
| `from`    | Inclusive publication date          |
| `to`      | Inclusive publication date          |
| `limit`   | Number of records to return         |
| `offset`  | Number of records to skip           |

Example:

```http
GET /mentions?q=economy&source=the%20star&from=2026-08-01&to=2026-08-20&limit=20&offset=0
```

### Pagination

The default values are:

```text
limit = 20
offset = 0
```

The maximum page size is:

```text
100
```

Invalid pagination values are rejected with a validation error.

### Sorting

Mentions are returned in descending publication time, with a stable database identifier used as the deterministic tie-breaker.

The intended ordering is:

```text
published_at DESC
id DESC
```

Records without a publication date are placed after dated records.

This provides deterministic pagination when multiple mentions have the same publication timestamp.

---

# 3. Statistics

## Group by source

```http
GET /mentions/stats?group_by=source
```

Example:

```json
{
  "group_by": "source",
  "data": [
    {
      "group": "the star",
      "count": 5
    },
    {
      "group": "twitter",
      "count": 2
    }
  ]
}
```

## Group by day

```http
GET /mentions/stats?group_by=day
```

Example:

```json
{
  "group_by": "day",
  "data": [
    {
      "group": "2026-08-19",
      "count": 31
    }
  ]
}
```

Only the supported grouping values `source` and `day` are accepted.

---

# Database Schema

The database currently contains one primary table:

```text
mentions
```

Schema:

```sql
CREATE TABLE mentions (
    id BIGSERIAL PRIMARY KEY,

    external_id TEXT NOT NULL,

    source TEXT NOT NULL,

    title TEXT,

    content TEXT NOT NULL,

    url TEXT NOT NULL,

    author TEXT,

    published_at TIMESTAMPTZ,

    engagement INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT mentions_source_external_id_unique
        UNIQUE (source, external_id)
);
```

Indexes:

```sql
CREATE INDEX mentions_published_at_idx
    ON mentions (published_at);

CREATE INDEX mentions_source_idx
    ON mentions (source);
```

### Why this schema?

The normalized mention is stored as one row because the API currently needs to query and aggregate mentions rather than model a complex relational domain.

`external_id` is retained because it is required for source-level identity and idempotent ingestion.

`source` is stored as normalized text because source filtering and source-level statistics are core operations.

`published_at` is nullable because the source data can omit publication dates.

`engagement` is stored as an integer because the normalized representation should be directly usable for downstream analytics.

`created_at` and `updated_at` provide basic persistence metadata without introducing additional tables that are not required by the current problem.

---

# Error Handling

Request validation is performed at the HTTP boundary.

Invalid requests such as:

* missing required ingestion fields
* empty mention arrays
* invalid pagination
* invalid statistics grouping

are rejected without entering the application service.

During bulk ingestion, a single malformed mention does not stop the entire batch.

For example, an invalid engagement value is recorded as a failed mention while valid mentions in the same batch can still be processed.

This reflects the expected behavior of a real ingestion pipeline where one bad source record should not cause an entire batch to fail.

---

# Tests

The project includes unit and HTTP integration tests covering the highest-risk behavior.

Run:

```bash
npm test
```

Current test suite:

```text
21 tests
21 passed
0 failed
```

Important tested behavior includes:

* source normalization
* empty title normalization
* HTML/script removal
* engagement normalization
* Unix timestamp normalization
* `DD/MM/YYYY` date normalization
* missing publication dates
* duplicate/idempotent insertion
* invalid mention handling
* bulk ingestion validation
* health endpoints
* database health
* pagination
* search endpoint behavior
* statistics by source
* statistics by day
* invalid statistics grouping

The project also has a TypeScript build check:

```bash
npm run build
```

---

# Assumptions

The brief intentionally leaves several decisions open. The main assumptions are:

1. `external_id` is unique within a source rather than globally.
2. Source names should be normalized to lowercase and trimmed before identity comparison.
3. Missing publication dates should be stored as `NULL` rather than inventing a date.
4. Invalid records should not cause an otherwise valid bulk batch to fail.
5. Engagement represents a non-negative integer count.
6. `from` and `to` represent publication-date filters.
7. Search is intended primarily for analyst-facing keyword filtering rather than a full search engine.
8. PostgreSQL is the authoritative persistence layer for idempotency.

---

# Trade-offs

## Simple PostgreSQL schema

The implementation deliberately uses a small relational schema rather than introducing additional abstraction layers.

This keeps the schema visible and easy to reason about for the scope of the assessment.

## Application normalization

Normalization is performed before persistence so downstream queries operate on consistent values.

The trade-off is that the original raw representation is not retained in the current schema.

For a production system, keeping the original payload separately could be useful for auditing and reprocessing.

## Keyword search

The search endpoint uses PostgreSQL text matching rather than introducing a dedicated search engine.

This is appropriate for the scope and keeps local setup simple.

For a much larger production dataset, PostgreSQL full-text search, trigram indexes, or a dedicated search service would be worth evaluating.

## Offset pagination

The endpoint currently uses limit/offset pagination because it is straightforward and matches the assessment requirements.

For very large datasets or frequently changing feeds, cursor/keyset pagination would provide more predictable performance.

## Statistics

Statistics are calculated from the mentions table rather than maintaining pre-aggregated counters.

This reduces write complexity and avoids synchronization problems.

For very high ingestion volumes, pre-aggregation or materialized views could become preferable.

---

# Running Tests and Build

Run the test suite:

```bash
npm test
```

Run the TypeScript build:

```bash
npm run build
```

Run the development server:

```bash
npm run dev
```

Run the production build:

```bash
npm start
```

---

# Development Time

Estimated total implementation time:

**Approximately 8–10 hours across multiple sessions.**

The work was completed incrementally, with separate commits for database setup, normalization, repository behavior, ingestion, validation, health handling, testing, pagination, and statistics.

The exact time is an estimate because implementation and debugging were performed across multiple working sessions.

---

# With One Additional Week, I Would...

With one additional week, I would prioritize the following:

1. Add PostgreSQL full-text search or trigram indexes for more scalable keyword search.
2. Add cursor-based pagination for large datasets.
3. Preserve the original raw ingestion payload for auditability and reprocessing.
4. Add migration versioning and a small migration runner instead of applying SQL manually.
5. Add more edge-case tests around time zones, malformed dates, and duplicate ingestion under concurrent requests.
6. Add query-level performance testing and appropriate composite indexes.
7. Add a small read-only dashboard to demonstrate the API behavior visually.
8. Add structured observability around ingestion batch size, duplicate rate, failure rate, and processing duration.

I would deliberately avoid adding authentication, Kubernetes, ML/sentiment analysis, or other infrastructure that is outside the current problem scope.

---

# Project Structure

```text
media-monitoring-api/
├── migrations/
│   └── 001_create_mentions.sql
├── src/
│   ├── db.ts
│   ├── server.ts
│   ├── start.ts
│   ├── mentions/
│   │   ├── normalize.ts
│   │   ├── repository.ts
│   │   └── service.ts
│   └── routes/
│       └── mentions.ts
├── tests/
│   ├── normalize.test.ts
│   ├── repository.test.ts
│   ├── service.test.ts
│   └── routes/
│       └── mentions.test.ts
├── docker-compose.yml
├── package.json
├── tsconfig.json
└── README.md
```

---

# Summary

The service intentionally focuses on the core requirements:

* reliable bulk ingestion
* deterministic normalization
* database-backed idempotency
* searchable mentions
* pagination
* date/source filtering
* dashboard-oriented statistics
* explicit PostgreSQL schema
* meaningful automated tests

The implementation favors a small number of explicit components over additional infrastructure so that the important data and API decisions remain easy to inspect and defend.
