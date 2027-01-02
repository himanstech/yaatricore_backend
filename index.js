import http from "http";
import app from "./app.js";
import { env, validateEnv } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { verifyCloudinary } from "./config/cloudinary.js";
import { initSocket } from "./config/socket.js";

async function startServer() {
  validateEnv();
  await connectDB();

  const cld = await verifyCloudinary();
  if (cld.ok) {
    console.log(`[Cloudinary] Connected: cloud_name=${cld.cloudName}`);
  } else {
    console.warn(`[Cloudinary] Warning: ${cld.error || "Check credentials"}`);
  }

  const server = http.createServer(app);
  const io = initSocket(server);

  server.listen(env.port, () => {
    console.log(`[Server] YatraCore Backend listening on http://localhost:${env.port}`);
    console.log(`[Server] API docs: http://localhost:${env.port}/api/docs`);
    console.log(`[Server] Health:   http://localhost:${env.port}/api/health`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    io.close();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((err) => {
  console.error("[Server] Failed to start:", err.message);
  process.exit(1);
});