"use client";

import React, { useMemo, useState } from "react";
import {
  Ban,
  ChefHat,
  Edit3,
  Flame,
  Lock,
  Minus,
  Plus,
  Printer,
  QrCode,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  Users,
  Wine,
  X,
} from "lucide-react";
import { formatMoney, formatTimeOnly, unitLabel } from "@/lib/format";
import type {
  BusinessSettings,
  InventoryItem,
  Order,
  Product,
  RoutedStationTicket,
  SafeUser,
} from "@/lib/types";
import type { PrintModalPayload } from "./PrintCenterModal";

interface TableOrderModalProps {
  tableName: string;
  existingOrder: Order | null;
  business: BusinessSettings;
  currentUser: SafeUser;
  activeLocationId: string;
  products: Product[];
  inventory: InventoryItem[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onOpenPrintModal: (payload: PrintModalPayload) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

export function buildRoutedTicketsFromOrder(
  order: Order,
  business: BusinessSettings
): {
  barTicket: RoutedStationTicket | null;
  kitchenTicket: RoutedStationTicket | null;
  clientReceipt: RoutedStationTicket;
} {
  const barItems = order.items
    .filter((i) => i.station === "bar")
    .map((i) => ({
      productId: i.productId,
      productName: i.productName,
      station: "bar" as const,
      qty: i.qty,
      unitPrice: i.unitPrice,
      lineTotal: i.lineRevenue,
      roundNumber: i.roundNumber,
    }));

  const kitchenItems = order.items
    .filter((i) => i.station === "kitchen")
    .map((i) => ({
      productId: i.productId,
      productName: i.productName,
      station: "kitchen" as const,
      qty: i.qty,
      unitPrice: i.unitPrice,
      lineTotal: i.lineRevenue,
      roundNumber: i.roundNumber,
    }));

  const taxRatePct = business.taxRatePct || 0;
  const total = order.totalRevenue;
  const taxAmount =
    taxRatePct > 0
      ? Number((total - total / (1 + taxRatePct / 100)).toFixed(2))
      : 0;
  const subtotal = Number((total - taxAmount).toFixed(2));

  return {
    barTicket:
      barItems.length > 0
        ? {
            ticketId: `re_bar_${order.id}`,
            station: "bar",
            printerName: business.printers.barPrinterName,
            orderId: order.id,
            orderNumber: order.orderNumber,
            tableName: order.tableName,
            guestCount: order.guestCount,
            roundNumber: order.roundCount,
            staffName: order.createdByName,
            staffRole: order.createdByRole,
            note: order.note,
            createdAt: order.createdAt,
            items: barItems,
            subtotal: barItems.reduce((s, i) => s + i.lineTotal, 0),
            taxRatePct: 0,
            taxAmount: 0,
            total: barItems.reduce((s, i) => s + i.lineTotal, 0),
          }
        : null,
    kitchenTicket:
      kitchenItems.length > 0
        ? {
            ticketId: `re_kuz_${order.id}`,
            station: "kitchen",
            printerName: business.printers.kitchenPrinterName,
            orderId: order.id,
            orderNumber: order.orderNumber,
            tableName: order.tableName,
            guestCount: order.guestCount,
            roundNumber: order.roundCount,
            staffName: order.createdByName,
            staffRole: order.createdByRole,
            note: order.note,
            createdAt: order.createdAt,
            items: kitchenItems,
            subtotal: kitchenItems.reduce((s, i) => s + i.lineTotal, 0),
            taxRatePct: 0,
            taxAmount: 0,
            total: kitchenItems.reduce((s, i) => s + i.lineTotal, 0),
          }
        : null,
    clientReceipt: {
      ticketId: `re_cli_${order.id}`,
      station: "client",
      printerName: business.printers.clientPrinterName,
      orderId: order.id,
      orderNumber: order.orderNumber,
      tableName: order.tableName,
      guestCount: order.guestCount,
      roundNumber: order.roundCount,
      staffName: order.closedByName || order.createdByName,
      staffRole: order.createdByRole,
      note: order.note,
      createdAt: order.completedAt || order.createdAt,
      items: order.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        station: i.station,
        qty: i.qty,
        unitPrice: i.unitPrice,
        lineTotal: i.lineRevenue,
        roundNumber: i.roundNumber,
      })),
      subtotal,
      taxRatePct,
      taxAmount,
      total,
      qrPayload: order.qrPayload,
      qrVerificationCode: order.qrVerificationCode,
      qrSvg: order.qrSvg,
    },
  };
}

