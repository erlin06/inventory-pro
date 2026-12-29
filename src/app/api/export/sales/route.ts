import { NextResponse } from "next/server";
import { requireManager, resolveActiveLocationId } from "@/lib/auth";
import { readDbState } from "@/lib/db";
import { handleApiError } from "@/lib/errors";

function csvEscape(val: unknown): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: Request) {
  try {
    const state = await readDbState();
    const manager = await requireManager(state);
    const url = new URL(req.url);
    const locationId = resolveActiveLocationId(
      state,
      manager,
      url.searchParams.get("locationId")
    );
    const days = Number(url.searchParams.get("days") || "30");
    const cutoff =
      days >= 3650 ? 0 : Date.now() - days * 24 * 60 * 60 * 1000;

    const rows = [
      [
        "Numri_Porosise",
        "Data",
        "Tavolina",
        "Mysafire",
        "Statusi",
        "Kamarieri",
        "Artikujt",
        "Xhiro",
        "Kosto",
        "Fitimi",
        "Monedha",
      ].join(","),
    ];

    for (const o of state.orders) {
      if (o.locationId !== locationId) continue;
      if (new Date(o.createdAt).getTime() < cutoff) continue;
      const itemsSummary = o.items
        .map((i) => `${i.qty}x ${i.productName}`)
        .join("; ");
      rows.push(
        [
          o.orderNumber,
          o.completedAt || o.createdAt,
          o.tableName,
          o.guestCount,
          o.status,
          o.createdByName,
          itemsSummary,
          o.totalRevenue.toFixed(2),
          o.totalCost.toFixed(2),
          o.totalProfit.toFixed(2),
          state.business.currency,
        ]
          .map(csvEscape)
          .join(",")
      );
    }

    return new NextResponse(rows.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="shitjet-${locationId}.csv"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
