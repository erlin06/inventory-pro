import { NextResponse } from "next/server";
import { requireManager, resolveActiveLocationId } from "@/lib/auth";
import { makeId, mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { FixedMenu, FixedMenuItem, FixedMenuPricingMode } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const manager = await requireManager();
    const body = await req.json();

    const name = String(body?.name || "").trim();
    const price = Number(body?.price);
    if (!name || !Number.isFinite(price) || price < 0) {
      throw new ApiError(
        400,
        "Vendosni emrin e menusë fikse dhe një çmim të vlefshëm."
      );
    }

    const pricingMode: FixedMenuPricingMode =
      body?.pricingMode === "FLAT" ? "FLAT" : "PER_PERSON";

    const fixedMenu = await mutateDbState((state) => {
      const locationId = resolveActiveLocationId(
        state,
        manager,
        body?.locationId ? String(body.locationId) : null
      );
      const prodMap = new Map(
        state.products
          .filter((p) => p.locationId === locationId)
          .map((p) => [p.id, p])
      );

      const rawItems: Array<{ productId: string; qtyPerUnit: number }> =
        Array.isArray(body?.items) ? body.items : [];

      const items: FixedMenuItem[] = rawItems
        .map((it) => {
          const p = prodMap.get(String(it.productId));
          if (!p) return null;
          const qty = Number(it.qtyPerUnit);
          if (!Number.isFinite(qty) || qty <= 0) return null;
          return {
            productId: p.id,
            productName: p.name,
            station: p.station,
            qtyPerUnit: Number(qty.toFixed(2)),
          };
        })
        .filter((x): x is FixedMenuItem => x !== null);

      if (items.length === 0) {
        throw new ApiError(
          400,
          "Zgjidhni të paktën 1 artikull për menunë fikse."
        );
      }

      const created: FixedMenu = {
        id: makeId("fmenu"),
        locationId,
        name,
        description: String(body?.description || "").trim(),
        pricingMode,
        price: Number(price.toFixed(2)),
        isActive: true,
        items,
        createdAt: new Date().toISOString(),
      };

      state.fixedMenus.push(created);
      return created;
    });

    return NextResponse.json({ ok: true, fixedMenu });
  } catch (err) {
    return handleApiError(err);
  }
}
