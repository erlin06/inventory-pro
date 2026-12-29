import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireManager();
    const { id } = await params;

    await mutateDbState((state) => {
      const idx = state.suppliers.findIndex((s) => s.id === id);
      if (idx === -1) {
        throw new ApiError(404, "Furnitori nuk u gjet.");
      }
      state.suppliers.splice(idx, 1);
      for (const item of state.inventory) {
        if (item.supplierId === id) {
          item.supplierId = null;
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
