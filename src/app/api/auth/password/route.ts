import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function POST(req: Request) {
  try {
    // Strict RBAC: ONLY Managers (`Menaxher`) can change passwords
    const manager = await requireManager();
    const body = await req.json();

    const targetUserId = body?.targetUserId
      ? String(body.targetUserId)
      : manager.id;
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");

    if (newPassword.length < 4) {
      throw new ApiError(
        400,
        "Fjalëkalimi i ri duhet të ketë të paktën 4 karaktere."
      );
    }

    await mutateDbState((state) => {
      const target = state.users.find((u) => u.id === targetUserId);
      if (!target) {
        throw new ApiError(404, "Përdoruesi nuk u gjet.");
      }

      // When changing own password without explicit admin override flag, verify current password
      if (target.id === manager.id && !body?.skipCurrentCheck) {
        if (!currentPassword || !verifyPassword(currentPassword, target.passwordHash)) {
          throw new ApiError(400, "Fjalëkalimi aktual nuk është i saktë.");
        }
      }

      target.passwordHash = hashPassword(newPassword);
      if (target.username === "admin") {
        state.showDefaultLoginHint = false;
      }
    });

    return NextResponse.json({
      ok: true,
      message: "Fjalëkalimi u përditësua me sukses.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
