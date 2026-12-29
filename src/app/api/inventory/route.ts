import { NextResponse } from "next/server";
import { requireManager, resolveActiveLocationId } from "@/lib/auth";
import { makeId, mutateDbState, syncInventoryAlert } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { BaseUnit, InventoryItem } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const manager = await requireManager();
    const body = await req.json();

    const name = String(body?.name || "").trim();
    if (!name) {
      throw new ApiError(400, "Emri i artikullit të stokut është i detyrueshëm.");
    }

    const rawUnit = String(body?.baseUnit || "pcs");
    const baseUnit: BaseUnit =
      rawUnit === "g" || rawUnit === "ml" ? rawUnit : "pcs";

    const item = await mutateDbState((state) => {
      const locationId = resolveActiveLocationId(
        state,
        manager,
        body?.locationId ? String(body.locationId) : null
      );
      const nowIso = new Date().toISOString();
      const onHand = Math.max(0, Number(body?.onHand) || 0);
      const reorderPoint = Math.max(0, Number(body?.reorderPoint) || 0);
      const parLevel = Math.max(
        reorderPoint,
        Number(body?.parLevel) || reorderPoint * 2 || 20
      );
      const unitCost = Math.max(0, Number(body?.unitCost) || 0);

      const created: InventoryItem = {
        id: makeId("inv"),
        locationId,
        name,
        sku:
          String(body?.sku || "").trim() ||
          `STK-${Math.floor(1000 + Math.random() * 9000)}`,
        category: String(body?.category || "Të përgjithshme").trim(),
        baseUnit,
        onHand,
        reorderPoint,
        parLevel,
        unitCost,
        packSize: Math.max(1, Number(body?.packSize) || 1),
        packName: String(body?.packName || "Njësi").trim(),
        supplierId: body?.supplierId ? String(body.supplierId) : null,
        updatedAt: nowIso,
      };

      state.inventory.push(created);

      if (onHand > 0) {
        state.ledger.unshift({
          id: makeId("led"),
          locationId,
          inventoryItemId: created.id,
          inventoryItemName: created.name,
          baseUnit: created.baseUnit,
          type: "AUDIT",
          qtyDelta: onHand,
          balanceAfter: onHand,
          unitCostSnapshot: created.unitCost,
          referenceId: null,
          note: "Gjendja fillestare e artikullit",
          createdByName: manager.fullName,
          createdAt: nowIso,
        });
      }

      syncInventoryAlert(state, created, nowIso);
      return created;
    });

    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
