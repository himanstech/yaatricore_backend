import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function signUserToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), email: user.email, typ: "user" },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

export function verifyUserToken(token) {
  const payload = jwt.verify(token, env.jwt.secret);
  if (payload.typ !== "user") throw new Error("Invalid user token type");
  return payload;
}

export function signAdminToken(admin) {
  return jwt.sign(
    { sub: admin._id.toString(), email: admin.email, role: admin.role, typ: "admin" },
    env.jwt.adminSecret,
    { expiresIn: env.jwt.adminExpiresIn }
  );
}

export function verifyAdminToken(token) {
  const payload = jwt.verify(token, env.jwt.adminSecret);
  if (payload.typ !== "admin") throw new Error("Invalid admin token type");
  return payload;
}
