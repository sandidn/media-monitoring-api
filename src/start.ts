import { buildApp } from "./server.js"; 
import { pool } from "./db.js"; 
const start = async () => { 
    const app = await buildApp(); 
    try { await app.listen({
         port: 3000, 
         host: "0.0.0.0", 
        }); 
        const shutdown = async (signal: string) => { 
            app.log.info(`Received ${signal}, 
                shutting down`); 
                try { 
                    await app.close(); await pool.end(); 
                    app.log.info("Shutdown complete"); 
                    process.exit(0); 
                } catch (error) { 
                    app.log.error(error, "Shutdown failed"); 
                    process.exit(1); 
                } 
            }; 
            process.once("SIGINT", () => { 
                void shutdown("SIGINT"); 
            }); 
            process.once("SIGTERM", () => { 
                void shutdown("SIGTERM"); 
            }); 
        } catch (error) { 
            app.log.error(error); 
            await pool.end(); 
            process.exit(1); 
        } 
    }; 
    void start();