import Fastify from "fastify"; //mengambil framework Fastify yang tadi kita install.
import { pool } from "./db.js";
import { mentionRoutes } from "./routes/mentions.js";

const app = Fastify({
  logger: true,//erarti Fastify akan memberikan log ketika server menerima request atau terjadi error. Ini berguna ketika development.
});

//membuar endpoint
app.get("/health", async () => {
  return {
    status: "ok",
  };
});

// Health check database
app.get("/health/db", async () => {
  const result = await pool.query("SELECT 1 AS ok");

  return {
    status: "ok",
    database: result.rows[0].ok === 1 ? "connected" : "error",
  };
});

await mentionRoutes(app);

//koneksi server
const start = async () => {
  try {
    await app.listen({
      port: 3000,
      host: "0.0.0.0",
    });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();