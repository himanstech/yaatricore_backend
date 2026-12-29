import { v2 as cloudinary } from "cloudinary";
import { env } from "./env.js";

cloudinary.config({
  cloud_name: env.cloudinary.cloudName,
  api_key: env.cloudinary.apiKey,
  api_secret: env.cloudinary.apiSecret,
  secure: true,
});

export function isCloudinaryConfigured() {
  return Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);
}

export async function verifyCloudinary() {
  if (!isCloudinaryConfigured()) {
    return { ok: false, error: "Cloudinary credentials missing" };
  }
  try {
    const res = await cloudinary.api.ping();
    return { ok: res.status === "ok", cloudName: env.cloudinary.cloudName, status: res.status };
  } catch (err) {
    return { ok: false, cloudName: env.cloudinary.cloudName, error: err.message };
  }
}

export { cloudinary };
