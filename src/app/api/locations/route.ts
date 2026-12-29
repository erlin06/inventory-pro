import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { makeId, mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { LocationType } from "@/lib/types";

export async function POST(req: Request) {
  try {
    await requireManager();
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const address = String(body?.address || "").trim();
    const rawType = String(body?.type || "restaurant");
    const type: LocationType =
      rawType === "retail" || rawType === "hybrid" ? rawType : "restaurant";

    if (!name) {
      throw new ApiError(400, "Emri i pikës është i detyrueshëm.");
    }

    const location = await mutateDbState((state) => {
      const created = {
        id: makeId("loc"),
        name,
        address,
        type,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      state.locations.push(created);
      return created;
    });

    return NextResponse.json({ ok: true, location });
  } catch (err) {
    return handleApiError(err);
  }
}
