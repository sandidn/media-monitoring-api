import assert from "node:assert/strict";
import { test } from "node:test";

import { buildApp } from "../../src/server.js";

test("POST /internal/mentions/bulk accepts a valid mention", async () => {
  const app = await buildApp();

  const suffix = Date.now();

  const response = await app.inject({
    method: "POST",
    url: "/internal/mentions/bulk",
    payload: {
      mentions: [
        {
          external_id: `http-test-${suffix}`,
          source: "Example Source",
          title: "HTTP integration test",
          content: "<p>Hello world</p>",
          url: `https://example.com/http-test-${suffix}`,
          author: "Tester",
          published_at: "2026-08-19T10:00:00Z",
          engagement: "1,500",
        },
      ],
    },
  });

  assert.equal(response.statusCode, 200);
  assert.ok(response.headers["x-request-id"]);

  assert.deepEqual(response.json(), {
    received: 1,
    inserted: 1,
    duplicates: 0,
    failed: 0,
  });

  await app.close();
});

test("POST /internal/mentions/bulk rejects a mention without content", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "POST",
    url: "/internal/mentions/bulk",
    payload: {
      mentions: [
        {
          external_id: `invalid-http-test-${Date.now()}`,
          source: "Example Source",
          title: "Invalid request",
          url: "https://example.com/invalid",
          author: "Tester",
          published_at: "2026-08-19T10:00:00Z",
          engagement: 100,
        },
      ],
    },
  });

  assert.equal(response.statusCode, 400);

  await app.close();
});

test("POST /internal/mentions/bulk rejects an empty mentions array", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "POST",
    url: "/internal/mentions/bulk",
    payload: {
      mentions: [],
    },
  });

  assert.equal(response.statusCode, 400);

  await app.close();
});

test("POST /internal/mentions/bulk returns standardized validation error", async () => { 
    const app = await buildApp(); 
    const response = await app.inject({ 
        method: "POST", 
        url: "/internal/mentions/bulk", 
        payload: { mentions: [ { external_id: "validation-test-001", 
            source: "Example Source", 
            title: "Missing content", 
            url: "https://example.com/validation-test-001", 
            author: "Tester", 
            published_at: "2026-08-19T10:00:00Z", 
            engagement: 100, 
        }, 
    ], 
}, 
}); 

assert.equal(response.statusCode, 400); 
assert.deepEqual(response.json(), 
{ error: { code: "VALIDATION_ERROR", message: "Request validation failed", 

}, 
}); 

await app.close(); 
}); 

test("GET /health returns application status", async () => { 
    const app = await buildApp(); 
    const response = await app.inject({ method: "GET", url: "/health", }); 
    assert.equal(response.statusCode, 200); 
    assert.deepEqual(response.json(), 
    { status: "ok", }); 
    
    await app.close(); 
}); 

test("GET /health/db returns database connection status", async () => { 
    const app = await buildApp(); 
    const response = await app.inject({ method: "GET", url: "/health/db", }); 
    assert.equal(response.statusCode, 200); 
    assert.deepEqual(response.json(), 
    { status: "ok", database: "connected", }); 
    
    await app.close(); 
});

test("GET /mentions returns paginated mentions", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "GET",
    url: "/mentions?limit=10&offset=0",
  });

  assert.equal(response.statusCode, 200);

  const body = response.json();

  assert.ok(Array.isArray(body.data));
  assert.deepEqual(body.pagination, {
    limit: 10,
    offset: 0,
    total: body.pagination.total,
  });

  await app.close();
});

test("GET /mentions uses default pagination", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "GET",
    url: "/mentions",
  });

  assert.equal(response.statusCode, 200);

  const body = response.json();

  assert.ok(Array.isArray(body.data));
  assert.equal(body.pagination.limit, 20);
  assert.equal(body.pagination.offset, 0);
  assert.equal(typeof body.pagination.total, "number");

  await app.close();
});

test("GET /mentions rejects invalid pagination", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "GET",
    url: "/mentions?limit=0",
  });

  assert.equal(response.statusCode, 400);

  assert.deepEqual(response.json(), {
    error: {
      code: "VALIDATION_ERROR",
      message: "Request validation failed",
    },
  });

  await app.close();
});

test("GET /mentions/stats?group_by=source returns source statistics", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "GET",
    url: "/mentions/stats?group_by=source",
  });

  assert.equal(response.statusCode, 200);

  const body = response.json();

  assert.equal(body.group_by, "source");
  assert.ok(Array.isArray(body.data));

  for (const row of body.data) {
    assert.equal(typeof row.group, "string");
    assert.equal(typeof row.count, "number");
  }

  await app.close();
});

test("GET /mentions/stats?group_by=day returns daily statistics", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "GET",
    url: "/mentions/stats?group_by=day",
  });

  assert.equal(response.statusCode, 200);

  const body = response.json();

  assert.equal(body.group_by, "day");
  assert.ok(Array.isArray(body.data));

  for (const row of body.data) {
    assert.match(row.group, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof row.count, "number");
  }

  await app.close();
});

test("GET /mentions/stats rejects an invalid group_by", async () => {
  const app = await buildApp();

  const response = await app.inject({
    method: "GET",
    url: "/mentions/stats?group_by=invalid",
  });

  assert.equal(response.statusCode, 400);

  await app.close();
});