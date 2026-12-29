import crypto from "crypto";
import { CITY_TO_STATE } from "../config/constants.js";

export class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getInitials(name) {
  const parts = String(name || "YC")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "YC";
  const first = parts[0][0] || "Y";
  const second = parts[1] ? parts[1][0] : parts[0][1] || "C";
  return (first + second).toUpperCase();
}

export function isGenderPricedCategory(category) {
  return category === "Group Experiences" || category === "Things to Do";
}

export function getBaseUnitPrice(event) {
  if (!event) return 0;
  if (isGenderPricedCategory(event.category)) {
    const male = event.malePrice ?? event.price ?? 0;
    const female = event.femalePrice ?? event.price ?? 0;
    return Math.min(male, female);
  }
  return event.price || 0;
}

/**
 * Matches YatraCore website checkout formula (5% platform fee + 18% GST on fee + round-off)
 * AND CMS legacy 5% GST record field.
 */
export function calculateBookingPrice({ unitPrice, qty = 1, maleCount = 0, femaleCount = 0, event = null }) {
  let baseAmount = 0;
  if (event && isGenderPricedCategory(event.category) && (maleCount > 0 || femaleCount > 0)) {
    const mPrice = event.malePrice ?? event.price ?? 0;
    const fPrice = event.femalePrice ?? event.price ?? 0;
    baseAmount = Number((maleCount * mPrice + femaleCount * fPrice).toFixed(2));
  } else {
    const safeQty = Math.max(1, Number(qty || 1));
    const safePrice = Number(unitPrice ?? (event ? event.price : 0));
    baseAmount = Number((safePrice * safeQty).toFixed(2));
  }

  const platformFee = Number((0.05 * baseAmount).toFixed(2));
  const gstOnFee = Number((0.18 * platformFee).toFixed(2));
  const rawTotal = baseAmount + platformFee + gstOnFee;
  const amountPaid = Math.round(rawTotal);
  const roundOff = Number((amountPaid - rawTotal).toFixed(2));
  const gstAmount = Math.round(0.05 * baseAmount);

  return {
    baseAmount,
    ticketPrice: baseAmount,
    platformFee,
    spotlyteFee: platformFee,
    gstOnFee,
    gstAmount,
    roundOff,
    totalAmount: amountPaid,
    amountPaid,
  };
}

export function getStateForCity(city, explicitState) {
  return explicitState || CITY_TO_STATE[city] || "West Bengal";
}

export function formatDateLabel(date = new Date()) {
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTimeLabel(date = new Date()) {
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function calculateSeoMetrics(blog) {
  const content = String(blog?.content || "");
  const blockText = Array.isArray(blog?.contentBlocks)
    ? blog.contentBlocks.map((b) => b.text || (b.items || []).join(" ")).join(" ")
    : "";
  const combined = content.trim() || blockText.trim();
  const words = combined ? combined.split(/\s+/).length : 0;
  const readMin = Math.max(1, Math.ceil(words / 200));

  const kw = String(blog?.focusKeyword || "").trim().toLowerCase();
  const metaTitle = String(blog?.metaTitle || blog?.title || "").trim();
  const metaDesc = String(blog?.metaDesc || blog?.excerpt || "").trim();

  const checks = [
    { label: "Meta title is 30–60 characters", pass: metaTitle.length >= 30 && metaTitle.length <= 60 },
    { label: "Meta description is 120–160 characters", pass: metaDesc.length >= 120 && metaDesc.length <= 160 },
    { label: "Focus keyword in title", pass: Boolean(kw && String(blog?.title || "").toLowerCase().includes(kw)) },
    { label: "Focus keyword in meta description", pass: Boolean(kw && metaDesc.toLowerCase().includes(kw)) },
    { label: "Uses at least one H2 subheading", pass: /^##\s+/m.test(combined) || (blog?.contentBlocks || []).some((b) => b.type === "h2") },
    { label: "600+ words of body text", pass: words >= 600 },
    { label: "Links to a service page or has a call CTA", pass: /\[[^\]]+\]\([^)]+\)/.test(combined) || (blog?.contentBlocks || []).some((b) => b.type === "cta") },
  ];

  return {
    words,
    readTime: `${readMin} min read`,
    checks,
    score: checks.filter((c) => c.pass).length,
    total: checks.length,
  };
}

export function generateId(prefix) {
  const rand = crypto.randomBytes(3).toString("hex");
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function generateNumericCode(prefix, digits = 4) {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits) - 1;
  return `${prefix}-${crypto.randomInt(min, max + 1)}`;
}

export function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

export function escapeCsvCell(val) {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export function isValidObjectId(val) {
  return /^[a-f\d]{24}$/i.test(String(val || ""));
}
