import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { readDbState, toSafeUser } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { verifyPassword } from "@/lib/password";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body?.username || "")
      .trim()
      .toLowerCase();
    const password = String(body?.password || "");

    if (!username || !password) {
      throw new ApiError(
        400,
        "Ju lutem zgjidhni përdoruesin dhe shkruani fjalëkalimin."
      );
    }

    const state = await readDbState();
    const account = state.users.find(
      (u) => u.username.toLowerCase() === username
    );

    if (!account || !verifyPassword(password, account.passwordHash)) {
      throw new ApiError(401, "Përdoruesi ose fjalëkalimi nuk është i saktë.");
    }

    if (!account.isActive) {
      throw new ApiError(
        403,
        "Kjo llogari është e çaktivizuar. Kontaktoni Menaxherin."
      );
    }

    await setSessionCookie(account.id);

    return NextResponse.json({
      ok: true,
      user: toSafeUser(account),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
