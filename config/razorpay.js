import crypto from "crypto";
import Razorpay from "razorpay";
import { env } from "./env.js";
import { ApiError } from "../utils/helpers.js";

let razorpayInstance = null;

export function isRazorpayConfigured() {
  return Boolean(env.razorpay.keyId && env.razorpay.keySecret);
}

export function getRazorpayClient() {
  if (!isRazorpayConfigured()) {
    throw new ApiError(
      503,
      "Razorpay is not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
    );
  }
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.razorpay.keyId,
      key_secret: env.razorpay.keySecret,
    });
  }
  return razorpayInstance;
}

export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!isRazorpayConfigured() || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac("sha256", env.razorpay.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const signatureBuf = Buffer.from(String(signature), "utf8");
  if (expectedBuf.length !== signatureBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, signatureBuf);
}

export function verifyWebhookSignature(rawBody, signature) {
  if (!env.razorpay.webhookSecret || !rawBody || !signature) return false;
  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), "utf8");
  const expected = crypto
    .createHmac("sha256", env.razorpay.webhookSecret)
    .update(bodyBuf)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const signatureBuf = Buffer.from(String(signature), "utf8");
  if (expectedBuf.length !== signatureBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, signatureBuf);
}

export function mapRazorpayMethod(payment) {
  if (!payment || !payment.method) return "Razorpay";
  const m = String(payment.method).toLowerCase();
  if (m === "upi") {
    const vpa = payment.vpa ? ` (${payment.vpa})` : "";
    return `Razorpay · UPI${vpa}`;
  }
  if (m === "card") {
    const net = payment.card?.network ? ` (${payment.card.network})` : "";
    return `Razorpay · Card${net}`;
  }
  if (m === "netbanking") {
    const bank = payment.bank ? ` (${payment.bank})` : "";
    return `Razorpay · Netbanking${bank}`;
  }
  if (m === "wallet") {
    const wallet = payment.wallet ? ` (${payment.wallet})` : "";
    return `Razorpay · Wallet${wallet}`;
  }
  return `Razorpay · ${payment.method.toUpperCase()}`;
}

export function extractRazorpayErrorMessage(err, fallback = "Razorpay request failed.") {
  return (
    err?.error?.description ||
    err?.error?.reason ||
    err?.description ||
    err?.message ||
    fallback
  );
}
