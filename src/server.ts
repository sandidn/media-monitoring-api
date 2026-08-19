import Fastify from "fastify"; //mengambil framework Fastify yang tadi kita install.

const app = Fastify({
  logger: true,//erarti Fastify akan memberikan log ketika server menerima request atau terjadi error. Ini berguna ketika development.
});

//membuar endpoint
app.get("/health", async () => {
  return {
    status: "ok",
  };
});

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