/**
 * Creates the MongoDB database, all collections, and syncs every index by code.
 * Usage: npm run db:init
 */
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import * as models from "../models/index.js";

export async function initDatabase() {
  await connectDB();
  const db = mongoose.connection.db;

  const existingCollections = new Set(
    (await db.listCollections().toArray()).map((c) => c.name)
  );

  const modelList = Object.values(models);
  console.log(`\n[DB Init] Initializing database "${db.databaseName}" with ${modelList.length} collections...\n`);

  for (const Model of modelList) {
    const colName = Model.collection.collectionName;
    if (!existingCollections.has(colName)) {
      await db.createCollection(colName);
      console.log(`  [+] Created collection: ${colName}`);
    } else {
      console.log(`  [=] Collection exists:  ${colName}`);
    }
    await Model.syncIndexes();
    console.log(`      Indexes synced for: ${colName}`);
  }

  console.log(`\n[DB Init] Database "${db.databaseName}" is ready!\n`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  initDatabase()
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[DB Init] Error:", err);
      process.exit(1);
    });
}
