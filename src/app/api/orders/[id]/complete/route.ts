import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { buildOrderRoutedTickets, mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const result = await mutateDbState(async (state) => {
      const order = state.orders.find((o) => o.id === id);
      if (!order) {
        throw new ApiError(404, "Porosia nuk u gjet.");
      }
      if (order.status === "VOIDED") {
        throw new ApiError(400, "Porosia është e anuluar.");
      }

      if (body?.guestCount !== undefined) {
        order.guestCount = Math.max(1, Math.round(Number(body.guestCount) || 1));
      }

      if (order.status === "OPEN") {
        order.status = "COMPLETED";
        order.completedAt = new Date().toISOString();
        order.closedByUserId = user.id;
        order.closedByName = user.fullName;
      }

      const routed = await buildOrderRoutedTickets({
        state,
        order,
        submittedItems: [],
        roundNumber: order.roundCount,
        actor: user,
      });

      return {
        order,
        clientReceipt: routed.clientReceipt,
      };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
