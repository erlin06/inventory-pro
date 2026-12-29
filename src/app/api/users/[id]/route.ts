import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState, toSafeUser } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import type { UserRole } from "@/lib/types";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireManager();
    const { id } = await params;
    const body = await req.json();

    const updated = await mutateDbState((state) => {
      const target = state.users.find((u) => u.id === id);
      if (!target) {
        throw new ApiError(404, "Llogaria e stafit nuk u gjet.");
      }

      if (typeof body?.fullName === "string" && body.fullName.trim()) {
        target.fullName = body.fullName.trim();
      }

      if (
        body?.role === "manager" ||
        body?.role === "waiter" ||
        body?.role === "cashier"
      ) {
        const nextRole = body.role as UserRole;
        if (target.role === "manager" && nextRole !== "manager") {
          const activeManagers = state.users.filter(
            (u) => u.isActive && u.role === "manager"
          );
          if (activeManagers.length <= 1) {
            throw new ApiError(
              400,
              "Duhet të mbetet të paktën 1 Menaxher aktiv në sistem."
            );
          }
        }
        target.role = nextRole;
      }

      if (body?.assignedLocationId !== undefined) {
        target.assignedLocationId = body.assignedLocationId
          ? String(body.assignedLocationId)
          : null;
      }

      if (typeof body?.isActive === "boolean") {
        if (!body.isActive && target.role === "manager") {
          const activeManagers = state.users.filter(
            (u) => u.isActive && u.role === "manager"
          );
          if (activeManagers.length <= 1) {
            throw new ApiError(
              400,
              "Nuk mund të çaktivizoni Menaxherin e vetëm aktiv."
            );
          }
        }
        target.isActive = body.isActive;
      }

      if (typeof body?.newPassword === "string" && body.newPassword.length > 0) {
        if (body.newPassword.length < 4) {
          throw new ApiError(
            400,
            "Fjalëkalimi i ri duhet të ketë të paktën 4 karaktere."
          );
        }
        target.passwordHash = hashPassword(body.newPassword);
      }

      return toSafeUser(target);
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const manager = await requireManager();
    const { id } = await params;

    await mutateDbState((state) => {
      const idx = state.users.findIndex((u) => u.id === id);
      if (idx === -1) {
        throw new ApiError(404, "Përdoruesi nuk u gjet.");
      }
      if (state.users[idx].id === manager.id) {
        throw new ApiError(
          400,
          "Nuk mund të fshini llogarinë tuaj aktuale."
        );
      }
      if (state.users[idx].role === "manager") {
        const activeManagers = state.users.filter(
          (u) => u.isActive && u.role === "manager"
        );
        if (activeManagers.length <= 1) {
          throw new ApiError(
            400,
            "Duhet të mbetet të paktën 1 Menaxher aktiv."
          );
        }
      }
      state.users.splice(idx, 1);
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
