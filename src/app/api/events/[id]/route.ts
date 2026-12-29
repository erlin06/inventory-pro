import { NextResponse } from "next/server";
import { requireAuth, requireManager } from "@/lib/auth";
import {
  applyRecipeStockConsumption,
  attachEventQr,
  computeProductCostAndPortions,
  makeId,
  mutateDbState,
} from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type {
  AppDatabaseState,
  EventBooking,
  EventExtraItem,
  RoutedStationTicket,
  SafeUser,
  StationTicketItem,
} from "@/lib/types";

function computeEventProductQuantities(
  ev: EventBooking
): Array<{
  productId: string;
  productName: string;
  station: "bar" | "kitchen";
  qty: number;
}> {
  const map = new Map<
    string,
    {
      productId: string;
      productName: string;
      station: "bar" | "kitchen";
      qty: number;
    }
  >();

  const multiplier = ev.pricingMode === "PER_PERSON" ? ev.guestCount : 1;
  for (const mi of ev.menuPackageItems) {
    const qty = Number((mi.qtyPerUnit * multiplier).toFixed(2));
    if (qty <= 0) continue;
    const cur = map.get(mi.productId) || {
      productId: mi.productId,
      productName: mi.productName,
      station: mi.station,
      qty: 0,
    };
    cur.qty = Number((cur.qty + qty).toFixed(2));
    map.set(mi.productId, cur);
  }

  for (const ex of ev.extraItems) {
    if (ex.qty <= 0) continue;
    const cur = map.get(ex.productId) || {
      productId: ex.productId,
      productName: ex.productName,
      station: ex.station,
      qty: 0,
    };
    cur.qty = Number((cur.qty + ex.qty).toFixed(2));
    map.set(ex.productId, cur);
  }

  return Array.from(map.values());
}

