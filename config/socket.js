import { Server } from "socket.io";
import { env } from "./env.js";
import { verifyAdminToken, verifyUserToken } from "../utils/jwt.js";

let io = null;

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (env.corsOrigins.includes(origin) || env.corsOrigins.includes("*")) return true;
  if (!env.isProd && /^http:\/\/localhost:\d+$/.test(origin)) return true;
  return false;
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, cb) => {
        if (isOriginAllowed(origin)) return cb(null, true);
        return cb(new Error(`Socket CORS blocked origin: ${origin}`));
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
  });

  io.use((socket, next) => {
    const authToken =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization?.startsWith("Bearer ")
        ? socket.handshake.headers.authorization.slice(7).trim()
        : null);

    socket.data.role = "guest";
    socket.data.userId = null;

    if (authToken) {
      try {
        const adminPayload = verifyAdminToken(authToken);
        socket.data.role = "admin";
        socket.data.userId = adminPayload.sub;
        return next();
      } catch {
        // Not an admin token — try user token next
      }
      try {
        const userPayload = verifyUserToken(authToken);
        socket.data.role = "user";
        socket.data.userId = userPayload.sub;
      } catch {
        // Proceed as unauthenticated public guest
      }
    }
    return next();
  });

  io.on("connection", (socket) => {
    socket.join("public");

    if (socket.data.role === "admin") {
      socket.join("admin");
    } else if (socket.data.role === "user" && socket.data.userId) {
      socket.join(`user:${socket.data.userId}`);
    }

    // Allow client to re-auth on same socket after login/logout without leaking rooms
    socket.on("auth:sync", ({ token } = {}) => {
      socket.leave("admin");
      if (socket.data.userId) {
        socket.leave(`user:${socket.data.userId}`);
      }
      socket.data.role = "guest";
      socket.data.userId = null;

      if (!token) return;
      try {
        const adminPayload = verifyAdminToken(token);
        socket.data.role = "admin";
        socket.data.userId = adminPayload.sub;
        socket.join("admin");
        return;
      } catch {
        // ignore
      }
      try {
        const userPayload = verifyUserToken(token);
        socket.data.role = "user";
        socket.data.userId = userPayload.sub;
        socket.join(`user:${userPayload.sub}`);
      } catch {
        // ignore
      }
    });
  });

  console.log("[Socket.IO] Initialized");
  return io;
}

export function getIO() {
  return io;
}

export function emitPublic(event, payload) {
  if (!io) return;
  io.to("public").emit(event, payload);
}

export function emitAdmin(event, payload) {
  if (!io) return;
  io.to("admin").emit(event, payload);
}

export function emitUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitDashboardRefresh(reason = "") {
  if (!io) return;
  io.to("admin").emit("dashboard:refresh", { reason, at: new Date().toISOString() });
}
