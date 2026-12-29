import { NextResponse } from "next/server";
import { requireAuth, resolveActiveLocationId } from "@/lib/auth";
import {
  applyRecipeStockConsumption,
  buildOrderRoutedTickets,
  computeProductCostAndPortions,
  makeId,
  mutateDbState,
} from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { Order, OrderLineItem } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await req.json();

    const rawItems: Array<{ productId: string; qty: number }> = Array.isArray(
      body?.items
    )
      ? body.items
      : [];

    if (rawItems.length === 0) {
      throw new ApiError(400, "Shporta e porosisë është bosh.");
    }

    const result = await mutateDbState(async (state) => {
      const locationId = resolveActiveLocationId(
        state,
        user,
        body?.locationId ? String(body.locationId) : null
      );

      const invMap = new Map(
        state.inventory
          .filter((i) => i.locationId === locationId)
          .map((i) => [i.id, i])
      );
      const prodMap = new Map(
        state.products
          .filter((p) => p.locationId === locationId && p.isActive)
          .map((p) => [p.id, computeProductCostAndPortions(p, invMap)])
      );

      // Verify sufficient recipe stock across combined quantities
      const requiredIngredients = new Map<string, number>();
      for (const reqItem of rawItems) {
        const qty = Number(reqItem.qty);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new ApiError(400, "Sasia e artikullit duhet të jetë pozitive.");
        }
        const product = prodMap.get(String(reqItem.productId));
        if (!product) {
          throw new ApiError(404, "Një nga produktet nuk u gjet në menu.");
        }
        for (const r of product.recipe) {
          const needed = r.qtyRequired * (1 + (r.wastePct || 0) / 100) * qty;
          requiredIngredients.set(
            r.inventoryItemId,
            (requiredIngredients.get(r.inventoryItemId) ?? 0) + needed
          );
        }
      }

      for (const [invId, totalNeeded] of requiredIngredients.entries()) {
        const inv = invMap.get(invId);
        if (!inv || inv.onHand + 0.0001 < totalNeeded) {
          throw new ApiError(
            400,
            `Stok i pamjaftueshëm për përbërësin "${inv?.name || invId}" (${
              inv ? inv.onHand.toFixed(1) : 0
            } ${inv?.baseUnit || ""} në gjendje).`
          );
        }
      }

      const nowIso = new Date().toISOString();
      const tableName = String(body?.tableName || "Banaku").trim() || "Banaku";
      const guestCount = Math.max(1, Math.round(Number(body?.guestCount || 1)));
      const note = String(body?.note || "").trim();
      const targetStatus = body?.status === "OPEN" ? "OPEN" : "COMPLETED";
      const appendToOrderId = body?.appendToOrderId
        ? String(body.appendToOrderId)
        : null;

      let existingOpenOrder: Order | undefined;
      if (appendToOrderId) {
        existingOpenOrder = state.orders.find(
          (o) =>
            o.id === appendToOrderId &&
            o.locationId === locationId &&
            o.status === "OPEN"
        );
        if (!existingOpenOrder) {
          throw new ApiError(
            404,
            "Tavolina e hapur nuk u gjet ose është mbyllur tashmë."
          );
        }
      }

      const roundNumber = existingOpenOrder
        ? existingOpenOrder.roundCount + 1
        : 1;

      const submittedItems: OrderLineItem[] = rawItems.map((reqItem) => {
        const product = prodMap.get(String(reqItem.productId))!;
        const qty = Number(reqItem.qty);
        const unitCost = product.recipeCost ?? 0;
        const lineRevenue = Number((product.price * qty).toFixed(2));
        const lineCost = Number((unitCost * qty).toFixed(4));

        return {
          id: makeId("oli"),
          productId: product.id,
          productName: product.name,
          station: product.station,
          qty,
          unitPrice: product.price,
          unitCost,
          lineRevenue,
          lineCost,
          roundNumber,
          addedAt: nowIso,
          addedByName: user.fullName,
        };
      });

      let order: Order;

      if (existingOpenOrder) {
        existingOpenOrder.roundCount = roundNumber;
        existingOpenOrder.items.push(...submittedItems);
        if (guestCount > existingOpenOrder.guestCount) {
          existingOpenOrder.guestCount = guestCount;
        }
        if (note) {
          existingOpenOrder.note = existingOpenOrder.note
            ? `${existingOpenOrder.note} | R${roundNumber}: ${note}`
            : note;
        }
        existingOpenOrder.totalRevenue = Number(
          existingOpenOrder.items
            .reduce((s, i) => s + i.lineRevenue, 0)
            .toFixed(2)
        );
        existingOpenOrder.totalCost = Number(
          existingOpenOrder.items
            .reduce((s, i) => s + i.lineCost, 0)
            .toFixed(2)
        );
        existingOpenOrder.totalProfit = Number(
          (
            existingOpenOrder.totalRevenue - existingOpenOrder.totalCost
          ).toFixed(2)
        );

        if (targetStatus === "COMPLETED") {
          existingOpenOrder.status = "COMPLETED";
          existingOpenOrder.completedAt = nowIso;
          existingOpenOrder.closedByUserId = user.id;
          existingOpenOrder.closedByName = user.fullName;
        }
        order = existingOpenOrder;
      } else {
        const seq = state.counters.orderSeq++;
        const totalRevenue = Number(
          submittedItems.reduce((s, i) => s + i.lineRevenue, 0).toFixed(2)
        );
        const totalCost = Number(
          submittedItems.reduce((s, i) => s + i.lineCost, 0).toFixed(2)
        );

        order = {
          id: makeId("ord"),
          orderNumber: `ORD-${seq}`,
          locationId,
          tableName,
          guestCount,
          status: targetStatus,
          roundCount: 1,
          stockDeducted: true,
          note,
          items: submittedItems,
          totalRevenue,
          totalCost,
          totalProfit: Number((totalRevenue - totalCost).toFixed(2)),
          createdByUserId: user.id,
          createdByName: user.fullName,
          createdByRole: user.role,
          closedByUserId: targetStatus === "COMPLETED" ? user.id : null,
          closedByName: targetStatus === "COMPLETED" ? user.fullName : null,
          createdAt: nowIso,
          completedAt: targetStatus === "COMPLETED" ? nowIso : null,
        };
        state.orders.unshift(order);
      }

      // Deduct recipe ingredients immediately for newly sent items
      applyRecipeStockConsumption({
        state,
        locationId,
        productQtyDeltas: submittedItems.map((it) => ({
          productId: it.productId,
          qtyDelta: it.qty,
        })),
        ledgerType: "SALE",
        referenceId: order.orderNumber,
        note: `Porosi ${order.orderNumber} (${order.tableName}, Raundi ${roundNumber})`,
        actorName: user.fullName,
        nowIso,
      });

      const routedTickets = await buildOrderRoutedTickets({
        state,
        order,
        submittedItems,
        roundNumber,
        actor: user,
      });

      return { order, routedTickets };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