export default function TableOrderModal({
  tableName,
  existingOrder,
  business,
  currentUser,
  activeLocationId,
  products,
  inventory,
  onClose,
  onRefresh,
  onOpenPrintModal,
  onNotify,
}: TableOrderModalProps) {
  const isManager = currentUser.role === "manager";
  const cur = business.currency;

  const [guestCount, setGuestCount] = useState<number>(
    existingOrder?.guestCount || (tableName === "BANAK" ? 1 : 2)
  );
  const [search, setSearch] = useState("");
  const [stationFilter, setStationFilter] = useState<"all" | "kitchen" | "bar">(
    "all"
  );
  const [selectedCategory, setSelectedCategory] = useState("Të gjitha");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Manager-only inline modification state for already-sent items
  const [managerEditOpen, setManagerEditOpen] = useState(false);
  const [editSentItems, setEditSentItems] = useState<Record<string, number>>(
    {}
  );
  const [editSaving, setEditSaving] = useState(false);

  // Quick Waste Modal
  const [wasteOpen, setWasteOpen] = useState(false);
  const [wasteItemId, setWasteItemId] = useState(inventory[0]?.id || "");
  const [wasteQty, setWasteQty] = useState("");
  const [wasteReason, setWasteReason] = useState("");

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );
  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of activeProducts) {
      if (p.category) set.add(p.category);
    }
    return ["Të gjitha", ...Array.from(set)];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (stationFilter !== "all" && p.station !== stationFilter) return false;
      if (selectedCategory !== "Të gjitha" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [activeProducts, stationFilter, selectedCategory, search]);

  const cartLines = useMemo(() => {
    return Object.entries(cart)
      .filter(([, q]) => q > 0)
      .map(([pid, qty]) => {
        const product = productMap.get(pid);
        if (!product) return null;
        return {
          product,
          qty,
          lineTotal: Number((product.price * qty).toFixed(2)),
        };
      })
      .filter(
        (x): x is { product: Product; qty: number; lineTotal: number } =>
          x !== null
      );
  }, [cart, productMap]);

  const newRoundTotal = useMemo(
    () => Number(cartLines.reduce((s, l) => s + l.lineTotal, 0).toFixed(2)),
    [cartLines]
  );
  const barCount = useMemo(
    () =>
      cartLines
        .filter((l) => l.product.station === "bar")
        .reduce((s, l) => s + l.qty, 0),
    [cartLines]
  );
  const kitchenCount = useMemo(
    () =>
      cartLines
        .filter((l) => l.product.station === "kitchen")
        .reduce((s, l) => s + l.qty, 0),
    [cartLines]
  );

  const addProduct = (product: Product) => {
    const curQty = cart[product.id] || 0;
    if (
      product.availablePortions !== null &&
      product.availablePortions !== undefined &&
      curQty + 1 > product.availablePortions
    ) {
      onNotify(
        "error",
        `Stok i pamjaftueshëm për "${product.name}" (maks. ${product.availablePortions} racione).`
      );
      return;
    }
    setCart((prev) => ({ ...prev, [product.id]: curQty + 1 }));
  };

  const setProductQty = (productId: string, nextQty: number) => {
    const product = productMap.get(productId);
    if (nextQty <= 0) {
      setCart((prev) => {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      });
      return;
    }
    if (
      product &&
      product.availablePortions !== null &&
      product.availablePortions !== undefined &&
      nextQty > product.availablePortions
    ) {
      onNotify(
        "error",
        `Maksimumi në stok është ${product.availablePortions}.`
      );
      return;
    }
    setCart((prev) => ({ ...prev, [productId]: nextQty }));
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = activeProducts.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === q) ||
        p.sku.toLowerCase() === q
    );
    if (exact) {
      e.preventDefault();
      addProduct(exact);
      setSearch("");
    }
  };

  const handleSendRound = async (targetStatus: "OPEN" | "COMPLETED") => {
    if (cartLines.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: activeLocationId,
          tableName: existingOrder ? existingOrder.tableName : tableName,
          guestCount,
          note,
          status: targetStatus,
          appendToOrderId: existingOrder?.id || undefined,
          items: cartLines.map((l) => ({
            productId: l.product.id,
            qty: l.qty,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Dërgimi i porosisë dështoi.");
        return;
      }

      await onRefresh();
      onClose();

      onNotify(
        "success",
        targetStatus === "OPEN"
          ? `${data.order.tableName}: Porosia u dërgua në Bar/Kuzhinë!`
          : `${data.order.tableName}: Fatura ${data.order.orderNumber} u mbyll!`
      );

      if (business.printers.autoOpenPrintModal && data.routedTickets) {
        onOpenPrintModal({
          kind: "STATION_TICKETS",
          title:
            targetStatus === "OPEN"
              ? `Dërguar në Stacione — ${data.order.tableName} (${data.order.orderNumber})`
              : `Fatura e Klientit — ${data.order.tableName} (${data.order.orderNumber})`,
          defaultTab:
            targetStatus === "COMPLETED"
              ? "client"
              : data.routedTickets.barTicket &&
                data.routedTickets.kitchenTicket
              ? "all"
              : data.routedTickets.barTicket
              ? "bar"
              : "kitchen",
          barTicket: data.routedTickets.barTicket,
          kitchenTicket: data.routedTickets.kitchenTicket,
          clientReceipt: data.routedTickets.clientReceipt,
        });
      }
    } catch {
      onNotify("error", "Gabim lidhjeje me serverin.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSettleExistingTable = async () => {
    if (!existingOrder) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${existingOrder.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestCount }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Mbyllja e tavolinës dështoi.");
        return;
      }
      await onRefresh();
      onClose();
      onNotify(
        "success",
        `${existingOrder.tableName} (${existingOrder.orderNumber}) u mbyll me sukses!`
      );
      onOpenPrintModal({
        kind: "STATION_TICKETS",
        title: `Fatura e Plotë e Klientit — ${existingOrder.tableName} (${existingOrder.orderNumber})`,
        defaultTab: "client",
        barTicket: null,
        kitchenTicket: null,
        clientReceipt: data.clientReceipt,
      });
    } catch {
      onNotify("error", "Gabim lidhjeje me serverin.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReprintExisting = () => {
    if (!existingOrder) return;
    const tickets = buildRoutedTicketsFromOrder(existingOrder, business);
    onOpenPrintModal({
      kind: "STATION_TICKETS",
      title: `Fletët & Fatura — ${existingOrder.tableName} (${existingOrder.orderNumber})`,
      defaultTab: "client",
      ...tickets,
    });
  };

  // Manager-Only: Start editing already-sent items
  const openManagerEditMode = () => {
    if (!isManager || !existingOrder) return;
    const agg: Record<string, number> = {};
    for (const it of existingOrder.items) {
      agg[it.productId] = (agg[it.productId] || 0) + it.qty;
    }
    setEditSentItems(agg);
    setManagerEditOpen(true);
  };

  const handleSaveManagerEdit = async () => {
    if (!isManager || !existingOrder) return;
    const items = Object.entries(editSentItems)
      .filter(([, q]) => q > 0)
      .map(([productId, qty]) => ({ productId, qty }));
    if (items.length === 0) {
      onNotify(
        "error",
        "Duhet të mbetet të paktën 1 artikull ose përdorni Anulo Tavolinën."
      );
      return;
    }
    setEditSaving(true);
    try {
      const res = await fetch(`/api/orders/${existingOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestCount,
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Modifikimi dështoi.");
        return;
      }
      setManagerEditOpen(false);
      await onRefresh();
      onNotify(
        "success",
        `Porosia ${existingOrder.orderNumber} u modifikua nga Menaxheri.`
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    } finally {
      setEditSaving(false);
    }
  };

  const handleManagerVoidTable = async () => {
    if (!isManager || !existingOrder) return;
    const reason = window.prompt(
      `Arsyeja e anulimit të ${existingOrder.tableName} (${existingOrder.orderNumber}):`,
      "Anulim me autorizim Menaxheri"
    );
    if (reason === null) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${existingOrder.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Anulimi dështoi.");
        return;
      }
      await onRefresh();
      onClose();
      onNotify(
        "success",
        `${existingOrder.tableName} u anulua dhe stoku u rikthye.`
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickWaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wasteItemId || !Number(wasteQty)) return;
    try {
      const res = await fetch(`/api/inventory/${wasteItemId}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "WASTE",
          mode: "DELTA",
          value: -Math.abs(Number(wasteQty)),
          note: wasteReason || `Firo (${tableName})`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Regjistrimi i firos dështoi.");
        return;
      }
      setWasteOpen(false);
      setWasteQty("");
      setWasteReason("");
      await onRefresh();
      onNotify("success", "Firo u regjistrua në stok.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="no-print fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-xs sm:p-4">
      <div className="flex h-[96vh] w-full max-w-7xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Touch Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              className={`rounded-2xl px-3.5 py-2 text-base font-extrabold ${
                existingOrder
                  ? "bg-amber-500 text-white"
                  : "bg-slate-900 text-white"
              }`}
            >
              {tableName}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-slate-900">
                  {existingOrder
                    ? `E Zënë • ${existingOrder.orderNumber}`
                    : "Tavolinë e Lirë — Hapje Porosie"}
                </span>
                {existingOrder && (
                  <span className="text-xs text-slate-500">
                    ({existingOrder.createdByName} •{" "}
                    {formatTimeOnly(existingOrder.createdAt)})
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Pijet dërgohen automatikisht në Bar, ushqimet në Kuzhinë
              </p>
            </div>
          </div>

          {/* 1-Tap Guest Count Touch Stepper */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5">
              <Users className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-bold text-slate-600">
                Mysafirë:
              </span>
              <button
                type="button"
                onClick={() => setGuestCount((g) => Math.max(1, g - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 active:scale-95"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-7 text-center text-base font-extrabold tabular-nums text-slate-900">
                {guestCount}
              </span>
              <button
                type="button"
                onClick={() => setGuestCount((g) => g + 1)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
              Mbyll
            </button>
          </div>
        </div>

        {/* Workspace Split: Menu Picker (Left) + Table Ticket (Right) */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* LEFT: Touch Product Catalog */}
          <div className="flex flex-col overflow-hidden border-b border-slate-200 bg-[#F7F8FA] p-4 lg:col-span-7 lg:border-r lg:border-b-0 xl:col-span-8">
            {/* Search & Station Touch Filter */}
            <div className="space-y-2.5 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleBarcodeEnter}
                    placeholder="Kërko ose skano barkod..."
                    className="min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white pr-3 pl-10 text-sm font-medium outline-none focus:border-slate-900"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStationFilter("all")}
                    className={`min-h-[46px] rounded-2xl px-3.5 text-xs font-extrabold transition ${
                      stationFilter === "all"
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Të Gjitha
                  </button>
                  <button
                    type="button"
                    onClick={() => setStationFilter("bar")}
                    className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold transition ${
                      stationFilter === "bar"
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Wine className="h-3.5 w-3.5" /> Bar
                  </button>
                  <button
                    type="button"
                    onClick={() => setStationFilter("kitchen")}
                    className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold transition ${
                      stationFilter === "kitchen"
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <ChefHat className="h-3.5 w-3.5" /> Kuzhinë
                  </button>

                  <button
                    type="button"
                    onClick={() => setWasteOpen(true)}
                    className="inline-flex min-h-[46px] items-center gap-1 rounded-2xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-900 hover:bg-amber-100"
                    title="Regjistro Firo"
                  >
                    <Flame className="h-3.5 w-3.5" /> Firo
                  </button>
                </div>
              </div>

              {/* Category Touch Pills */}
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[42px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition ${
                      selectedCategory === cat
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Large Touch Product Grid */}
            <div className="flex-1 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((p) => {
                  const outOfStock =
                    p.availablePortions !== null &&
                    p.availablePortions !== undefined &&
                    p.availablePortions <= 0;
                  const inCart = cart[p.id] || 0;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addProduct(p)}
                      className={`relative flex min-h-[96px] flex-col justify-between rounded-2xl border p-3.5 text-left transition active:scale-[0.98] ${
                        outOfStock
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 opacity-50"
                          : inCart > 0
                          ? "border-emerald-600 bg-white ring-2 ring-emerald-600/20 shadow-xs"
                          : "border-slate-200 bg-white hover:border-slate-300 shadow-2xs"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="line-clamp-2 text-sm font-extrabold leading-snug text-slate-900">
                          {p.name}
                        </span>
                        {inCart > 0 && (
                          <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-extrabold text-white tabular-nums">
                            {inCart}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-end justify-between">
                        <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                          {formatMoney(p.price, cur)}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {outOfStock
                            ? "Pa stok"
                            : p.station === "bar"
                            ? "Bar"
                            : "Kuzhinë"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Table Order Ticket & Actions */}
          <div className="flex flex-col justify-between overflow-y-auto bg-white p-4 lg:col-span-5 xl:col-span-4">
            <div className="space-y-3 overflow-y-auto pr-0.5">
              {/* Already-Sent Items on Occupied Table */}
              {existingOrder && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-amber-700" />
                      <span className="text-xs font-extrabold uppercase text-amber-950">
                        Dërguar në Tavolinë (Raundi #{existingOrder.roundCount})
                      </span>
                    </div>

                    {/* STRICT RBAC: Only Managers can edit or void already-sent orders */}
                    {isManager && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            managerEditOpen
                              ? setManagerEditOpen(false)
                              : openManagerEditMode()
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                        >
                          <Edit3 className="h-3 w-3" />
                          {managerEditOpen ? "Mbyll" : "Modifiko"}
                        </button>
                        <button
                          type="button"
                          onClick={handleManagerVoidTable}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Ban className="h-3 w-3" /> Anulo
                        </button>
                      </div>
                    )}
                  </div>

                  {!managerEditOpen ? (
                    <div className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                      {existingOrder.items.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between text-slate-800"
                        >
                          <span className="font-semibold">
                            {it.qty}x {it.productName}
                          </span>
                          <span className="font-bold tabular-nums">
                            {formatMoney(it.lineRevenue, cur)}
                          </span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between border-t border-amber-200/80 pt-1.5 font-extrabold text-slate-900">
                        <span>Nëntotali Aktual:</span>
                        <span className="tabular-nums">
                          {formatMoney(existingOrder.totalRevenue, cur)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Manager Inline Edit Mode */
                    <div className="mt-2.5 space-y-2">
                      <div className="max-h-44 space-y-1.5 overflow-y-auto">
                        {Object.entries(editSentItems).map(([pid, qty]) => {
                          const pName =
                            productMap.get(pid)?.name ||
                            existingOrder.items.find(
                              (x) => x.productId === pid
                            )?.productName ||
                            pid;
                          return (
                            <div
                              key={pid}
                              className="flex items-center justify-between rounded-xl bg-white px-2.5 py-1.5 border border-amber-200"
                            >
                              <span className="truncate text-xs font-bold text-slate-900 pr-2">
                                {pName}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditSentItems((prev) => ({
                                      ...prev,
                                      [pid]: Math.max(0, (prev[pid] || 0) - 1),
                                    }))
                                  }
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditSentItems((prev) => ({
                                      ...prev,
                                      [pid]: (prev[pid] || 0) + 1,
                                    }))
                                  }
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={editSaving}
                        onClick={handleSaveManagerEdit}
                        className="min-h-[42px] w-full rounded-xl bg-amber-600 text-xs font-extrabold text-white hover:bg-amber-700"
                      >
                        {editSaving
                          ? "Po ruhet..."
                          : "Ruaj Modifikimin e Menaxherit"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* New Round Items to Send */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {existingOrder
                      ? `Shtesë e Re (Raundi #${existingOrder.roundCount + 1})`
                      : "Artikujt e Porosisë"}
                  </span>
                  {cartLines.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart({})}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Pastro
                    </button>
                  )}
                </div>

                {cartLines.length === 0 ? (
                  <div className="flex min-h-[140px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                    <ShoppingBag className="h-7 w-7 text-slate-300" />
                    <p className="mt-1.5 text-xs font-semibold text-slate-500">
                      {existingOrder
                        ? "Prekni produktet majtas për të shtuar raund të ri ose mbyllni faturën poshtë"
                        : "Prekni produktet majtas për të krijuar porosinë"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {cartLines.map(({ product, qty, lineTotal }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-extrabold text-slate-900">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {formatMoney(product.price, cur)} •{" "}
                            {product.station === "bar" ? "Bar" : "Kuzhinë"}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setProductQty(product.id, qty - 1)}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 active:scale-95"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-6 text-center text-sm font-extrabold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setProductQty(product.id, qty + 1)}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 active:scale-95"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        <span className="w-16 text-right text-xs font-extrabold tabular-nums text-slate-900">
                          {formatMoney(lineTotal, cur)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {cartLines.length > 0 && (
                <>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    {barCount > 0 && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                        {barCount} Pije → Bar
                      </span>
                    )}
                    {kitchenCount > 0 && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                        {kitchenCount} Ushqim → Kuzhinë
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Shënim për Barin/Kuzhinën..."
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-slate-900 focus:bg-white"
                  />
                </>
              )}
            </div>

            {/* Bottom Touch Checkout Bar */}
            <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">
                  Totali i Tavolinës:
                </span>
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatMoney(
                    (existingOrder?.totalRevenue || 0) + newRoundTotal,
                    cur
                  )}
                </span>
              </div>

              {cartLines.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSendRound("OPEN")}
                    className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-slate-900 px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4 text-emerald-400" />
                    Dërgo Bar/Kuzhinë
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSendRound("COMPLETED")}
                    className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                  >
                    <QrCode className="h-4 w-4" />
                    Mbyll & Fatura QR
                  </button>
                </div>
              ) : existingOrder ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleReprintExisting}
                    className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 hover:bg-slate-50 active:scale-[0.98]"
                  >
                    <Printer className="h-4 w-4" />
                    Printo Fletët
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSettleExistingTable}
                    className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                  >
                    <QrCode className="h-4 w-4" />
                    Mbyll Faturën & QR
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  className="min-h-[54px] w-full rounded-2xl bg-slate-100 text-xs font-extrabold text-slate-400"
                >
                  Zgjidhni artikuj për të hapur tavolinën
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Waste Sub-Modal */}
      {wasteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Regjistro Firo Operacionale
              </h3>
              <button
                type="button"
                onClick={() => setWasteOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleQuickWaste} className="mt-4 space-y-3">
              <select
                value={wasteItemId}
                onChange={(e) => setWasteItemId(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.onHand} {unitLabel(i.baseUnit)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={wasteQty}
                onChange={(e) => setWasteQty(e.target.value)}
                placeholder="Sasia e dëmtuar..."
                className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                type="text"
                value={wasteReason}
                onChange={(e) => setWasteReason(e.target.value)}
                placeholder="Arsyeja..."
                className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWasteOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-xs font-bold"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-amber-600 px-5 text-xs font-bold text-white"
                >
                  Zbrit nga Stoku
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
