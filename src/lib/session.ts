import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";

const COOKIE_NAME = "session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET is missing or too short");
  }
  return new TextEncoder().encode(secret);
}

// The ticket stores ONLY the user id. The role is always read from the database.
export async function createSession(userId: number) {
  const token = await new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(getKey());

  const hdrs = await headers();
  const proto = hdrs.get("x-forwarded-proto");
  const host = hdrs.get("host") ?? "";
  const isLocalHttp =
    proto !== "https" &&
    (host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]"));

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !isLocalHttp,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function getSession(): Promise<{ userId: number } | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getKey(), {
      algorithms: ["HS256"],
    });
    if (typeof payload.userId !== "number" || !Number.isInteger(payload.userId) || payload.userId <= 0) {
      return null;
    }
    return { userId: payload.userId };
  } catch {
    return null; // forged, expired or broken ticket
  }
}

export async function destroySession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}