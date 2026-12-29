import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);

export async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }
  const conn = await mongoose.connect(env.mongodbUri, {
    dbName: env.mongodbDbName,
    autoIndex: true,
    serverSelectionTimeoutMS: 15000,
  });
  console.log(`[MongoDB] Connected: ${conn.connection.host} / db: ${conn.connection.name}`);
  return conn;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  console.log("[MongoDB] Disconnected");
}

export function getDbStatus() {
  const stateMap = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return {
    state: stateMap[mongoose.connection.readyState] || "unknown",
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
  };
}
