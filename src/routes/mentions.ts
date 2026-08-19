import type { FastifyInstance } from "fastify";
import type { RawMention } from "../mentions/normalize.js";
import { getMentionStatistics, getMentions, ingestMentions } from "../mentions/service.js";

type BulkIngestBody = {
  mentions: RawMention[];
};
type ListMentionsQuery = {
    q?: string;
    source?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
};

export async function mentionRoutes(
  app: FastifyInstance,
): Promise<void> {

    app.get<{
  Querystring: {
    group_by?: "source" | "day";
  };
}>(
  "/mentions/stats",
  {
    schema: {
      querystring: {
        type: "object",
        additionalProperties: false,
        required: ["group_by"],
        properties: {
          group_by: {
            type: "string",
            enum: ["source", "day"],
          },
        },
      },
    },
  },
  async (request, reply) => {
    const result = await getMentionStatistics(request.query.group_by!);

    return reply.code(200).send(result);
  },
);

    app.get<{ Querystring: ListMentionsQuery }>(
  "/mentions",
  {
    schema: {
      querystring: {
        type: "object",
        additionalProperties: false,
        properties: {
            q: {
            type: "string",
            minLength: 1,
          },
            source: {
            type: "string",
            minLength: 1,
          },
            from: {
            type: "string",
            format: "date",
          },
            to: {
            type: "string",
            format: "date",
          },
            limit: {
            type: "integer",
            minimum: 1,
            maximum: 100,
            default: 20,
          },
          offset: {
            type: "integer",
            minimum: 0,
            default: 0,
          },
        },
      },
    },
  },
  async (request, reply) => {
    const limit = request.query.limit ?? 20;
    const offset = request.query.offset ?? 0;

    const result = await getMentions(limit, offset, {
      q: request.query.q,
      source: request.query.source,
      from: request.query.from,
      to: request.query.to,
    });

    return reply.code(200).send(result);
  },
);

  app.post<{ Body: BulkIngestBody }>(
    "/internal/mentions/bulk",
    {
      schema: {
        body: {
          type: "object",
          required: ["mentions"],
          additionalProperties: false,
          properties: {
            mentions: {
              type: "array",
              minItems: 1,
              items: {
                type: "object",
                required: [
                  "external_id",
                  "source",
                  "content",
                  "url",
                ],
                additionalProperties: false,
                properties: {
                  external_id: { type: "string", minLength: 1 },
                  source: { type: "string", minLength: 1 },
                  title: {
                    anyOf: [
                        { type: "string" },
                        { type: "null" },
                            ],
                        },
                  content: { type: "string", minLength: 1 },
                  url: { type: "string", minLength: 1 },
                  author: {
                    anyOf: [
                        { type: "string" },
                        { type: "null" },
                            ],
                        },
                  published_at: {
                    anyOf: [
                        { type: "string" },
                        { type: "number" },
                        { type: "null" },
                        ],
                    },
                  engagement: {
                    anyOf: [
                        { type: "string" },
                        { type: "number" },
                        { type: "null" },
                            ],
                        },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const result = await ingestMentions(request.body.mentions);

      return reply.code(200).send(result);
    },
  );
}