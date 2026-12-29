import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { makeId, mutateDbState, toSafeUser } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import type { UserAccount, UserRole } from "@/lib/types";

export async function POST(req: Request) {
  try {
    await requireManager();
    const body = await req.json();

    const fullName = String(body?.fullName || "").trim();
    const username = String(body?.username || "")
      .trim()
      .toLowerCase();
    const password = String(body?.password || "");
    const rawRole = String(body?.role || "waiter");
    const role: UserRole =
      rawRole === "manager" || rawRole === "cashier" ? rawRole : "waiter";

    if (!fullName || !username) {
      throw new ApiError(
        400,
        "Emri i plotë dhe përdoruesi (username) janë të detyrueshëm."
      );
    }
    if (password.length < 4) {
      throw new ApiError(
        400,
        "Fjalëkalimi duhet të ketë të paktën 4 karaktere."
      );
    }

    const createdUser = await mutateDbState((state) => {
      if (state.users.some((u) => u.username.toLowerCase() === username)) {
        throw new ApiError(400, `Përdoruesi "${username}" ekziston tashmë.`);
      }

      const account: UserAccount = {
        id: makeId("usr"),
        username,
        fullName,
        role,
        passwordHash: hashPassword(password),
        assignedLocationId: body?.assignedLocationId
          ? String(body.assignedLocationId)
          : null,
        isActive: true,
        createdAt: new Date().toISOString(),
      };

      state.users.push(account);
      return toSafeUser(account);
    });

    return NextResponse.json({ ok: true, user: createdUser });
  } catch (err) {
    return handleApiError(err);
  }
}
