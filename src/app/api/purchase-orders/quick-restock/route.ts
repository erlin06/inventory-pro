import { NextResponse } from "next/server";
import { requireManager, resolveActiveLocationId } from "@/lib/auth";
import { makeId, mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { PurchaseOrder, PurchaseOrderLine } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const manager = await requireManager();
    const body = await req.json();

    const createdCount = await mutateDbState((state) => {
      const locationId = resolveActiveLocationId(
        state,
        manager,
        body?.locationId ? String(body.locationId) : null
      );

      const lowItems = state.inventory.filter(
        (i) => i.locationId === locationId && i.onHand <= i.reorderPoint
      );

      if (lowItems.length === 0) {
        throw new ApiError(
          400,
          "Të gjithë artikujt kanë stok të mjaftueshëm mbi pragun minimal."
        );
      }

      // Group low-stock items by supplierId
      const grouped = new Map<string, typeof lowItems>();
      for (const item of lowItems) {
        const key = item.supplierId || "__direct__";
        const arr = grouped.get(key) || [];
        arr.push(item);
        grouped.set(key, arr);
      }

      let count = 0;
      const nowIso = new Date().toISOString();

      for (const [supKey, items] of grouped.entries()) {
        const supplier =
          supKey !== "__direct__"
            ? state.suppliers.find((s) => s.id === supKey)
            : null;

        const lines: PurchaseOrderLine[] = items.map((inv) => {
          const targetPar = Math.max(inv.parLevel, inv.reorderPoint * 2, 10);
          const deficit = Math.max(1, targetPar - inv.onHand);
          const packs = Math.max(1, Math.ceil(deficit / Math.max(1, inv.packSize)));
          const qtyUnits = Number((packs * Math.max(1, inv.packSize)).toFixed(2));
          return {
            inventoryItemId: inv.id,
            inventoryItemName: inv.name,
            baseUnit: inv.baseUnit,
            qtyUnits,
            packInfo: `${packs} x ${inv.packName}`,
            unitCost: inv.unitCost,
            lineTotal: Number((qtyUnits * inv.unitCost).toFixed(2)),
          };
        });

        const seq = state.counters.poSeq++;
        const po: PurchaseOrder = {
          id: makeId("po"),
          poNumber: `PO-${seq}`,
          locationId,
          supplierId: supplier?.id ?? null,
          supplierName: supplier?.name ?? "Furnizim Direkt",
          status: "ORDERED",
          note: "Porosi automatike e shpejtë për artikujt me stok të ulët",
          items: lines,
          totalCost: Number(
            lines.reduce((s, l) => s + l.lineTotal, 0).toFixed(2)
          ),
          createdByName: manager.fullName,
          createdAt: nowIso,
          receivedAt: null,
        };
        state.purchaseOrders.unshift(po);
        count += 1;
      }

      return count;
    });

    return NextResponse.json({
      ok: true,
      createdOrders: createdCount,
      message: `U gjeneruan ${createdCount} porosi furnizimi për artikujt me stok të ulët.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
