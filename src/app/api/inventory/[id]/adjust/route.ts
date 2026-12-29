import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { makeId, mutateDbState, syncInventoryAlert } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { LedgerEntryType } from "@/lib/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json();

    const mode = body?.mode === "SET_EXACT" ? "SET_EXACT" : "DELTA";
    const rawType = String(body?.type || "WASTE");
    const entryType: LedgerEntryType =
      rawType === "AUDIT" || rawType === "RESTOCK" ? rawType : "WASTE";

    // Strict RBAC: Only Managers can perform physical stock audits / exact stock overrides
    if ((mode === "SET_EXACT" || entryType !== "WASTE") && user.role !== "manager") {
      throw new ApiError(
        403,
        "Vetëm Menaxheri mund të kryejë rregullime inventari ose numërim fizik."
      );
    }

    const item = await mutateDbState((state) => {
      const target = state.inventory.find((i) => i.id === id);
      if (!target) {
        throw new ApiError(404, "Artikulli nuk u gjet në stok.");
      }

      const nowIso = new Date().toISOString();
      const val = Number(body?.value);
      if (!Number.isFinite(val)) {
        throw new ApiError(400, "Sasia nuk është e vlefshme.");
      }

      let newBalance = target.onHand;
      let delta = 0;

      if (mode === "SET_EXACT") {
        if (val < 0) {
          throw new ApiError(400, "Stoku fizik nuk mund të jetë negativ.");
        }
        delta = Number((val - target.onHand).toFixed(4));
        newBalance = Number(val.toFixed(4));
      } else {
        // For WASTE, ensure negative delta even if positive number passed
        delta =
          entryType === "WASTE" ? -Math.abs(val) : Number(val.toFixed(4));
        newBalance = Number(Math.max(0, target.onHand + delta).toFixed(4));
        delta = Number((newBalance - target.onHand).toFixed(4));
      }

      target.onHand = newBalance;
      target.updatedAt = nowIso;

      state.ledger.unshift({
        id: makeId("led"),
        locationId: target.locationId,
        inventoryItemId: target.id,
        inventoryItemName: target.name,
        baseUnit: target.baseUnit,
        type: entryType,
        qtyDelta: delta,
        balanceAfter: target.onHand,
        unitCostSnapshot: target.unitCost,
        referenceId: null,
        note:
          String(body?.note || "").trim() ||
          (entryType === "WASTE" ? "Firo operacionale" : "Numërim fizik inventari"),
        createdByName: user.fullName,
        createdAt: nowIso,
      });

      syncInventoryAlert(state, target, nowIso);
      return target;
    });

    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
