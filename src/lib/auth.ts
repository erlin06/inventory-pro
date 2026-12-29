import crypto from "node:crypto";
import { cookies } from "next/headers";
import { readDbState, toSafeUser } from "./db";
import { ApiError } from "./errors";
import type { AppDatabaseState, SafeUser } from "./types";

export const SESSION_COOKIE_NAME = "inventorypro_session";
const SESSION_TTL_SECONDS = 60 * 60 * 16; // 16-hour shift session

function getSessionSecret(): string {
  return (
    process.env.INVENTORYPRO_SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "inventorypro-production-hmac-secret-2026-tirana"
  );
}

interface SessionPayload {
  uid: string;
  exp: number;
}

export function signSessionToken(userId: string): string {
  const payload: SessionPayload = {
    uid: userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.uid || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = signSessionToken(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(
  preloadedState?: AppDatabaseState
): Promise<SafeUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const state = preloadedState ?? (await readDbState());
  const user = state.users.find((u) => u.id === payload.uid && u.isActive);
  if (!user) return null;
  return toSafeUser(user);
}

export async function requireAuth(
  preloadedState?: AppDatabaseState
): Promise<SafeUser> {
  const user = await getSessionUser(preloadedState);
  if (!user) {
    throw new ApiError(
      401,
      "Sesioni ka skaduar ose nuk jeni identifikuar. Ju lutem hyni në llogari."
    );
  }
  return user;
}

export async function requireManager(
  preloadedState?: AppDatabaseState
): Promise<SafeUser> {
  const user = await requireAuth(preloadedState);
  if (user.role !== "manager") {
    throw new ApiError(
      403,
      "Ky veprim është i rezervuar ekskluzivisht për rolin Menaxher."
    );
  }
  return user;
}

/**
 * Resolves the active location ID for an authenticated user:
 * - Non-managers locked to an `assignedLocationId` ALWAYS operate on their assigned branch.
 * - Managers (or unassigned staff) can select any active location.
 */
export function resolveActiveLocationId(
  state: AppDatabaseState,
  user: SafeUser,
  requestedLocationId?: string | null
): string {
  const activeLocs = state.locations.filter((l) => l.isActive);
  const fallbackId = activeLocs[0]?.id || state.locations[0]?.id || "";

  if (user.role !== "manager" && user.assignedLocationId) {
    const exists = activeLocs.find((l) => l.id === user.assignedLocationId);
    if (exists) return exists.id;
  }

  if (requestedLocationId) {
    const match = activeLocs.find((l) => l.id === requestedLocationId);
    if (match) return match.id;
  }

  if (user.assignedLocationId) {
    const assigned = activeLocs.find((l) => l.id === user.assignedLocationId);
    if (assigned) return assigned.id;
  }

  return fallbackId;
}
