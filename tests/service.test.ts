import assert from "node:assert/strict";
import { test } from "node:test";

import { ingestMentions } from "../src/mentions/service.js";

test("ingests mentions and reports duplicates", async () => {
  const suffix = Date.now();

  const mentions = [
    {
      external_id: `service-test-${suffix}`,
      source: "Example Source",
      title: "Test title",
      content: "<p>Hello world</p>",
      url: `https://example.com/${suffix}`,
      author: "Tester",
      published_at: "2026-08-15T10:00:00Z",
      engagement: "1,200",
    },
    {
      external_id: `service-test-${suffix}`,
      source: "Example Source",
      title: "Duplicate title",
      content: "Duplicate content",
      url: `https://example.com/duplicate-${suffix}`,
      author: "Tester",
      published_at: "2026-08-15T11:00:00Z",
      engagement: 500,
    },
  ];

  const result = await ingestMentions(mentions);

  assert.equal(result.received, 2);
  assert.equal(result.inserted, 1);
  assert.equal(result.duplicates, 1);
  assert.equal(result.failed, 0);
});

test("reports invalid mentions as failed without stopping the batch", async () => {
  const suffix = Date.now();

  const mentions = [
    {
      external_id: `invalid-${suffix}`,
      source: "Example Source",
      title: "Invalid engagement",
      content: "Hello",
      url: `https://example.com/invalid-${suffix}`,
      author: "Tester",
      published_at: "2026-08-15T10:00:00Z",
      engagement: "not-a-number",
    },
    {
      external_id: `valid-${suffix}`,
      source: "Example Source",
      title: "Valid mention",
      content: "Hello",
      url: `https://example.com/valid-${suffix}`,
      author: "Tester",
      published_at: "2026-08-15T11:00:00Z",
      engagement: 100,
    },
  ];

  const result = await ingestMentions(mentions);

  assert.equal(result.received, 2);
  assert.equal(result.inserted, 1);
  assert.equal(result.duplicates, 0);
  assert.equal(result.failed, 1);
});