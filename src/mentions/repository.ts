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