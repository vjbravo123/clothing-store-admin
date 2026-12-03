import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import Admin from "@/models/Admin";

export const SESSION_COOKIE = "admin_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type Session = { email: string; name: string; source: "env" | "db" };

function secretKey() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to a random string of 32+ characters");
  return new TextEncoder().encode(s);
}

export async function createSession(session: Session) {
  const token = await new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function getSession(): Promise<Session | null> {
  try {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secretKey());
    return { email: String(payload.email), name: String(payload.name ?? "Admin"), source: payload.source === "db" ? "db" : "env" };
  } catch {
    return null;
  }
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

function safeEqual(a: string, b: string) {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

/** 1) admins stored in MongoDB, 2) temporary starter credentials from env. */
export async function verifyCredentials(emailRaw: string, password: string): Promise<Session | null> {
  const email = emailRaw.trim().toLowerCase();

  try {
    await connectDB();
    const admin: any = await Admin.findOne({ email }).lean();
    if (admin && (await bcrypt.compare(password, admin.passwordHash))) {
      return { email, name: admin.name || "Admin", source: "db" };
    }
  } catch {
    // DB not reachable / not configured yet – fall through to the temporary login
  }

  const tempEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const tempPassword = process.env.ADMIN_PASSWORD;
  if (tempEmail && tempPassword && safeEqual(email, tempEmail) && safeEqual(password, tempPassword)) {
    return { email, name: "Admin", source: "env" };
  }
  return null;
}
