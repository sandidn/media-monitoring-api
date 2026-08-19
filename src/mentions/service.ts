import type { NormalizedMention, RawMention } from "./normalize.js";
import {
  MentionNormalizationError,
  normalizeMention,
} from "./normalize.js";
import { getMentionStats, insertMention, listMentions } from "./repository.js";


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
    } catch (error) {
      if (error instanceof MentionNormalizationError) {
        result.failed += 1;

        console.error("Failed to normalize mention", {
          external_id: rawMention.external_id,
          source: rawMention.source,
          error: error.message,
        });

        continue;
      }

      throw error;
    }
  }

  return result;
}

export type ListMentionsResult = {
  data: NormalizedMention[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
};

export async function getMentions(
  limit: number,
  offset: number,
  filters: {
    q?: string;
    source?: string;
    from?: string;
    to?: string;
  } = {},
): Promise<ListMentionsResult> {
  const result = await listMentions(limit, offset, filters);

  return {
    data: result.rows,
    pagination: {
      limit,
      offset,
      total: result.total,
    },
  };
}

export type MentionStatsResult = {
  group_by: "source" | "day";
  data: {
    group: string;
    count: number;
  }[];
};

export async function getMentionStatistics(
  groupBy: "source" | "day",
): Promise<MentionStatsResult> {
  const data = await getMentionStats(groupBy);

  return {
    group_by: groupBy,
    data,
  };
}
