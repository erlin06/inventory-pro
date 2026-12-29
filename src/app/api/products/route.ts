import { NextResponse } from "next/server";
import { requireManager, resolveActiveLocationId } from "@/lib/auth";
import {
  makeId,
  mutateDbState,
  syncInventoryAlert,
} from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import { inferStationFromCategory } from "@/lib/format";
import type { InventoryItem, PrintStation, Product, RecipeIngredient } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const manager = await requireManager();
    const body = await req.json();

    const name = String(body?.name || "").trim();
    const price = Number(body?.price);
    if (!name || !Number.isFinite(price) || price < 0) {
      throw new ApiError(
        400,
        "Ju lutem vendosni emrin dhe një çmim të vlefshëm shitjeje."
      );
    }

    const category = String(body?.category || "Menu").trim() || "Menu";
    const station: PrintStation =
      body?.station === "bar" || body?.station === "kitchen"
        ? body.station
        : inferStationFromCategory(category, name);

    const product = await mutateDbState((state) => {
      const locationId = resolveActiveLocationId(
        state,
        manager,
        body?.locationId ? String(body.locationId) : null
      );
      const nowIso = new Date().toISOString();

      let recipe: RecipeIngredient[] = [];

      if (body?.retail1to1 && typeof body.retail1to1 === "object") {
        const initialStock = Math.max(
          0,
          Number(body.retail1to1.initialStock) || 0
        );
        const unitCost = Math.max(0, Number(body.retail1to1.unitCost) || 0);
        const reorderPoint = Math.max(
          0,
          Number(body.retail1to1.reorderPoint) || 10
        );

        const linkedStock: InventoryItem = {
          id: makeId("inv"),
          locationId,
          name,
          sku:
            String(body?.sku || "").trim() ||
            `RTL-${Math.floor(1000 + Math.random() * 9000)}`,
          category,
          baseUnit: "pcs",
          onHand: initialStock,
          reorderPoint,
          parLevel: Math.max(reorderPoint * 3, 30),
          unitCost,
          packSize: Math.max(1, Number(body.retail1to1.packSize) || 1),
          packName: String(body.retail1to1.packName || "Copë").trim(),
          supplierId: body.retail1to1.supplierId
            ? String(body.retail1to1.supplierId)
            : null,
          updatedAt: nowIso,
        };
        state.inventory.push(linkedStock);
        syncInventoryAlert(state, linkedStock, nowIso);

        if (initialStock > 0) {
          state.ledger.unshift({
            id: makeId("led"),
            locationId,
            inventoryItemId: linkedStock.id,
            inventoryItemName: linkedStock.name,
            baseUnit: "pcs",
            type: "AUDIT",
            qtyDelta: initialStock,
            balanceAfter: initialStock,
            unitCostSnapshot: unitCost,
            referenceId: null,
            note: "Stok fillestar (Produkt i Gatshëm 1:1)",
            createdByName: manager.fullName,
            createdAt: nowIso,
          });
        }

        recipe = [
          {
            inventoryItemId: linkedStock.id,
            qtyRequired: 1,
            wastePct: 0,
          },
        ];
      } else if (Array.isArray(body?.recipe)) {
        recipe = body.recipe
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

      const created: Product = {
        id: makeId("prd"),
        locationId,
        name,
        sku:
          String(body?.sku || "").trim() ||
          `POS-${Math.floor(1000 + Math.random() * 9000)}`,
        barcode: String(body?.barcode || "").trim(),
        category,
        station,
        price: Number(price.toFixed(2)),
        isActive: body?.isActive !== false,
        recipe,
        createdAt: nowIso,
      };

      state.products.push(created);
      return created;
    });

    return NextResponse.json({ ok: true, product });
  } catch (err) {
    return handleApiError(err);
  }
}
