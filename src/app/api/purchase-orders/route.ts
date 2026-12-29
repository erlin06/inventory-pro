import { NextResponse } from "next/server";
import { requireManager, resolveActiveLocationId } from "@/lib/auth";
import { makeId, mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { PurchaseOrder, PurchaseOrderLine } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const manager = await requireManager();
    const body = await req.json();

    const rawItems: Array<{
      inventoryItemId: string;
      qtyUnits: number;
      unitCost?: number;
      packInfo?: string;
    }> = Array.isArray(body?.items) ? body.items : [];

    if (rawItems.length === 0) {
      throw new ApiError(400, "Shtoni të paktën 1 artikull për porosinë e furnizimit.");
    }

    const po = await mutateDbState((state) => {
      const locationId = resolveActiveLocationId(
        state,
        manager,
        body?.locationId ? String(body.locationId) : null
      );
      const invMap = new Map(
        state.inventory
          .filter((i) => i.locationId === locationId)
          .map((i) => [i.id, i])
      );

      const lines: PurchaseOrderLine[] = rawItems.map((it) => {
        const inv = invMap.get(String(it.inventoryItemId));
        if (!inv) {
          throw new ApiError(404, "Artikulli i stokut nuk u gjet.");
        }
        const qtyUnits = Math.max(0.01, Number(it.qtyUnits) || 0);
        const unitCost =
          it.unitCost !== undefined && Number(it.unitCost) >= 0
            ? Number(it.unitCost)
            : inv.unitCost;
        return {
          inventoryItemId: inv.id,
          inventoryItemName: inv.name,
          baseUnit: inv.baseUnit,
          qtyUnits,
          packInfo: String(it.packInfo || inv.packName || "").trim(),
          unitCost,
          lineTotal: Number((qtyUnits * unitCost).toFixed(2)),
        };
      });

      const supplierId = body?.supplierId ? String(body.supplierId) : null;
      const supplier = supplierId
        ? state.suppliers.find((s) => s.id === supplierId)
        : null;

      const seq = state.counters.poSeq++;
      const created: PurchaseOrder = {
        id: makeId("po"),
        poNumber: `PO-${seq}`,
        locationId,
        supplierId: supplier?.id ?? null,
        supplierName: supplier?.name ?? "Furnizim Direkt",
        status: "ORDERED",
        note: String(body?.note || "").trim(),
        items: lines,
        totalCost: Number(
          lines.reduce((s, l) => s + l.lineTotal, 0).toFixed(2)
        ),
        createdByName: manager.fullName,
        createdAt: new Date().toISOString(),
        receivedAt: null,
      };

      state.purchaseOrders.unshift(created);
      return created;
    });

    return NextResponse.json({ ok: true, purchaseOrder: po });
  } catch (err) {
    return handleApiError(err);
  }
}
