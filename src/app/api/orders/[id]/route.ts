import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import {
  applyRecipeStockConsumption,
  attachOrderQr,
  computeProductCostAndPortions,
  makeId,
  mutateDbState,
} from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { OrderLineItem } from "@/lib/types";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Strict RBAC: ONLY Managers (`Menaxher`) can modify already-sent orders!
    const manager = await requireManager();
    const { id } = await params;
    const body = await req.json();

    const updatedOrder = await mutateDbState(async (state) => {
      const order = state.orders.find((o) => o.id === id);
      if (!order) {
        throw new ApiError(404, "Porosia nuk u gjet.");
      }
      if (order.status === "VOIDED") {
        throw new ApiError(
          400,
          "Porosia e anuluar nuk mund të modifikohet."
        );
      }

      const nowIso = new Date().toISOString();
      const invMap = new Map(
        state.inventory
          .filter((i) => i.locationId === order.locationId)
          .map((i) => [i.id, i])
      );
      const prodMap = new Map(
        state.products
          .filter((p) => p.locationId === order.locationId)
          .map((p) => [p.id, computeProductCostAndPortions(p, invMap)])
      );

      if (typeof body?.tableName === "string" && body.tableName.trim()) {
        order.tableName = body.tableName.trim();
      }
      if (body?.guestCount !== undefined) {
        order.guestCount = Math.max(1, Math.round(Number(body.guestCount) || 1));
      }
      if (typeof body?.note === "string") {
        order.note = body.note.trim();
      }

      if (Array.isArray(body?.items)) {
        const incoming: Array<{ productId: string; qty: number }> = body.items
          .map((x: { productId: string; qty: number }) => ({
            productId: String(x.productId),
            qty: Number(x.qty),
          }))
          .filter(
            (x: { productId: string; qty: number }) =>
              Number.isFinite(x.qty) && x.qty > 0
          );

        if (incoming.length === 0) {
          throw new ApiError(
            400,
            "Porosia duhet të ketë të paktën 1 artikull. Për anulim të plotë përdorni butonin Anulo."
          );
        }

        // Compute old vs new quantities per productId for stock adjustment
        const oldTotals = new Map<string, number>();
        for (const it of order.items) {
          oldTotals.set(it.productId, (oldTotals.get(it.productId) ?? 0) + it.qty);
        }

        const newTotals = new Map<string, number>();
        for (const it of incoming) {
          if (!prodMap.has(it.productId)) {
            throw new ApiError(404, "Produkti nuk u gjet.");
          }
          newTotals.set(it.productId, (newTotals.get(it.productId) ?? 0) + it.qty);
        }

        const allProductIds = new Set([
          ...oldTotals.keys(),
          ...newTotals.keys(),
        ]);
        const deltas: Array<{ productId: string; qtyDelta: number }> = [];
        for (const pid of allProductIds) {
          const diff = (newTotals.get(pid) ?? 0) - (oldTotals.get(pid) ?? 0);
          if (Math.abs(diff) > 0.0001) {
            deltas.push({ productId: pid, qtyDelta: diff });
          }
        }

        // Rebuild clean order line items
        const rebuiltItems: OrderLineItem[] = Array.from(
          newTotals.entries()
        ).map(([pid, qty]) => {
          const product = prodMap.get(pid)!;
          const unitCost = product.recipeCost ?? 0;
          return {
            id: makeId("oli"),
            productId: product.id,
            productName: product.name,
            station: product.station,
            qty,
            unitPrice: product.price,
            unitCost,
            lineRevenue: Number((product.price * qty).toFixed(2)),
            lineCost: Number((unitCost * qty).toFixed(4)),
            roundNumber: order.roundCount,
            addedAt: nowIso,
            addedByName: manager.fullName,
          };
        });

        if (order.stockDeducted && deltas.length > 0) {
          applyRecipeStockConsumption({
            state,
            locationId: order.locationId,
            productQtyDeltas: deltas,
            ledgerType: "AUDIT",
            referenceId: order.orderNumber,
            note: `Modifikim porosie ${order.orderNumber} nga Menaxheri (${manager.fullName})`,
            actorName: manager.fullName,
            nowIso,
          });
        }

        order.items = rebuiltItems;
        order.totalRevenue = Number(
          rebuiltItems.reduce((s, i) => s + i.lineRevenue, 0).toFixed(2)
        );
        order.totalCost = Number(
          rebuiltItems.reduce((s, i) => s + i.lineCost, 0).toFixed(2)
        );
        order.totalProfit = Number(
          (order.totalRevenue - order.totalCost).toFixed(2)
        );
      }

      order.modifiedByName = manager.fullName;
      order.modifiedAt = nowIso;

      await attachOrderQr(state, order);
      return order;
    });

    return NextResponse.json({ ok: true, order: updatedOrder });
  } catch (err) {
    return handleApiError(err);
  }
}
