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

export async function listMentions(
  limit: number,
  offset: number,
): Promise<{
  rows: NormalizedMention[];
  total: number;
}> {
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
        ORDER BY published_at DESC NULLS LAST, id DESC
        LIMIT $1
        OFFSET $2
      `,
      [limit, offset],
    ),
    pool.query(
      `
        SELECT COUNT(*)::int AS total
        FROM mentions
      `,
    ),
  ]);

  return {
    rows: dataResult.rows,
    total: countResult.rows[0].total,
  };
}