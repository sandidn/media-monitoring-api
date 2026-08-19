import { pool } from "../db.js";
import type { NormalizedMention } from "./normalize.js";

export async function insertMention(
  mention: NormalizedMention,
): Promise<boolean> {
  const result = await pool.query(
    `
      INSERT INTO mentions (
        external_id,
        source,
        title,
        content,
        url,
        author,
        published_at,
        engagement
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (source, external_id)
      DO NOTHING
      RETURNING id
    `,
    [
      mention.external_id,
      mention.source,
      mention.title,
      mention.content,
      mention.url,
      mention.author,
      mention.published_at,
      mention.engagement,
    ],
  );

  return result.rowCount === 1;
}

export type ListMentionsFilters = {
  q?: string;
  source?: string;
  from?: string;
  to?: string;
};

export async function listMentions(
  limit: number,
  offset: number,
  filters: ListMentionsFilters = {},
): Promise<{
  rows: NormalizedMention[];
  total: number;
}> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (filters.q) {
    values.push(`%${filters.q}%`);
    const parameter = `$${values.length}`;

    conditions.push(`
      (
        title ILIKE ${parameter}
        OR content ILIKE ${parameter}
      )
    `);
  }

  if (filters.source) {
    values.push(filters.source);
    conditions.push(`source = $${values.length}`);
  }

  if (filters.from) {
    values.push(filters.from);
    conditions.push(`published_at >= $${values.length}::date`);
  }

  if (filters.to) {
    values.push(filters.to);
    conditions.push(`published_at < ($${values.length}::date + INTERVAL '1 day')`);
  }

  const whereClause =
    conditions.length > 0
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

  const dataValues = [...values, limit, offset];

  const limitParameter = `$${values.length + 1}`;
  const offsetParameter = `$${values.length + 2}`;

  const [dataResult, countResult] = await Promise.all([
    pool.query(
      `
        SELECT
          id,
          external_id,
          source,
          title,
          content,
          url,
          author,
          published_at,
          engagement
        FROM mentions
        ${whereClause}
        ORDER BY published_at DESC NULLS LAST, id DESC
        LIMIT ${limitParameter}
        OFFSET ${offsetParameter}
      `,
      dataValues,
    ),
    pool.query(
      `
        SELECT COUNT(*)::int AS total
        FROM mentions
        ${whereClause}
      `,
      values,
    ),
  ]);

  return {
    rows: dataResult.rows,
    total: countResult.rows[0].total,
  };
}

export type MentionStatsGroupBy = "source" | "day";

export type MentionStatsRow = {
  group: string;
  count: number;
};

export async function getMentionStats(
  groupBy: MentionStatsGroupBy,
): Promise<MentionStatsRow[]> {
  if (groupBy === "source") {
    const result = await pool.query(
      `
        SELECT
          source AS "group",
          COUNT(*)::int AS count
        FROM mentions
        GROUP BY source
        ORDER BY source ASC
      `,
    );

    return result.rows;
  }

  const result = await pool.query(
    `
      SELECT
        published_at::date::text AS "group",
        COUNT(*)::int AS count
      FROM mentions
      WHERE published_at IS NOT NULL
      GROUP BY published_at::date
      ORDER BY published_at::date ASC
    `,
  );

  return result.rows;
}