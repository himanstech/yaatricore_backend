import dotenv from "dotenv";

dotenv.config();

const parseOrigins = (raw) =>
  (raw || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

export const env = {
  port: parseInt(process.env.PORT || "5001", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: process.env.NODE_ENV === "production",
  mongodbUri: process.env.MONGODB_URI || "",
  mongodbDbName: process.env.MONGODB_DB_NAME || "",
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    apiKey: process.env.CLOUDINARY_API_KEY || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET || "",
    baseFolder: process.env.CLOUDINARY_BASE_FOLDER || "",
  },
  jwt: {
    secret: process.env.JWT_SECRET || "",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    adminSecret: process.env.ADMIN_JWT_SECRET || "",
    adminExpiresIn: process.env.ADMIN_JWT_EXPIRES_IN || "1d",
  },
  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || "",
    keySecret: process.env.RAZORPAY_KEY_SECRET || "",
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  },
  defaults: {
    adminEmail: (process.env.DEFAULT_ADMIN_EMAIL || "").toLowerCase(),
    adminPassword: process.env.DEFAULT_ADMIN_PASSWORD || "",
    userEmail: (process.env.DEFAULT_USER_EMAIL || "").toLowerCase(),
    userPassword: process.env.DEFAULT_USER_PASSWORD || "",
    adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL || "",
    supportEmail: process.env.SITE_SUPPORT_EMAIL || "",
  },
};

export function validateEnv() {
  const missing = [];
  if (!env.mongodbUri) missing.push("MONGODB_URI");
  if (!env.mongodbDbName) missing.push("MONGODB_DB_NAME");
  if (!env.cloudinary.cloudName) missing.push("CLOUDINARY_CLOUD_NAME");
  if (!env.cloudinary.apiKey) missing.push("CLOUDINARY_API_KEY");
  if (!env.cloudinary.apiSecret) missing.push("CLOUDINARY_API_SECRET");
  if (!env.cloudinary.baseFolder) missing.push("CLOUDINARY_BASE_FOLDER");
  if (!env.jwt.secret) missing.push("JWT_SECRET");
  if (!env.jwt.adminSecret) missing.push("ADMIN_JWT_SECRET");
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}
