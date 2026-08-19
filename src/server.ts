import Fastify from "fastify";
import { pool } from "./db.js";
import { mentionRoutes } from "./routes/mentions.js";

export async function buildApp() {
  const app = Fastify({
    logger: true,
  });

  app.get("/health", async () => {
    return {
      status: "ok",
    };
  });

  app.get("/health/db", async () => {
    const result = await pool.query("SELECT 1 AS ok");

    return {
      status: "ok",
      database: result.rows[0].ok === 1 ? "connected" : "error",
    };
  });

  await mentionRoutes(app);

  return app;
}