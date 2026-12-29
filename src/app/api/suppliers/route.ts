import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { makeId, mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    await requireManager();
    const body = await req.json();
    const name = String(body?.name || "").trim();
    if (!name) {
      throw new ApiError(400, "Emri i furnitorit është i detyrueshëm.");
    }

    const supplier = await mutateDbState((state) => {
      const created = {
        id: makeId("sup"),
        name,
        contactName: String(body?.contactName || "").trim(),
        phone: String(body?.phone || "").trim(),
        email: String(body?.email || "").trim(),
        notes: String(body?.notes || "").trim(),
        createdAt: new Date().toISOString(),
      };
      state.suppliers.push(created);
      return created;
    });

    return NextResponse.json({ ok: true, supplier });
  } catch (err) {
    return handleApiError(err);
  }
}
