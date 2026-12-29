"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChefHat,
  Edit3,
  Flame,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  Users,
  Utensils,
  Wine,
  X,
} from "lucide-react";
import {
  formatDateTime,
  formatMoney,
  formatTimeOnly,
  unitLabel,
} from "@/lib/format";
import type {
  BusinessSettings,
  InventoryItem,
  Order,
  Product,
  RoutedStationTicket,
  SafeUser,
} from "@/lib/types";
import type { PrintModalPayload } from "./PrintCenterModal";

interface PosViewProps {
  business: BusinessSettings;
  currentUser: SafeUser;
  activeLocationId: string;
  products: Product[];
  inventory: InventoryItem[];
  orders: Order[];
  onRefresh: () => Promise<void>;
  onOpenPrintModal: (payload: PrintModalPayload) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

const PRESET_TABLES = [
  "Banaku",
  "Tavolina 1",
  "Tavolina 2",
  "Tavolina 3",
  "Tavolina 4",
  "Tavolina 5",
  "Tavolina 6",
  "Tavolina 7",
  "Tavolina 8",
  "Tavolina 9",
  "Tavolina 10",
  "Tavolina 11",
  "Tavolina 12",
  "Veranda 1",
  "Veranda 2",
  "Veranda 3",
  "Veranda 4",
];

function buildClientTicketFromOrder(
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

export default function PosView({
  business,
  currentUser,
  activeLocationId,
  products,
  inventory,
  orders,
  onRefresh,
  onOpenPrintModal,
  onNotify,
}: PosViewProps) {
  const isManager = currentUser.role === "manager";
  const cur = business.currency;

  // Product filtering
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Të gjitha");
  const [stationFilter, setStationFilter] = useState<"all" | "kitchen" | "bar">(
    "all"
  );

  // Cart & Table State
  const [cart, setCart] = useState<Record<string, number>>({});
  const [tableName, setTableName] = useState("Tavolina 1");
  const [guestCount, setGuestCount] = useState<number>(2);
  const [note, setNote] = useState("");
  const [appendToOrderId, setAppendToOrderId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Quick Waste Modal
  const [wasteModalOpen, setWasteModalOpen] = useState(false);
  const [wasteItemId, setWasteItemId] = useState(inventory[0]?.id || "");
  const [wasteQty, setWasteQty] = useState("");
  const [wasteReason, setWasteReason] = useState("");

  // Manager-Only Edit Sent Order Modal
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editTableName, setEditTableName] = useState("");
  const [editGuestCount, setEditGuestCount] = useState(1);
  const [editNote, setEditNote] = useState("");
  const [editItems, setEditItems] = useState<Record<string, number>>({});
  const [editSaving, setEditSaving] = useState(false);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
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
      if (
        selectedCategory !== "Të gjitha" &&
        p.category !== selectedCategory
      ) {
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

  const openOrders = useMemo(
    () => orders.filter((o) => o.status === "OPEN"),
    [orders]
  );

  const recentOrders = useMemo(() => orders.slice(0, 20), [orders]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const cartLines = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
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

  const cartCount = useMemo(
    () => cartLines.reduce((s, l) => s + l.qty, 0),
    [cartLines]
  );
  const cartTotal = useMemo(
    () => Number(cartLines.reduce((s, l) => s + l.lineTotal, 0).toFixed(2)),
    [cartLines]
  );
  const cartBarCount = useMemo(
    () =>
      cartLines
        .filter((l) => l.product.station === "bar")
        .reduce((s, l) => s + l.qty, 0),
    [cartLines]
  );
  const cartKitchenCount = useMemo(
    () =>
      cartLines
        .filter((l) => l.product.station === "kitchen")
        .reduce((s, l) => s + l.qty, 0),
    [cartLines]
  );

  const appendingOrder = useMemo(
    () => openOrders.find((o) => o.id === appendToOrderId) || null,
    [openOrders, appendToOrderId]
  );

  const addToCart = (product: Product) => {
    const currentQty = cart[product.id] || 0;
    if (
      product.availablePortions !== null &&
      product.availablePortions !== undefined &&
      currentQty + 1 > product.availablePortions
    ) {
      onNotify(
        "error",
        `Stok i pamjaftueshëm për "${product.name}" (maksimumi ${product.availablePortions} racione).`
      );
      return;
    }
    setCart((prev) => ({ ...prev, [product.id]: currentQty + 1 }));
  };

  const updateCartQty = (productId: string, nextQty: number) => {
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
        `Maksimumi i disponueshëm në stok është ${product.availablePortions}.`
      );
      return;
    }
    setCart((prev) => ({ ...prev, [productId]: nextQty }));
  };

  const handleBarcodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
      addToCart(exact);
      setSearch("");
    }
  };

