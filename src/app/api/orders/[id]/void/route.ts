import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { applyRecipeStockConsumption, mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Strict RBAC: ONLY Managers (`Menaxher`) can cancel/void already-sent orders!
    const manager = await requireManager();
    const { id } = await params;
    let reason = "Anuluar nga Menaxheri";
    try {
      const body = await req.json();
      if (body?.reason && String(body.reason).trim()) {
        reason = String(body.reason).trim();
      }
    } catch {
      // Optional body
    }

    const order = await mutateDbState((state) => {
      const target = state.orders.find((o) => o.id === id);
      if (!target) {
        throw new ApiError(404, "Porosia nuk u gjet.");
      }
      if (target.status === "VOIDED") {
        throw new ApiError(400, "Kjo porosi është anuluar tashmë.");
      }

      const nowIso = new Date().toISOString();

      if (target.stockDeducted) {
        // Negative qtyDelta returns all deducted ingredients back to inventory
        applyRecipeStockConsumption({
          state,
          locationId: target.locationId,
          productQtyDeltas: target.items.map((it) => ({
            productId: it.productId,
            qtyDelta: -it.qty,
          })),
          ledgerType: "VOID",
          referenceId: target.orderNumber,
          note: `Anulim porosie ${target.orderNumber} (${reason})`,
          actorName: manager.fullName,
          nowIso,
        });
        target.stockDeducted = false;
      }

      target.status = "VOIDED";
      target.voidReason = reason;
      target.voidedByName = manager.fullName;
      target.voidedAt = nowIso;

      return target;
    });

    return NextResponse.json({ ok: true, order });
  } catch (err) {
    return handleApiError(err);
  }
}
