import { User, Admin } from "../models/index.js";
import { verifyUserToken, verifyAdminToken } from "../utils/jwt.js";
import { ApiError } from "../utils/helpers.js";

function extractBearer(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return null;
}

export async function protectUser(req, _res, next) {
  try {
    const token = extractBearer(req);
    if (!token) throw new ApiError(401, "Authentication required. Please sign in.");
    const payload = verifyUserToken(token);
    const user = await User.findOne({ _id: payload.sub, status: "Active" });
    if (!user) throw new ApiError(401, "User account not found or deleted.");
    req.user = user;
    next();
  } catch (err) {
    if (err.isOperational) return next(err);
    next(new ApiError(401, "Invalid or expired user token."));
  }
}

export async function optionalUser(req, _res, next) {
  try {
    const token = extractBearer(req);
    if (token) {
      const payload = verifyUserToken(token);
      const user = await User.findOne({ _id: payload.sub, status: "Active" });
      if (user) req.user = user;
    }
  } catch (_err) {
    // Ignore invalid optional token
  }
  next();
}

export async function optionalAdmin(req, _res, next) {
  try {
    const token = extractBearer(req);
    if (token) {
      const payload = verifyAdminToken(token);
      const admin = await Admin.findOne({ _id: payload.sub, status: "Active" });
      if (admin) req.admin = admin;
    }
  } catch (_err) {
    // Ignore invalid optional admin token
  }
  next();
}

export async function protectAdmin(req, _res, next) {
  try {
    const token = extractBearer(req);
    if (!token) throw new ApiError(401, "Admin authentication required.");
    const payload = verifyAdminToken(token);
    const admin = await Admin.findOne({ _id: payload.sub, status: "Active" });
    if (!admin) throw new ApiError(401, "Admin account not found or inactive.");
    req.admin = admin;
    next();
  } catch (err) {
    if (err.isOperational) return next(err);
    next(new ApiError(401, "Invalid or expired admin token."));
  }
}

export function requireSuperAdmin(req, _res, next) {
  if (!req.admin || req.admin.role !== "Super Admin") {
    return next(new ApiError(403, "Super Admin privileges required."));
  }
  next();
}
