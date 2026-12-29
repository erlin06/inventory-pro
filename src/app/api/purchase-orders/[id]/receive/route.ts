import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { makeId, mutateDbState, syncInventoryAlert } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const manager = await requireManager();
    const { id } = await params;

    const po = await mutateDbState((state) => {
      const target = state.purchaseOrders.find((p) => p.id === id);
      if (!target) {
        throw new ApiError(404, "Porosia e furnizimit nuk u gjet.");
      }
      if (target.status === "RECEIVED") {
        throw new ApiError(400, "Kjo porosi është pranuar tashmë në stok.");
      }

      const nowIso = new Date().toISOString();
      const invMap = new Map(state.inventory.map((i) => [i.id, i]));

      for (const line of target.items) {
        const inv = invMap.get(line.inventoryItemId);
        if (!inv) continue;
        inv.onHand = Number((inv.onHand + line.qtyUnits).toFixed(4));
        if (line.unitCost > 0) {
          inv.unitCost = line.unitCost;
        }
        inv.updatedAt = nowIso;

        state.ledger.unshift({
          id: makeId("led"),
          locationId: target.locationId,
          inventoryItemId: inv.id,
          inventoryItemName: inv.name,
          baseUnit: inv.baseUnit,
          type: "RESTOCK",
          qtyDelta: line.qtyUnits,
          balanceAfter: inv.onHand,
          unitCostSnapshot: line.unitCost,
          referenceId: target.poNumber,
          note: `Pranim furnizimi ${target.poNumber} (${target.supplierName})`,
          createdByName: manager.fullName,
          createdAt: nowIso,
        });

        syncInventoryAlert(state, inv, nowIso);
      }

      target.status = "RECEIVED";
      target.receivedAt = nowIso;
      return target;
    });

    return NextResponse.json({ ok: true, purchaseOrder: po });
  } catch (err) {
    return handleApiError(err);
  }
}