  const handleStartAppendRound = (order: Order) => {
    setAppendToOrderId(order.id);
    setTableName(order.tableName);
    setGuestCount(order.guestCount);
    setNote("");
    setMobileCartOpen(true);
    onNotify(
      "success",
      `Po shtoni Raundin #${order.roundCount + 1} për ${order.tableName}.`
    );
  };

  const handleCancelAppendMode = () => {
    setAppendToOrderId(null);
    setNote("");
  };

  const handleSubmitOrder = async (targetStatus: "OPEN" | "COMPLETED") => {
    if (cartLines.length === 0) {
      onNotify("error", "Shtoni të paktën një produkt në porosi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: activeLocationId,
          tableName,
          guestCount,
          note,
          status: targetStatus,
          appendToOrderId: appendToOrderId || undefined,
          items: cartLines.map((l) => ({
            productId: l.product.id,
            qty: l.qty,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Porosia nuk u regjistrua.");
        return;
      }

      setCart({});
      setNote("");
      setAppendToOrderId(null);
      setMobileCartOpen(false);
      await onRefresh();

      const routed = data.routedTickets;
      onNotify(
        "success",
        targetStatus === "OPEN"
          ? `Porosia ${data.order.orderNumber} (${data.order.tableName}) u dërgua në Bar/Kuzhinë!`
          : `Fatura ${data.order.orderNumber} u mbyll dhe është gati për printim!`
      );

      if (business.printers.autoOpenPrintModal && routed) {
        onOpenPrintModal({
          kind: "STATION_TICKETS",
          title:
            targetStatus === "OPEN"
              ? `Dërguar në Stacione — ${data.order.tableName} (${data.order.orderNumber})`
              : `Faturë e Mbyllur & Stacionet — ${data.order.tableName} (${data.order.orderNumber})`,
          defaultTab:
            targetStatus === "COMPLETED"
              ? "client"
              : routed.barTicket && routed.kitchenTicket
              ? "all"
              : routed.barTicket
              ? "bar"
              : "kitchen",
          barTicket: routed.barTicket,
          kitchenTicket: routed.kitchenTicket,
          clientReceipt: routed.clientReceipt,
        });
      }
    } catch {
      onNotify("error", "Gabim rrjeti gjatë dërgimit të porosisë.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteOpenTable = async (order: Order) => {
    try {
      const res = await fetch(`/api/orders/${order.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestCount: order.guestCount }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Mbyllja e tavolinës dështoi.");
        return;
      }
      if (appendToOrderId === order.id) {
        setAppendToOrderId(null);
      }
      await onRefresh();
      onNotify(
        "success",
        `${order.tableName} (${order.orderNumber}) u mbyll me sukses.`
      );
      onOpenPrintModal({
        kind: "STATION_TICKETS",
        title: `Fatura e Plotë e Klientit — ${order.tableName} (${order.orderNumber})`,
        defaultTab: "client",
        barTicket: null,
        kitchenTicket: null,
        clientReceipt: data.clientReceipt,
      });
    } catch {
      onNotify("error", "Gabim lidhjeje me serverin.");
    }
  };

  const handleReprintOrder = (
    order: Order,
    defaultTab: "client" | "all" = "client"
  ) => {
    const tickets = buildClientTicketFromOrder(order, business);
    onOpenPrintModal({
      kind: "STATION_TICKETS",
      title: `Printim — ${order.tableName} (${order.orderNumber})`,
      defaultTab,
      ...tickets,
    });
  };

  // Manager-Only: Open Edit Sent Order Modal
  const handleOpenManagerEdit = (order: Order) => {
    if (!isManager) return;
    const agg: Record<string, number> = {};
    for (const it of order.items) {
      agg[it.productId] = (agg[it.productId] || 0) + it.qty;
    }
    setEditingOrder(order);
    setEditTableName(order.tableName);
    setEditGuestCount(order.guestCount);
    setEditNote(order.note || "");
    setEditItems(agg);
  };

  const handleSaveManagerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !isManager) return;

    const itemsArray = Object.entries(editItems)
      .filter(([, q]) => q > 0)
      .map(([productId, qty]) => ({ productId, qty }));

    if (itemsArray.length === 0) {
      onNotify(
        "error",
        "Porosia duhet të ketë të paktën 1 artikull ose përdorni Anulo."
      );
      return;
    }

    setEditSaving(true);
    try {
      const res = await fetch(`/api/orders/${editingOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableName: editTableName,
          guestCount: editGuestCount,
          note: editNote,
          items: itemsArray,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Modifikimi dështoi.");
        return;
      }
      setEditingOrder(null);
      await onRefresh();
      onNotify(
        "success",
        `Porosia ${data.order.orderNumber} u modifikua nga Menaxheri dhe stoku u rillogarit.`
      );
    } catch {
      onNotify("error", "Gabim gjatë ruajtjes së modifikimit.");
    } finally {
      setEditSaving(false);
    }
  };

  // Manager-Only: Void Sent Order
  const handleManagerVoidOrder = async (order: Order) => {
    if (!isManager) return;
    const reason = window.prompt(
      `Arsyeja e anulimit të porosisë ${order.orderNumber} (${order.tableName}):`,
      "Gabim porosie / Anulim nga klienti"
    );
    if (reason === null) return;

    try {
      const res = await fetch(`/api/orders/${order.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Anulimi dështoi.");
        return;
      }
      if (appendToOrderId === order.id) setAppendToOrderId(null);
      await onRefresh();
      onNotify(
        "success",
        `Porosia ${order.orderNumber} u anulua dhe përbërësit u kthyen në stok.`
      );
    } catch {
      onNotify("error", "Gabim lidhjeje gjatë anulimit.");
    }
  };

  const handleQuickWasteSubmit = async (e: React.FormEvent) => {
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
          note: wasteReason || "Firo nga Arka POS",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Regjistrimi i firos dështoi.");
        return;
      }
      setWasteModalOpen(false);
      setWasteQty("");
      setWasteReason("");
      await onRefresh();
      onNotify("success", "Firo u regjistrua dhe stoku u përditësua.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const renderCartPanelContent = () => (
    <div className="flex h-full flex-col">
      {/* Append Mode Banner if adding a round to an Open Table */}
      {appendingOrder ? (
        <div className="mb-3 rounded-2xl border border-amber-300 bg-amber-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold uppercase text-amber-900">
                Shtim Raundi #{appendingOrder.roundCount + 1} •{" "}
                {appendingOrder.tableName}
              </p>
              <p className="text-[11px] text-amber-800">
                Fatura aktuale: {formatMoney(appendingOrder.totalRevenue, cur)}{" "}
                ({appendingOrder.orderNumber})
              </p>
            </div>
            <button
              type="button"
              onClick={handleCancelAppendMode}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Tavolinë e Re
            </button>
          </div>
        </div>
      ) : null}

      {/* Table & Guest Count Controls */}
      <div className="grid grid-cols-12 gap-2.5 border-b border-slate-200 pb-3">
        <div className="col-span-7">
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Tavolina
          </label>
          <select
            value={tableName}
            disabled={Boolean(appendingOrder)}
            onChange={(e) => setTableName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600 disabled:bg-slate-100"
          >
            {PRESET_TABLES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-5">
          <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <Users className="h-3 w-3" /> Mysafirë
          </label>
          <div className="flex items-center justify-between rounded-xl border border-slate-300 bg-white px-1.5 py-1">
            <button
              type="button"
              onClick={() => setGuestCount((g) => Math.max(1, g - 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="text-sm font-extrabold tabular-nums text-slate-900">
              {guestCount}
            </span>
            <button
              type="button"
              onClick={() => setGuestCount((g) => g + 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Station Routing Preview Pills */}
      {cartLines.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          {cartBarCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700 border border-indigo-200">
              <Wine className="h-3 w-3" /> {cartBarCount} Pije → Bar
            </span>
          )}
          {cartKitchenCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 border border-amber-200">
              <ChefHat className="h-3 w-3" /> {cartKitchenCount} Ushqim → Kuzhinë
            </span>
          )}
        </div>
      )}

      {/* Cart Items */}
      <div className="my-3 flex-1 space-y-2 overflow-y-auto pr-1 min-h-[160px] max-h-[340px]">
        {cartLines.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
            <ShoppingBag className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-xs font-semibold text-slate-500">
              Klikoni artikujt për të krijuar porosinë e tavolinës
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Pijet dërgohen automatikisht në Bar, ushqimet në Kuzhinë
            </p>
          </div>
        ) : (
          cartLines.map(({ product, qty, lineTotal }) => (
            <div
              key={product.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                      product.station === "bar"
                        ? "bg-indigo-500"
                        : "bg-amber-500"
                    }`}
                    title={
                      product.station === "bar"
                        ? "Printeri i Barit"
                        : "Printeri i Kuzhinës"
                    }
                  />
                  <p className="truncate text-xs font-bold text-slate-900">
                    {product.name}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {formatMoney(product.price, cur)} •{" "}
                  {product.station === "bar" ? "Bar" : "Kuzhinë"}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateCartQty(product.id, qty - 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => updateCartQty(product.id, qty + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <div className="w-16 text-right text-xs font-extrabold text-slate-900 tabular-nums">
                {formatMoney(lineTotal, cur)}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Order Note */}
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Shënim për Barin/Kuzhinën (p.sh. pa akull, mirë e pjekur)..."
        className="mb-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-600 focus:bg-white"
      />

      {/* Totals & Checkout Buttons */}
      <div className="border-t border-slate-200 pt-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-600">
            {appendingOrder ? "Shtesa e këtij raundi:" : "Totali i Porosisë:"}
          </span>
          <span className="text-lg font-extrabold text-slate-900 tabular-nums">
            {formatMoney(cartTotal, cur)}
          </span>
        </div>
        {appendingOrder && (
          <div className="flex items-center justify-between text-xs text-emerald-700 font-bold">
            <span>Totali i ri i tavolinës:</span>
            <span className="tabular-nums">
              {formatMoney(appendingOrder.totalRevenue + cartTotal, cur)}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={submitting || cartLines.length === 0}
            onClick={() => handleSubmitOrder("OPEN")}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5 text-emerald-400" />
            Dërgo Bar/Kuzhinë
          </button>

          <button
            type="button"
            disabled={submitting || cartLines.length === 0}
            onClick={() => handleSubmitOrder("COMPLETED")}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <QrCode className="h-3.5 w-3.5" />
            Mbyll & Fatura Klientit
          </button>
        </div>

        {cartLines.length > 0 && (
          <button
            type="button"
            onClick={() => setCart({})}
            className="flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600"
          >
            <Trash2 className="h-3 w-3" /> Pastro shportën pa dërguar
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-20 lg:pb-6">
      {/* Active Open Tables Strip */}
      {openOrders.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-sm font-extrabold text-slate-900">
                Tavolinat e Hapura ({openOrders.length})
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              {isManager
                ? "Menaxheri: Mund të shtoni raund, mbyllni, modifikoni ose anuloni"
                : "Klikoni + Raund për porosi shtesë ose Fatura & Mbyll"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {openOrders.map((o) => {
              const isSelectedForAppend = appendToOrderId === o.id;
              return (
                <div
                  key={o.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    isSelectedForAppend
                      ? "border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-600/15"
                      : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {o.tableName}
                        </span>
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {o.orderNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {o.guestCount} mysafirë • Raundi #{o.roundCount} •{" "}
                        {o.createdByName} ({formatTimeOnly(o.createdAt)})
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                      {formatMoney(o.totalRevenue, cur)}
                    </span>
                  </div>

                  <div className="mt-2 line-clamp-1 text-[11px] text-slate-600">
                    {o.items
                      .map((i) => `${i.qty}x ${i.productName}`)
                      .join(", ")}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStartAppendRound(o)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3 w-3" /> Raund
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCompleteOpenTable(o)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Fatura & Mbyll
                    </button>

                    <button
                      type="button"
                      onClick={() => handleReprintOrder(o, "all")}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                      title="Shiko fletët e Barit, Kuzhinës dhe Klientit"
                    >
                      <Printer className="h-3 w-3" />
                    </button>

                    {/* STRICT RBAC: Only Managers see Edit / Void buttons on sent orders */}
                    {isManager && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenManagerEdit(o)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                          title="Modifiko porosinë e dërguar (Vetëm Menaxheri)"
                        >
                          <Edit3 className="h-3 w-3" /> Ndrysho
                        </button>
                        <button
                          type="button"
                          onClick={() => handleManagerVoidOrder(o)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                          title="Anulo porosinë & kthe stokun (Vetëm Menaxheri)"
                        >
                          <Ban className="h-3 w-3" /> Anulo
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main POS Grid + Sticky Desktop Cart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Product Search, Filters & Cards */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[210px]">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleBarcodeKeyDown}
                  placeholder="Kërko produkt ose skano barkodin + Enter..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-3 pl-10 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:bg-white"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (inventory[0] && !wasteItemId) {
                    setWasteItemId(inventory[0].id);
                  }
                  setWasteModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <Flame className="h-4 w-4 text-amber-600" />
                Regjistro Firo
              </button>
            </div>

            {/* Station Routing Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStationFilter("all")}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  stationFilter === "all"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Të Gjitha Stacionet
              </button>
              <button
                type="button"
                onClick={() => setStationFilter("kitchen")}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  stationFilter === "kitchen"
                    ? "bg-amber-600 text-white"
                    : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                }`}
              >
                <ChefHat className="h-3.5 w-3.5" /> Ushqim (Kuzhina)
              </button>
              <button
                type="button"
                onClick={() => setStationFilter("bar")}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  stationFilter === "bar"
                    ? "bg-indigo-600 text-white"
                    : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                }`}
              >
                <Wine className="h-3.5 w-3.5" /> Pije (Bari)
              </button>
            </div>

            {/* Category Pills */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Utensils className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-700">
                Nuk u gjet asnjë produkt në këtë filtër
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product) => {
                const outOfStock =
                  product.availablePortions !== null &&
                  product.availablePortions !== undefined &&
                  product.availablePortions <= 0;
                const inCartQty = cart[product.id] || 0;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(product)}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                      outOfStock
                        ? "cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-60"
                        : inCartQty > 0
                        ? "border-emerald-600 bg-white ring-2 ring-emerald-600/15 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm active:scale-[0.99]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            product.station === "bar"
                              ? "bg-indigo-50 text-indigo-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {product.station === "bar" ? (
                            <>
                              <Wine className="h-2.5 w-2.5" /> Bar
                            </>
                          ) : (
                            <>
                              <ChefHat className="h-2.5 w-2.5" /> Kuzhinë
                            </>
                          )}
                        </span>

                        {inCartQty > 0 && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-extrabold text-white tabular-nums">
                            {inCartQty}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 line-clamp-2 text-sm font-bold text-slate-900">
                        {product.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {product.category}
                      </p>
                    </div>

                    <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-2">
                      <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {formatMoney(product.price, cur)}
                      </span>
                      {product.availablePortions !== null &&
                        product.availablePortions !== undefined && (
                          <span
                            className={`text-[10px] font-bold tabular-nums ${
                              outOfStock
                                ? "text-rose-600"
                                : product.availablePortions <= 8
                                ? "text-amber-600"
                                : "text-slate-400"
                            }`}
                          >
                            {outOfStock
                              ? "Pa stok"
                              : `${product.availablePortions} rac.`}
                          </span>
                        )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Desktop Sticky Cart / Order Builder */}
        <div className="hidden lg:block lg:col-span-5 xl:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            {renderCartPanelContent()}
          </div>
        </div>
      </div>

      {/* Recent Sent & Completed Orders History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-900">
            Porositë & Faturat e Fundit
          </h2>
          {!isManager && (
            <span className="text-[11px] font-medium text-slate-500">
              Modifikimi ose anulimi i porosive të dërguara kryhet vetëm nga
              Menaxheri
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2 pr-3">Nr.</th>
                <th className="py-2 pr-3">Tavolina</th>
                <th className="py-2 pr-3">Mysafirë</th>
                <th className="py-2 pr-3">Artikujt</th>
                <th className="py-2 pr-3">Stafi</th>
                <th className="py-2 pr-3">Statusi</th>
                <th className="py-2 pr-3 text-right">Totali</th>
                <th className="py-2 text-right">Veprime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentOrders.map((o) => (
                <tr
                  key={o.id}
                  className={o.status === "VOIDED" ? "opacity-50" : ""}
                >
                  <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">
                    {o.orderNumber}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-slate-800">
                    {o.tableName}
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">{o.guestCount}</td>
                  <td className="py-2.5 pr-3 max-w-[240px] truncate text-slate-600">
                    {o.items
                      .map((i) => `${i.qty}x ${i.productName}`)
                      .join(", ")}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    {o.createdByName}
                    <div className="text-[10px] text-slate-400">
                      {formatDateTime(o.createdAt)}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        o.status === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-700"
                          : o.status === "OPEN"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {o.status === "COMPLETED"
                        ? "E Mbyllur"
                        : o.status === "OPEN"
                        ? "E Hapur"
                        : "E Anuluar"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-bold tabular-nums text-slate-900">
                    {formatMoney(o.totalRevenue, cur)}
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      {o.status !== "VOIDED" && (
                        <button
                          type="button"
                          onClick={() => handleReprintOrder(o, "client")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                          title="Printo Faturën e Klientit me QR ose Stacionet"
                        >
                          <Receipt className="h-3 w-3" /> Fatura
                        </button>
                      )}
                      {isManager && o.status !== "VOIDED" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenManagerEdit(o)}
                            className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-800 hover:bg-amber-100"
                            title="Modifiko Porosinë (Menaxher)"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleManagerVoidOrder(o)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                            title="Anulo Porosinë & Kthe Stokun (Menaxher)"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Floating Cart Summary Bar */}
      {(cartCount > 0 || appendingOrder) && (
        <div className="fixed right-3 bottom-16 left-3 z-30 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-slate-900 px-4 py-3.5 text-white shadow-xl"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 min-w-7 items-center justify-center rounded-xl bg-emerald-500 px-2 text-xs font-extrabold text-white tabular-nums">
                {cartCount}
              </span>
              <div className="text-left">
                <p className="text-xs font-bold">
                  {tableName} • {guestCount} mysafirë
                </p>
                <p className="text-[10px] text-slate-300">
                  Kliko për dërgim në Bar/Kuzhinë ose Faturë
                </p>
              </div>
            </div>
            <span className="text-sm font-extrabold tabular-nums">
              {formatMoney(cartTotal, cur)}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Bottom Sheet */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-slate-950/60 backdrop-blur-xs lg:hidden">
          <div className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Porosia e Tavolinës
              </h3>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderCartPanelContent()}
          </div>
        </div>
      )}

      {/* Quick Waste Modal */}
      {wasteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Regjistro Firo Operacionale
              </h3>
              <button
                type="button"
                onClick={() => setWasteModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleQuickWasteSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Artikulli i Stokut
                </label>
                <select
                  value={wasteItemId}
                  onChange={(e) => setWasteItemId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.onHand} {unitLabel(i.baseUnit)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Sasia e Humbur / Dëmtuar
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={wasteQty}
                  onChange={(e) => setWasteQty(e.target.value)}
                  placeholder="p.sh. 2"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Arsyeja
                </label>
                <input
                  type="text"
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value)}
                  placeholder="p.sh. Thyerje shisheje, skadencë..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWasteModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
                >
                  Zbrit nga Stoku
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANAGER-ONLY: Modify Already-Sent Order Modal */}
      {isManager && editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="my-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-900">
                  <AlertTriangle className="h-3 w-3" /> Autorizim Menaxheri
                </span>
                <h3 className="mt-1 text-base font-extrabold text-slate-900">
                  Modifiko Porosinë e Dërguar {editingOrder.orderNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManagerEdit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Tavolina
                  </label>
                  <input
                    type="text"
                    value={editTableName}
                    onChange={(e) => setEditTableName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Numri i Mysafirëve
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editGuestCount}
                    onChange={(e) =>
                      setEditGuestCount(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Artikujt në Porosi (ndryshimi rregullon automatikisht stokun)
                </label>
                <div className="max-h-60 space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  {Object.entries(editItems).map(([pid, qty]) => {
                    const p = productMap.get(pid);
                    const name =
                      p?.name ||
                      editingOrder.items.find((x) => x.productId === pid)
                        ?.productName ||
                      pid;
                    return (
                      <div
                        key={pid}
                        className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-slate-200"
                      >
                        <span className="text-xs font-bold text-slate-800">
                          {name}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditItems((prev) => ({
                                ...prev,
                                [pid]: Math.max(0, (prev[pid] || 0) - 1),
                              }))
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditItems((prev) => ({
                                ...prev,
                                [pid]: (prev[pid] || 0) + 1,
                              }))
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add another menu item during Manager edit */}
                <div className="mt-2">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const pid = e.target.value;
                      if (!pid) return;
                      setEditItems((prev) => ({
                        ...prev,
                        [pid]: (prev[pid] || 0) + 1,
                      }));
                      e.target.value = "";
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    <option value="">+ Shto artikull tjetër në porosi...</option>
                    {activeProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatMoney(p.price, cur)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Shënim
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Mbyll
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {editSaving ? "Po ruhet..." : "Ruaj Modifikimin"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