async function buildEventTickets(
  state: AppDatabaseState,
  ev: EventBooking,
  actor: SafeUser
): Promise<{
  barTicket: RoutedStationTicket | null;
  kitchenTicket: RoutedStationTicket | null;
  clientReceipt: RoutedStationTicket;
}> {
  await attachEventQr(state, ev);
  const nowIso = new Date().toISOString();
  const aggregated = computeEventProductQuantities(ev);

  const barItems: StationTicketItem[] = aggregated
    .filter((i) => i.station === "bar")
    .map((i) => ({
      productId: i.productId,
      productName: i.productName,
      station: "bar",
      qty: i.qty,
      unitPrice: 0,
      lineTotal: 0,
    }));

  const kitchenItems: StationTicketItem[] = aggregated
    .filter((i) => i.station === "kitchen")
    .map((i) => ({
      productId: i.productId,
      productName: i.productName,
      station: "kitchen",
      qty: i.qty,
      unitPrice: 0,
      lineTotal: 0,
    }));

  const tableLabel = `${ev.hallName} • ${ev.title}`;

  const barTicket: RoutedStationTicket | null =
    barItems.length > 0
      ? {
          ticketId: makeId("ev_bar"),
          station: "bar",
          printerName: state.business.printers.barPrinterName,
          orderId: ev.id,
          orderNumber: ev.eventNumber,
          tableName: tableLabel,
          guestCount: ev.guestCount,
          roundNumber: 1,
          staffName: actor.fullName,
          staffRole: actor.role,
          note: ev.notes,
          createdAt: nowIso,
          items: barItems,
          subtotal: 0,
          taxRatePct: 0,
          taxAmount: 0,
          total: 0,
        }
      : null;

  const kitchenTicket: RoutedStationTicket | null =
    kitchenItems.length > 0
      ? {
          ticketId: makeId("ev_kuz"),
          station: "kitchen",
          printerName: state.business.printers.kitchenPrinterName,
          orderId: ev.id,
          orderNumber: ev.eventNumber,
          tableName: tableLabel,
          guestCount: ev.guestCount,
          roundNumber: 1,
          staffName: actor.fullName,
          staffRole: actor.role,
          note: ev.notes,
          createdAt: nowIso,
          items: kitchenItems,
          subtotal: 0,
          taxRatePct: 0,
          taxAmount: 0,
          total: 0,
        }
      : null;

  // Build Client Event Receipt lines (Fixed Menu package line + any extra items)
  const clientLines: StationTicketItem[] = [];
  if (ev.fixedMenuId && ev.fixedMenuName) {
    const qty = ev.pricingMode === "PER_PERSON" ? ev.guestCount : 1;
    clientLines.push({
      productId: ev.fixedMenuId,
      productName:
        ev.pricingMode === "PER_PERSON"
          ? `${ev.fixedMenuName} (Menu Fikse / Person)`
          : `${ev.fixedMenuName} (Paketë Fikse)`,
      station: "kitchen",
      qty,
      unitPrice: ev.menuUnitPrice,
      lineTotal: ev.menuRevenue,
    });
  }
  for (const ex of ev.extraItems) {
    clientLines.push({
      productId: ex.productId,
      productName: `${ex.productName} (Ekstra)`,
      station: ex.station,
      qty: ex.qty,
      unitPrice: ex.unitPrice,
      lineTotal: ex.lineRevenue,
    });
  }

  const taxRatePct = state.business.taxRatePct || 0;
  const total = ev.totalRevenue;
  const taxAmount =
    taxRatePct > 0
      ? Number((total - total / (1 + taxRatePct / 100)).toFixed(2))
      : 0;
  const subtotal = Number((total - taxAmount).toFixed(2));

  const depositNote =
    ev.depositAmount > 0
      ? `Kapari i paguar: ${ev.depositAmount.toFixed(2)} ${
          state.business.currency
        } | Mbetja: ${Math.max(0, total - ev.depositAmount).toFixed(2)} ${
          state.business.currency
        }`
      : "";

  const clientReceipt: RoutedStationTicket = {
    ticketId: makeId("ev_cli"),
    station: "client",
    printerName: state.business.printers.clientPrinterName,
    orderId: ev.id,
    orderNumber: ev.eventNumber,
    tableName: `${ev.hallName} — ${ev.title} (${ev.clientName})`,
    guestCount: ev.guestCount,
    roundNumber: 1,
    staffName: actor.fullName,
    staffRole: actor.role,
    note: [ev.notes, depositNote].filter(Boolean).join(" • "),
    createdAt: ev.completedAt || nowIso,
    items: clientLines,
    subtotal,
    taxRatePct,
    taxAmount,
    total,
    qrPayload: ev.qrPayload,
    qrVerificationCode: ev.qrVerificationCode,
    qrSvg: ev.qrSvg,
  };

  return { barTicket, kitchenTicket, clientReceipt };
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json();

    const updated = await mutateDbState(async (state) => {
      const ev = state.events.find((e) => e.id === id);
      if (!ev) {
        throw new ApiError(404, "Eventi nuk u gjet.");
      }

      // Strict RBAC: If event was already dispatched to Bar/Kitchen or completed, ONLY Manager can modify it!
      if (
        (ev.prepDispatched || ev.stockDeducted || ev.status === "COMPLETED") &&
        user.role !== "manager"
      ) {
        throw new ApiError(
          403,
          "Vetëm Menaxheri mund të modifikojë një event të dërguar në përgatitje ose të përfunduar."
        );
      }

      const oldAgg = computeEventProductQuantities(ev);

      if (typeof body?.title === "string" && body.title.trim()) {
        ev.title = body.title.trim();
      }
      if (typeof body?.clientName === "string" && body.clientName.trim()) {
        ev.clientName = body.clientName.trim();
      }
      if (typeof body?.clientPhone === "string") {
        ev.clientPhone = body.clientPhone.trim();
      }
      if (typeof body?.hallName === "string" && body.hallName.trim()) {
        ev.hallName = body.hallName.trim();
      }
      if (typeof body?.eventDate === "string" && body.eventDate.trim()) {
        ev.eventDate = body.eventDate.slice(0, 10);
      }
      if (typeof body?.eventTime === "string" && body.eventTime.trim()) {
        ev.eventTime = body.eventTime.slice(0, 5);
      }
      if (body?.guestCount !== undefined) {
        ev.guestCount = Math.max(1, Math.round(Number(body.guestCount) || 1));
      }
      if (body?.depositAmount !== undefined) {
        ev.depositAmount = Math.max(0, Number(body.depositAmount) || 0);
      }
      if (typeof body?.notes === "string") {
        ev.notes = body.notes.trim();
      }

      const invMap = new Map(
        state.inventory
          .filter((i) => i.locationId === ev.locationId)
          .map((i) => [i.id, i])
      );
      const prodMap = new Map(
        state.products
          .filter((p) => p.locationId === ev.locationId)
          .map((p) => [p.id, computeProductCostAndPortions(p, invMap)])
      );

      if (body?.fixedMenuId !== undefined) {
        if (!body.fixedMenuId) {
          ev.fixedMenuId = null;
          ev.fixedMenuName = null;
          ev.menuUnitPrice = 0;
          ev.menuPackageItems = [];
        } else {
          const fm = state.fixedMenus.find(
            (m) =>
              m.id === String(body.fixedMenuId) &&
              m.locationId === ev.locationId
          );
          if (!fm) {
            throw new ApiError(404, "Menuja fikse nuk u gjet.");
          }
          ev.fixedMenuId = fm.id;
          ev.fixedMenuName = fm.name;
          ev.pricingMode = fm.pricingMode;
          ev.menuUnitPrice = fm.price;
          ev.menuPackageItems = fm.items.map((x) => ({ ...x }));
        }
      }

      if (Array.isArray(body?.extraItems)) {
        ev.extraItems = body.extraItems
          .map((ex: { productId: string; qty: number }) => {
            const p = prodMap.get(String(ex.productId));
            const qty = Number(ex.qty);
            if (!p || !Number.isFinite(qty) || qty <= 0) return null;
            const unitCost = p.recipeCost ?? 0;
            return {
              productId: p.id,
              productName: p.name,
              station: p.station,
              qty,
              unitPrice: p.price,
              unitCost,
              lineRevenue: Number((p.price * qty).toFixed(2)),
              lineCost: Number((unitCost * qty).toFixed(4)),
            };
          })
          .filter((x: EventExtraItem | null): x is EventExtraItem => x !== null);
      }

      // Recalculate event totals
      const multiplier = ev.pricingMode === "PER_PERSON" ? ev.guestCount : 1;
      ev.menuRevenue = ev.fixedMenuId
        ? Number((ev.menuUnitPrice * multiplier).toFixed(2))
        : 0;
      let menuCost = 0;
      for (const mi of ev.menuPackageItems) {
        const p = prodMap.get(mi.productId);
        menuCost += (p?.recipeCost ?? 0) * mi.qtyPerUnit * multiplier;
      }
      ev.extrasRevenue = Number(
        ev.extraItems.reduce((s, x) => s + x.lineRevenue, 0).toFixed(2)
      );
      const extrasCost = ev.extraItems.reduce((s, x) => s + x.lineCost, 0);
      ev.totalRevenue = Number((ev.menuRevenue + ev.extrasRevenue).toFixed(2));
      ev.totalCost = Number((menuCost + extrasCost).toFixed(2));
      ev.totalProfit = Number((ev.totalRevenue - ev.totalCost).toFixed(2));

      // If stock was already deducted, apply net delta
      if (ev.stockDeducted) {
        const newAgg = computeEventProductQuantities(ev);
        const oldMap = new Map(oldAgg.map((x) => [x.productId, x.qty]));
        const newMap = new Map(newAgg.map((x) => [x.productId, x.qty]));
        const allIds = new Set([...oldMap.keys(), ...newMap.keys()]);
        const deltas: Array<{ productId: string; qtyDelta: number }> = [];
        for (const pid of allIds) {
          const diff = (newMap.get(pid) ?? 0) - (oldMap.get(pid) ?? 0);
          if (Math.abs(diff) > 0.0001) {
            deltas.push({ productId: pid, qtyDelta: diff });
          }
        }
        if (deltas.length > 0) {
          applyRecipeStockConsumption({
            state,
            locationId: ev.locationId,
            productQtyDeltas: deltas,
            ledgerType: "AUDIT",
            referenceId: ev.eventNumber,
            note: `Modifikim Eventi ${ev.eventNumber} (${ev.title})`,
            actorName: user.fullName,
          });
        }
      }

      await attachEventQr(state, ev);
      return ev;
    });

    return NextResponse.json({ ok: true, event: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "CANCEL") {
      // Strict RBAC: ONLY Managers can cancel events!
      const manager = await requireManager();
      const event = await mutateDbState((state) => {
        const ev = state.events.find((e) => e.id === id);
        if (!ev) throw new ApiError(404, "Eventi nuk u gjet.");
        if (ev.status === "CANCELLED") {
          throw new ApiError(400, "Ky event është anuluar tashmë.");
        }

        if (ev.stockDeducted) {
          const agg = computeEventProductQuantities(ev);
          applyRecipeStockConsumption({
            state,
            locationId: ev.locationId,
            productQtyDeltas: agg.map((x) => ({
              productId: x.productId,
              qtyDelta: -x.qty,
            })),
            ledgerType: "VOID",
            referenceId: ev.eventNumber,
            note: `Anulim Eventi ${ev.eventNumber} (${ev.title})`,
            actorName: manager.fullName,
          });
          ev.stockDeducted = false;
        }

        ev.status = "CANCELLED";
        ev.cancelledByName = manager.fullName;
        ev.cancelReason =
          String(body?.reason || "Anuluar nga Menaxheri").trim();
        return ev;
      });

      return NextResponse.json({ ok: true, event });
    }

    if (action === "DISPATCH_PREP" || action === "COMPLETE" || action === "PRINT") {
      const result = await mutateDbState(async (state) => {
        const ev = state.events.find((e) => e.id === id);
        if (!ev) throw new ApiError(404, "Eventi nuk u gjet.");
        if (ev.status === "CANCELLED") {
          throw new ApiError(400, "Eventi i anuluar nuk mund të procesohet.");
        }

        const nowIso = new Date().toISOString();

        if (
          (action === "DISPATCH_PREP" || action === "COMPLETE") &&
          !ev.stockDeducted
        ) {
          const agg = computeEventProductQuantities(ev);
          applyRecipeStockConsumption({
            state,
            locationId: ev.locationId,
            productQtyDeltas: agg.map((x) => ({
              productId: x.productId,
              qtyDelta: x.qty,
            })),
            ledgerType: "SALE",
            referenceId: ev.eventNumber,
            note: `Event ${ev.eventNumber}: ${ev.title} (${ev.guestCount} mysafirë)`,
            actorName: user.fullName,
            nowIso,
          });
          ev.stockDeducted = true;
          ev.prepDispatched = true;
        }

        if (action === "DISPATCH_PREP" && ev.status === "PLANNED") {
          ev.status = "ACTIVE";
          ev.prepDispatched = true;
        }

        if (action === "COMPLETE") {
          ev.status = "COMPLETED";
          ev.prepDispatched = true;
          ev.completedAt = ev.completedAt || nowIso;
        }

        const routedTickets = await buildEventTickets(state, ev, user);
        return { event: ev, routedTickets };
      });

      return NextResponse.json({ ok: true, ...result });
    }

    throw new ApiError(400, "Veprim i panjohur për eventin.");
  } catch (err) {
    return handleApiError(err);
  }
}
