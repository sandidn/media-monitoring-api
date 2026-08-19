import Fastify, { type FastifyError } from "fastify"; 
import { pool } from "./db.js"; 
import { mentionRoutes } from "./routes/mentions.js"; 

export async function buildApp() { 
    const app = Fastify({ 
        logger: true, 
    }); 

    app.addHook("onSend", async (request, reply) => {
  reply.header("x-request-id", request.id);
});
    
    app.setErrorHandler((error: FastifyError, request, reply) => { 
        if (error.validation) { 
            return reply.code(400).send({ 
                error: { code: "VALIDATION_ERROR", 
                    message: "Request validation failed", 
                }, 
            }); 
        } 
        request.log.error(error); 
        return reply.code(500).send({ 
            error: { code: "INTERNAL_SERVER_ERROR", 
                message: "Internal server error", 
            }, 
        }); 
    }); 
    
    app.get("/health", async () => { return { 
        status: "ok", 
    }; 
}); 

app.get("/health/db", async (_request, reply) => { 
    try { 
        const result = await pool.query("SELECT 1 AS ok"); 
        return { 
            status: "ok", 
            database: result.rows[0].ok === 1 ? "connected" : "error", 
        }; 
    } catch (error) { 
        app.log.error(error, "Database health check failed"); 
        return reply.code(503).send({ 
            status: "error", 
            database: "disconnected", 
        }); 
    } 
}); 
await mentionRoutes(app); 
return app; 
}