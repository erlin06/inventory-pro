import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState, syncInventoryAlert } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { BaseUnit } from "@/lib/types";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireManager();
    const { id } = await params;
    const body = await req.json();

    const item = await mutateDbState((state) => {
      const target = state.inventory.find((i) => i.id === id);
      if (!target) {
        throw new ApiError(404, "Artikulli i stokut nuk u gjet.");
      }

      if (typeof body?.name === "string" && body.name.trim()) {
        target.name = body.name.trim();
      }
      if (typeof body?.sku === "string") target.sku = body.sku.trim();
      if (typeof body?.category === "string" && body.category.trim()) {
        target.category = body.category.trim();
      }
      if (
        body?.baseUnit === "g" ||
        body?.baseUnit === "ml" ||
        body?.baseUnit === "pcs"
      ) {
        target.baseUnit = body.baseUnit as BaseUnit;
      }
      if (body?.reorderPoint !== undefined) {
        target.reorderPoint = Math.max(0, Number(body.reorderPoint) || 0);
      }
      if (body?.parLevel !== undefined) {
        target.parLevel = Math.max(0, Number(body.parLevel) || 0);
      }
      if (body?.unitCost !== undefined) {
        target.unitCost = Math.max(0, Number(body.unitCost) || 0);
      }
      if (body?.packSize !== undefined) {
        target.packSize = Math.max(1, Number(body.packSize) || 1);
      }
      if (typeof body?.packName === "string") {
        target.packName = body.packName.trim() || "Njësi";
      }
      if (body?.supplierId !== undefined) {
        target.supplierId = body.supplierId ? String(body.supplierId) : null;
      }

      target.updatedAt = new Date().toISOString();
      syncInventoryAlert(state, target, target.updatedAt);
      return target;
    });

    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireManager();
    const { id } = await params;

    await mutateDbState((state) => {
      const idx = state.inventory.findIndex((i) => i.id === id);
      if (idx === -1) {
        throw new ApiError(404, "Artikulli i stokut nuk u gjet.");
      }
      const usedByProduct = state.products.find((p) =>
        p.recipe.some((r) => r.inventoryItemId === id)
      );
      if (usedByProduct) {
        throw new ApiError(
          400,
          `Artikulli përdoret në recetën e produktit "${usedByProduct.name}". Hiqeni nga receta përpara fshirjes.`
        );
      }
      state.inventory.splice(idx, 1);
      state.alerts = state.alerts.filter((a) => a.inventoryItemId !== id);
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
