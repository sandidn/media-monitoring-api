import type { FastifyInstance } from "fastify";
import type { RawMention } from "../mentions/normalize.js";
import { ingestMentions } from "../mentions/service.js";

type BulkIngestBody = {
  mentions: RawMention[];
};

export async function mentionRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.post<{ Body: BulkIngestBody }>(
    "/mentions/bulk",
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