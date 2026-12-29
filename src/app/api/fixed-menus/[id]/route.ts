import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { FixedMenuItem } from "@/lib/types";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireManager();
    const { id } = await params;
    const body = await req.json();

    const fixedMenu = await mutateDbState((state) => {
      const target = state.fixedMenus.find((m) => m.id === id);
      if (!target) {
        throw new ApiError(404, "Menuja fikse nuk u gjet.");
      }

      if (typeof body?.name === "string" && body.name.trim()) {
        target.name = body.name.trim();
      }
      if (typeof body?.description === "string") {
        target.description = body.description.trim();
      }
      if (body?.pricingMode === "PER_PERSON" || body?.pricingMode === "FLAT") {
        target.pricingMode = body.pricingMode;
      }
      if (body?.price !== undefined) {
        const pr = Number(body.price);
        if (Number.isFinite(pr) && pr >= 0) {
          target.price = Number(pr.toFixed(2));
        }
      }
      if (typeof body?.isActive === "boolean") {
        target.isActive = body.isActive;
      }

      if (Array.isArray(body?.items)) {
        const prodMap = new Map(
          state.products
            .filter((p) => p.locationId === target.locationId)
            .map((p) => [p.id, p])
        );
        const items: FixedMenuItem[] = body.items
          .map((it: { productId: string; qtyPerUnit: number }) => {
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
          .filter((x: FixedMenuItem | null): x is FixedMenuItem => x !== null);

        if (items.length === 0) {
          throw new ApiError(
            400,
            "Menuja fikse duhet të përmbajë të paktën 1 produkt."
          );
        }
        target.items = items;
      }

      return target;
    });

    return NextResponse.json({ ok: true, fixedMenu });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireManager();
    const { id } = await params;

    await mutateDbState((state) => {
      const idx = state.fixedMenus.findIndex((m) => m.id === id);
      if (idx === -1) {
        throw new ApiError(404, "Menuja fikse nuk u gjet.");
      }
      state.fixedMenus.splice(idx, 1);
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
