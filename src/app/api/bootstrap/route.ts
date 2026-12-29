import { NextResponse } from "next/server";
import { requireAuth, resolveActiveLocationId } from "@/lib/auth";
import {
  attachEventQr,
  attachOrderQr,
  buildDashboardMetrics,
  buildPublicUserDirectory,
  enrichLocationInventory,
  enrichLocationProducts,
  readDbState,
  toSafeUser,
} from "@/lib/db";
import { handleApiError } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const state = await readDbState();
    const user = await requireAuth(state);

    const url = new URL(req.url);
    const requestedLoc = url.searchParams.get("locationId");
    const daysParam = Number(url.searchParams.get("days") || "7");
    const days = Number.isFinite(daysParam) && daysParam > 0 ? daysParam : 7;

    const activeLocationId = resolveActiveLocationId(
      state,
      user,
      requestedLoc
    );

    const visibleLocations =
      user.role !== "manager" && user.assignedLocationId
        ? state.locations.filter(
            (l) => l.isActive && l.id === user.assignedLocationId
          )
        : state.locations.filter((l) => l.isActive);

    const products = enrichLocationProducts(state, activeLocationId);
    const inventory = enrichLocationInventory(state, activeLocationId);

    const locationOrders = state.orders
      .filter((o) => o.locationId === activeLocationId)
      .slice()
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 120);

    // Ensure recent orders carry QR payloads ready for instant 1-click printing
    await Promise.all(
      locationOrders.slice(0, 35).map((o) => attachOrderQr(state, o))
    );

    const locationEvents = state.events
      .filter((e) => e.locationId === activeLocationId)
      .slice()
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));

    await Promise.all(
      locationEvents.slice(0, 25).map((ev) => attachEventQr(state, ev))
    );

    const fixedMenus = state.fixedMenus.filter(
      (m) => m.locationId === activeLocationId
    );

    const purchaseOrders = state.purchaseOrders
      .filter((po) => po.locationId === activeLocationId)
      .slice()
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

    const ledger = state.ledger
      .filter((l) => l.locationId === activeLocationId)
      .slice(0, 200);

    const alerts = state.alerts
      .filter((a) => a.locationId === activeLocationId)
      .slice(0, 100);

    const dashboard =
      user.role === "manager"
        ? buildDashboardMetrics(state, activeLocationId, days)
        : null;

    return NextResponse.json({
      business: state.business,
      currentUser: user,
      locations: visibleLocations,
      activeLocationId,
      products,
      inventory,
      orders: locationOrders,
      suppliers: state.suppliers,
      purchaseOrders,
      ledger,
      alerts,
      alertSettings: state.alertSettings,
      dashboard,
      fixedMenus,
      events: locationEvents,
      staffDirectory: buildPublicUserDirectory(state),
      users: user.role === "manager" ? state.users.map(toSafeUser) : [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
