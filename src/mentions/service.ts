import type { RawMention } from "./normalize.js";
import { normalizeMention } from "./normalize.js";
import { insertMention } from "./repository.js";

export type BulkIngestResult = {
  received: number;
  inserted: number;
  duplicates: number;
  failed: number;
};

export async function ingestMentions(
  mentions: RawMention[],
): Promise<BulkIngestResult> {
  const result: BulkIngestResult = {
    received: mentions.length,
    inserted: 0,
    duplicates: 0,
    failed: 0,
  };

  for (const rawMention of mentions) {
    try {
      const normalized = normalizeMention(rawMention);

      const inserted = await insertMention(normalized);

      if (inserted) {
        result.inserted += 1;
      } else {
        result.duplicates += 1;
      }
    } catch {
      result.failed += 1;
    }
  }

  return result;
}