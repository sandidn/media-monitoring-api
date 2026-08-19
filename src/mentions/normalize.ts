export type RawMention = {
  external_id: string;
  source: string;
  title: string | null;
  content: string;
  url: string;
  author: string | null;
  published_at: string | number | null;
  engagement: string | number | null;
};

export type NormalizedMention = {
  external_id: string;
  source: string;
  title: string | null;
  content: string;
  url: string;
  author: string | null;
  published_at: Date | null;
  engagement: number;
};

export class MentionNormalizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MentionNormalizationError";
  }
}

function normalizeSource(source: string): string {
  return source.trim().toLowerCase();
}

function normalizeTitle(title: string | null): string | null {
  if (title === null) {
    return null;
  }

  const normalized = title.trim();

  return normalized === "" ? null : normalized;
}

function stripHtml(content: string): string {
  return content
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeEngagement(
  engagement: string | number | null,
): number {
  if (engagement === null) {
    return 0;
  }

  if (typeof engagement === "number") {
    if (!Number.isInteger(engagement) || engagement < 0) {
      throw new MentionNormalizationError("Invalid engagement");
    }

    return engagement;
  }

  const normalized = engagement.replace(/,/g, "").trim();

  if (!/^\d+$/.test(normalized)) {
    throw new MentionNormalizationError(`Invalid engagement: ${engagement}`);
  }

  return Number(normalized);
}

function normalizePublishedAt(
  publishedAt: string | number | null,
): Date | null {
  if (publishedAt === null) {
    return null;
  }

  if (typeof publishedAt === "number") {
    const date = new Date(publishedAt * 1000);

    if (Number.isNaN(date.getTime())) {
      throw new MentionNormalizationError(
        `Invalid published_at: ${publishedAt}`,
      );
    }

    return date;
  }

  const value = publishedAt.trim();

  if (value === "") {
    return null;
  }

  // Support Unix timestamp supplied as a string.
  if (/^\d+$/.test(value)) {
    const timestamp = Number(value);
    const date = new Date(timestamp * 1000);

    if (Number.isNaN(date.getTime())) {
      throw new MentionNormalizationError(
        `Invalid published_at: ${publishedAt}`,
      );
    }

    return date;
  }

  const dateOnlyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);

  if (dateOnlyMatch) {
    const [, day, month, year] = dateOnlyMatch;

    const date = new Date(
      `${year}-${month}-${day}T00:00:00Z`,
    );

    if (Number.isNaN(date.getTime())) {
      throw new MentionNormalizationError(
        `Invalid published_at: ${publishedAt}`,
      );
    }

    return date;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new MentionNormalizationError(
      `Invalid published_at: ${publishedAt}`,
    );
  }

  return date;
}

export function normalizeMention(
  mention: RawMention,
): NormalizedMention {
  return {
    external_id: mention.external_id.trim(),
    source: normalizeSource(mention.source),
    title: normalizeTitle(mention.title),
    content: stripHtml(mention.content),
    url: mention.url.trim(),
    author: mention.author?.trim() || null,
    published_at: normalizePublishedAt(mention.published_at),
    engagement: normalizeEngagement(mention.engagement),
  };
}
