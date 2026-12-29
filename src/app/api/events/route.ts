import { NextResponse } from "next/server";
import { requireAuth, resolveActiveLocationId } from "@/lib/auth";
import {
  attachEventQr,
  computeProductCostAndPortions,
  makeId,
  mutateDbState,
} from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { todayIsoDate } from "@/lib/format";
import type {
  EventBooking,
  EventExtraItem,
  FixedMenuItem,
  FixedMenuPricingMode,
} from "@/lib/types";

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await req.json();

    const title = String(body?.title || "").trim();
    const clientName = String(body?.clientName || "").trim();
    if (!title || !clientName) {
      throw new ApiError(
        400,
        "Titulli i eventit dhe emri i klientit janë të detyrueshëm."
      );
    }

    const guestCount = Math.max(1, Math.round(Number(body?.guestCount) || 1));

    const event = await mutateDbState(async (state) => {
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
          .filter((p) => p.locationId === locationId)
          .map((p) => [p.id, computeProductCostAndPortions(p, invMap)])
      );

      let fixedMenuId: string | null = null;
      let fixedMenuName: string | null = null;
      let pricingMode: FixedMenuPricingMode = "PER_PERSON";
      let menuUnitPrice = 0;
      let menuPackageItems: FixedMenuItem[] = [];

      if (body?.fixedMenuId) {
        const fm = state.fixedMenus.find(
          (m) => m.id === String(body.fixedMenuId) && m.locationId === locationId
        );
        if (!fm) {
          throw new ApiError(404, "Menuja fikse e zgjedhur nuk u gjet.");
        }
        fixedMenuId = fm.id;
        fixedMenuName = fm.name;
        pricingMode = fm.pricingMode;
        menuUnitPrice =
          body?.customMenuPrice !== undefined &&
          Number(body.customMenuPrice) >= 0
            ? Number(body.customMenuPrice)
            : fm.price;
        menuPackageItems = fm.items.map((x) => ({ ...x }));
      }

      const rawExtras: Array<{ productId: string; qty: number }> = Array.isArray(
        body?.extraItems
      )
        ? body.extraItems
        : [];

      const extraItems: EventExtraItem[] = rawExtras
        .map((ex) => {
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
        .filter((x): x is EventExtraItem => x !== null);

      if (!fixedMenuId && extraItems.length === 0) {
        throw new ApiError(
          400,
          "Zgjidhni një Menu Fikse ose shtoni artikuj për këtë event."
        );
      }

      const multiplier = pricingMode === "PER_PERSON" ? guestCount : 1;
      const menuRevenue = fixedMenuId
        ? Number((menuUnitPrice * multiplier).toFixed(2))
        : 0;

      let menuCost = 0;
      for (const mi of menuPackageItems) {
        const p = prodMap.get(mi.productId);
        const unitCost = p?.recipeCost ?? 0;
        menuCost += unitCost * mi.qtyPerUnit * multiplier;
      }

      const extrasRevenue = Number(
        extraItems.reduce((s, x) => s + x.lineRevenue, 0).toFixed(2)
      );
      const extrasCost = extraItems.reduce((s, x) => s + x.lineCost, 0);

      const totalRevenue = Number((menuRevenue + extrasRevenue).toFixed(2));
      const totalCost = Number((menuCost + extrasCost).toFixed(2));
      const totalProfit = Number((totalRevenue - totalCost).toFixed(2));

      const seq = state.counters.eventSeq++;
      const created: EventBooking = {
        id: makeId("evt"),
        eventNumber: `EVT-${seq}`,
        locationId,
        title,
        clientName,
        clientPhone: String(body?.clientPhone || "").trim(),
        hallName: String(body?.hallName || "Salla VIP").trim() || "Salla VIP",
        eventDate: String(body?.eventDate || todayIsoDate()).slice(0, 10),
        eventTime: String(body?.eventTime || "19:00").slice(0, 5),
        guestCount,
        status: "PLANNED",
        fixedMenuId,
        fixedMenuName,
        pricingMode,
        menuUnitPrice: Number(menuUnitPrice.toFixed(2)),
        menuPackageItems,
        extraItems,
        depositAmount: Math.max(0, Number(body?.depositAmount) || 0),
        notes: String(body?.notes || "").trim(),
        prepDispatched: false,
        stockDeducted: false,
        menuRevenue,
        extrasRevenue,
        totalRevenue,
        totalCost,
        totalProfit,
        createdByUserId: user.id,
        createdByName: user.fullName,
        createdAt: new Date().toISOString(),
        completedAt: null,
      };

      await attachEventQr(state, created);
      state.events.unshift(created);
      return created;
    });

    return NextResponse.json({ ok: true, event });
  } catch (err) {
    return handleApiError(err);
  }
}
