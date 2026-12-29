import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { inferStationFromCategory } from "@/lib/format";
import type { RecipeIngredient } from "@/lib/types";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireManager();
    const { id } = await params;
    const body = await req.json();

    const product = await mutateDbState((state) => {
      const target = state.products.find((p) => p.id === id);
      if (!target) {
        throw new ApiError(404, "Produkti nuk u gjet.");
      }

      if (typeof body?.name === "string" && body.name.trim()) {
        target.name = body.name.trim();
      }
      if (typeof body?.sku === "string") target.sku = body.sku.trim();
      if (typeof body?.barcode === "string") target.barcode = body.barcode.trim();
      if (typeof body?.category === "string" && body.category.trim()) {
        target.category = body.category.trim();
      }
      if (body?.station === "bar" || body?.station === "kitchen") {
        target.station = body.station;
      } else if (!target.station) {
        target.station = inferStationFromCategory(target.category, target.name);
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
      if (Array.isArray(body?.recipe)) {
        target.recipe = body.recipe
          .map(
            (r: {
              inventoryItemId: string;
              qtyRequired: number;
              wastePct?: number;
            }) => ({
              inventoryItemId: String(r.inventoryItemId),
              qtyRequired: Number(r.qtyRequired) || 0,
              wastePct: Math.max(0, Number(r.wastePct) || 0),
            })
          )
          .filter((r: RecipeIngredient) => r.inventoryItemId && r.qtyRequired > 0);
      }

      return target;
    });

    return NextResponse.json({ ok: true, product });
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

    const result = await mutateDbState((state) => {
      const idx = state.products.findIndex((p) => p.id === id);
      if (idx === -1) {
        throw new ApiError(404, "Produkti nuk u gjet.");
      }

      const hasSalesHistory = state.orders.some((o) =>
        o.items.some((it) => it.productId === id)
      );

      if (hasSalesHistory) {
        state.products[idx].isActive = false;
        return {
          archived: true,
          message:
            "Produkti ka histori shitjesh, prandaj u arkivua (u fsheh nga Arka POS) pa prishur raportet historike.",
        };
      }

      state.products.splice(idx, 1);
      return {
        archived: false,
        message: "Produkti u fshi përfundimisht.",
      };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
