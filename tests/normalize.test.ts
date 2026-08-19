import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeMention } from "../src/mentions/normalize.js";

test("normalizes source and empty title", () => {
  const result = normalizeMention({
    external_id: "test-1",
    source: "  The Star  ",
    title: "   ",
    content: "Hello world",
    url: "https://example.com/test-1",
    author: " Aisyah ",
    published_at: null,
    engagement: 10,
  });

  assert.equal(result.source, "the star");
  assert.equal(result.title, null);
  assert.equal(result.author, "Aisyah");
});

test("strips HTML and script tags from content", () => {
  const result = normalizeMention({
    external_id: "test-2",
    source: "Example",
    title: "Test",
    content:
      '<p>Hello&nbsp;world</p><script>alert("xss")</script>',
    url: "https://example.com/test-2",
    author: null,
    published_at: null,
    engagement: 20,
  });

  assert.equal(result.content, "Hello world");
});

test("normalizes engagement with comma separators", () => {
  const result = normalizeMention({
    external_id: "test-3",
    source: "Example",
    title: "Test",
    content: "Hello",
    url: "https://example.com/test-3",
    author: null,
    published_at: null,
    engagement: "1,204",
  });

  assert.equal(result.engagement, 1204);
});

test("normalizes Unix timestamp", () => {
  const result = normalizeMention({
    external_id: "test-4",
    source: "Example",
    title: "Test",
    content: "Hello",
    url: "https://example.com/test-4",
    author: null,
    published_at: 1786435200,
    engagement: 10,
  });

  assert.ok(result.published_at instanceof Date);
  assert.equal(
    result.published_at?.toISOString(),
    "2026-08-11T08:00:00.000Z",
  );
});

test("normalizes DD/MM/YYYY date", () => {
  const result = normalizeMention({
    external_id: "test-5",
    source: "Example",
    title: "Test",
    content: "Hello",
    url: "https://example.com/test-5",
    author: null,
    published_at: "11/08/2026",
    engagement: 10,
  });

  assert.ok(result.published_at instanceof Date);
  assert.equal(
    result.published_at?.toISOString(),
    "2026-08-11T00:00:00.000Z",
  );
});

test("keeps missing published_at as null", () => {
  const result = normalizeMention({
    external_id: "test-6",
    source: "Example",
    title: null,
    content: "Hello",
    url: "https://example.com/test-6",
    author: null,
    published_at: null,
    engagement: 0,
  });

  assert.equal(result.published_at, null);
});