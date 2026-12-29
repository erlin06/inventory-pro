import { NextResponse } from "next/server";
import { requireAuth, resolveActiveLocationId } from "@/lib/auth";
import {
  buildDailyZReport,
  buildMonthlyRevenueReport,
  buildPerWaiterDailyReport,
  readDbState,
} from "@/lib/db";
import { handleApiError } from "@/lib/errors";
import { currentIsoMonth, todayIsoDate } from "@/lib/format";

export async function GET(req: Request) {
  try {
    const state = await readDbState();
    const user = await requireAuth(state);

    const url = new URL(req.url);
    const locationId = resolveActiveLocationId(
      state,
      user,
      url.searchParams.get("locationId")
    );
    const dateStr = url.searchParams.get("date") || todayIsoDate();
    const monthStr = url.searchParams.get("month") || currentIsoMonth();
    const requestedWaiterId = url.searchParams.get("waiterId");

    // Waiters are scoped to their own daily waiter receipt; Cashiers & Managers can select any waiter
    const effectiveWaiterId =
      user.role === "waiter"
        ? user.id
        : requestedWaiterId ||
          state.users.find((u) => u.isActive && u.role === "waiter")?.id ||
          user.id;

    const waiterReport = buildPerWaiterDailyReport(
      state,
      locationId,
      dateStr,
      effectiveWaiterId
    );

    const zReport =
      user.role === "manager" || user.role === "cashier"
        ? buildDailyZReport(state, locationId, dateStr, user.fullName)
        : null;

    const monthlyReport =
      user.role === "manager"
        ? buildMonthlyRevenueReport(state, locationId, monthStr)
        : null;

    return NextResponse.json({
      zReport,
      waiterReport,
      monthlyReport,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
