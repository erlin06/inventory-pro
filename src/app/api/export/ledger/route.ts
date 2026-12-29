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

    const rows = [
      [
        "Data",
        "Artikulli",
        "Tipi",
        "Ndryshimi_Sasise",
        "Njesia",
        "Gjendja_Pas",
        "Kosto_Njesi",
        "Referenca",
        "Shenim",
        "Perdoruesi",
      ].join(","),
    ];

    for (const l of state.ledger) {
      if (l.locationId !== locationId) continue;
      rows.push(
        [
          l.createdAt,
          l.inventoryItemName,
          l.type,
          l.qtyDelta,
          l.baseUnit,
          l.balanceAfter,
          l.unitCostSnapshot,
          l.referenceId || "",
          l.note,
          l.createdByName,
        ]
          .map(csvEscape)
          .join(",")
      );
    }

    return new NextResponse(rows.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="levizjet-stokut-${locationId}.csv"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
