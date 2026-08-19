import assert from "node:assert/strict";
import { test } from "node:test";

import { pool } from "../src/db.js";
import { insertMention } from "../src/mentions/repository.js";

test("inserts a normalized mention and ignores duplicate identity", async () => {
  const mention = {
    external_id: "integration-test-1",
    source: "example",
    title: "Integration test",
    content: "Hello from integration test",
    url: "https://example.com/integration-test-1",
    author: "Tester",
    published_at: new Date("2026-08-19T00:00:00Z"),
    engagement: 10,
  };

  await pool.query(
    "DELETE FROM mentions WHERE external_id = $1",
    [mention.external_id],
  );

  await insertMention(mention);
  await insertMention({
    ...mention,
    engagement: 999,
  });

  const result = await pool.query(
    `
      SELECT external_id, source, engagement
      FROM mentions
      WHERE external_id = $1
    `,
    [mention.external_id],
  );

  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].source, "example");
  assert.equal(result.rows[0].engagement, 10);
});

test.after(async () => {
  await pool.end();
});