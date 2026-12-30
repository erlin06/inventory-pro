"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Ban,
  Bell,
  Calculator,
  CalendarDays,
  Edit3,
  FileCheck2,
  Lock,
  MapPin,
  Printer,
  Receipt,
  RefreshCw,
  Sun,
  Users,
  Utensils,
  X,
} from "lucide-react";
import {
  formatDateTime,
  formatMoney,
  formatTimeOnly,
  roleLabel,
  todayIsoDate,
} from "@/lib/format";
import type {
  BusinessSettings,
  DailyZReport,
  EventBooking,
  FixedMenu,
  InventoryItem,
  LocationBranch,
  Order,
  PerWaiterDailyReport,
  Product,
  PublicUserDirectoryItem,
  SafeUser,
} from "@/lib/types";
import EventsView from "./EventsView";
import type { PrintModalPayload } from "./PrintCenterModal";
import TableOrderModal, {
  buildRoutedTicketsFromOrder,
} from "./TableOrderModal";

type FloorZone = "indoor" | "outdoor" | "events";

interface SpatialTableDef {
  id: string;
  name: string;
  aliases?: string[];
  shortCode: string;
  seats: number;
  shape: "bar" | "round" | "rect" | "large";
  section: string;
}

const INDOOR_TABLES: SpatialTableDef[] = [
  {
    id: "ind_banak_1",
    name: "BANAK",
    aliases: ["banak", "banaku"],
    shortCode: "BANAK",
    seats: 6,
    shape: "bar",
    section: "Zona e Banakut",
  },
  {
    id: "ind_banak_2",
    name: "BANAK EKSPRES",
    aliases: ["banak ekspres"],
    shortCode: "B-EKS",
    seats: 4,
    shape: "bar",
    section: "Zona e Banakut",
  },
  // Window Aisle
  {
    id: "ind_t1",
    name: "Tavolina 1",
    shortCode: "T1",
    seats: 2,
    shape: "rect",
    section: "Dritaret",
  },
  {
    id: "ind_t2",
    name: "Tavolina 2",
    shortCode: "T2",
    seats: 4,
    shape: "rect",
    section: "Dritaret",
  },
  {
    id: "ind_t3",
    name: "Tavolina 3",
    shortCode: "T3",
    seats: 4,
    shape: "rect",
    section: "Dritaret",
  },
  {
    id: "ind_t4",
    name: "Tavolina 4",
    shortCode: "T4",
    seats: 4,
    shape: "rect",
    section: "Dritaret",
  },
  // Center Dining Floor
  {
    id: "ind_t5",
    name: "Tavolina 5",
    shortCode: "T5",
    seats: 4,
    shape: "round",
    section: "Salla Qendrore",
  },
  {
    id: "ind_t6",
    name: "Tavolina 6",
    shortCode: "T6",
    seats: 4,
    shape: "round",
    section: "Salla Qendrore",
  },
  {
    id: "ind_t7",
    name: "Tavolina 7",
    shortCode: "T7",
    seats: 6,
    shape: "round",
    section: "Salla Qendrore",
  },
  {
    id: "ind_t8",
    name: "Tavolina 8",
    shortCode: "T8",
    seats: 6,
    shape: "round",
    section: "Salla Qendrore",
  },
  // Lounge & Family Section
  {
    id: "ind_t9",
    name: "Tavolina 9",
    shortCode: "T9",
    seats: 4,
    shape: "large",
    section: "Zona Familjare",
  },
  {
    id: "ind_t10",
    name: "Tavolina 10",
    shortCode: "T10",
    seats: 6,
    shape: "large",
    section: "Zona Familjare",
  },
  {
    id: "ind_t11",
    name: "Tavolina 11",
    shortCode: "T11",
    seats: 6,
    shape: "large",
    section: "Zona Familjare",
  },
  {
    id: "ind_t12",
    name: "Tavolina 12",
    shortCode: "T12",
    seats: 8,
    shape: "large",
    section: "Zona Familjare",
  },
];

const OUTDOOR_TABLES: SpatialTableDef[] = [
  {
    id: "out_v1",
    name: "Veranda 1",
    shortCode: "V1",
    seats: 2,
    shape: "round",
    section: "Veranda",
  },
  {
    id: "out_v2",
    name: "Veranda 2",
    shortCode: "V2",
    seats: 4,
    shape: "round",
    section: "Veranda",
  },
  {
    id: "out_v3",
    name: "Veranda 3",
    shortCode: "V3",
    seats: 4,
    shape: "round",
    section: "Veranda",
  },
  {
    id: "out_v4",
    name: "Veranda 4",
    shortCode: "V4",
    seats: 4,
    shape: "round",
    section: "Veranda",
  },
  {
    id: "out_v5",
    name: "Veranda 5",
    shortCode: "V5",
    seats: 4,
    shape: "rect",
    section: "Veranda",
  },
  {
    id: "out_v6",
    name: "Veranda 6",
    shortCode: "V6",
    seats: 4,
    shape: "rect",
    section: "Veranda",
  },
  {
    id: "out_v7",
    name: "Veranda 7",
    shortCode: "V7",
    seats: 6,
    shape: "rect",
    section: "Veranda",
  },
  {
    id: "out_v8",
    name: "Veranda 8",
    shortCode: "V8",
    seats: 6,
    shape: "rect",
    section: "Veranda",
  },
  {
    id: "out_k1",
    name: "Kopshti 1",
    shortCode: "K1",
    seats: 4,
    shape: "large",
    section: "Kopshti",
  },
  {
    id: "out_k2",
    name: "Kopshti 2",
    shortCode: "K2",
    seats: 6,
    shape: "large",
    section: "Kopshti",
  },
  {
    id: "out_k3",
    name: "Kopshti 3",
    shortCode: "K3",
    seats: 6,
    shape: "large",
    section: "Kopshti",
  },
  {
    id: "out_k4",
    name: "Kopshti 4",
    shortCode: "K4",
    seats: 8,
    shape: "large",
    section: "Kopshti",
  },
];

interface SpatialSalesWorkspaceProps {
  business: BusinessSettings;
  currentUser: SafeUser;
  locations: LocationBranch[];
  activeLocationId: string;
  onChangeLocation: (locationId: string) => void;
  products: Product[];
  inventory: InventoryItem[];
  orders: Order[];
  events: EventBooking[];
  fixedMenus: FixedMenu[];
  staffDirectory: PublicUserDirectoryItem[];
  openAlertsCount: number;
  onOpenAlerts: () => void;
  onBackToLauncher: () => void;
  onLockAndSwitchWaiter: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onOpenPrintModal: (payload: PrintModalPayload) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

export default function SpatialSalesWorkspace({
  business,
  currentUser,
  locations,
  activeLocationId,
  onChangeLocation,
  products,
  inventory,
  orders,
  events,
  fixedMenus,
  staffDirectory,
  openAlertsCount,
  onOpenAlerts,
  onBackToLauncher,
  onLockAndSwitchWaiter,
  onRefresh,
  onOpenPrintModal,
  onNotify,
}: SpatialSalesWorkspaceProps) {
  const isManager = currentUser.role === "manager";
  const isWaiter = currentUser.role === "waiter";
  const cur = business.currency;

  const [zone, setZone] = useState<FloorZone>("indoor");
  const [selectedTableName, setSelectedTableName] = useState<string | null>(
    null
  );
  const [refreshing, setRefreshing] = useState(false);

  // Quick Totals Modal ("Merr Totale")
  const [totalsModalOpen, setTotalsModalOpen] = useState(false);
  const [totalsLoading, setTotalsLoading] = useState(false);
  const [quickZReport, setQuickZReport] = useState<DailyZReport | null>(null);
  const [quickWaiterReport, setQuickWaiterReport] =
    useState<PerWaiterDailyReport | null>(null);
  const [selectedWaiterId, setSelectedWaiterId] = useState<string>(
    isWaiter
      ? currentUser.id
      : staffDirectory.find((u) => u.role === "waiter")?.id || currentUser.id
  );

  // Recent Closed Orders Drawer (for fast receipt reprint & Manager void/edit)
  const [historyOpen, setHistoryOpen] = useState(false);

  const openOrders = useMemo(
    () => orders.filter((o) => o.status === "OPEN"),
    [orders]
  );

  // Match open order to spatial table definition (case-insensitive + alias support)
  const findOpenOrderForTable = useMemo(() => {
    return (def: SpatialTableDef): Order | null => {
      const keys = [
        def.name.toLowerCase(),
        ...(def.aliases || []).map((a) => a.toLowerCase()),
      ];
      return (
        openOrders.find((o) => keys.includes(o.tableName.trim().toLowerCase())) ||
        null
      );
    };
  }, [openOrders]);

  const activeTableOrder = useMemo(() => {
    if (!selectedTableName) return null;
    const target = selectedTableName.trim().toLowerCase();
    return (
      openOrders.find((o) => {
        const name = o.tableName.trim().toLowerCase();
        if (target === "banak" && (name === "banak" || name === "banaku")) {
          return true;
        }
        return name === target;
      }) || null
    );
  }, [selectedTableName, openOrders]);

  // Live metrics for the currently selected zone (calm middle sidebar summary)
  const zoneStats = useMemo(() => {
    if (zone === "events") {
      const activeEvs = events.filter(
        (e) => e.status === "PLANNED" || e.status === "ACTIVE"
      );
      return {
        label: "Evente Aktive",
        activeCount: activeEvs.length,
        totalSlots: events.length,
        guests: activeEvs.reduce((s, e) => s + e.guestCount, 0),
        runningTotal: activeEvs.reduce((s, e) => s + e.totalRevenue, 0),
      };
    }

    const defs = zone === "indoor" ? INDOOR_TABLES : OUTDOOR_TABLES;
    let occupied = 0;
    let guests = 0;
    let runningTotal = 0;
    for (const d of defs) {
      const ord = findOpenOrderForTable(d);
      if (ord) {
        occupied += 1;
        guests += ord.guestCount || 1;
        runningTotal += ord.totalRevenue;
      }
    }
    return {
      label: zone === "indoor" ? "Salla Brenda" : "Salla Jashtë",
      activeCount: occupied,
      totalSlots: defs.length,
      guests,
      runningTotal,
    };
  }, [zone, events, findOpenOrderForTable]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setRefreshing(false), 300);
    }
  };

  // Bottom 2x2 Action #1: Close Day ("Mbyll Ditarin") -> Triggers Consolidated Daily Z-Report
  const handleCloseDayZReport = async () => {
    try {
      const qs = new URLSearchParams({
        locationId: activeLocationId,
        date: todayIsoDate(),
        waiterId: currentUser.id,
      });
      const res = await fetch(`/api/reports?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Gjenerimi i Z-Raportit dështoi.");
        return;
      }

      if (data.zReport) {
        onOpenPrintModal({
          kind: "Z_REPORT",
          report: data.zReport,
        });
      } else if (data.waiterReport) {
        onNotify(
          "success",
          "Fatura përmbledhëse e turnit tuaj është gati. Z-Raporti i plotë i ditës printohet nga Menaxheri ose Arkëtari."
        );
        onOpenPrintModal({
          kind: "WAITER_REPORT",
          report: data.waiterReport,
        });
      }
    } catch {
      onNotify("error", "Gabim lidhjeje me serverin.");
    }
  };

  // Bottom 2x2 Action #3: Get Totals ("Merr Totale")
  const fetchQuickTotals = async (waiterIdOverride?: string) => {
    const wId = isWaiter
      ? currentUser.id
      : waiterIdOverride || selectedWaiterId;
    setTotalsLoading(true);
    try {
      const qs = new URLSearchParams({
        locationId: activeLocationId,
        date: todayIsoDate(),
        waiterId: wId,
      });
      const res = await fetch(`/api/reports?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || " leximi i totaleve dështoi.");
        return;
      }
      setQuickZReport(data.zReport);
      setQuickWaiterReport(data.waiterReport);
    } catch {
      onNotify("error", "Gabim lidhjeje.");
    } finally {
      setTotalsLoading(false);
    }
  };

  const handleOpenQuickTotals = () => {
    setTotalsModalOpen(true);
    void fetchQuickTotals();
  };

  const handleManagerVoidClosedOrder = async (order: Order) => {
    if (!isManager) return;
    const reason = window.prompt(
      `Arsyeja e anulimit të faturës ${order.orderNumber} (${order.tableName}):`,
      "Anulim nga Menaxheri"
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
      await onRefresh();
      onNotify("success", `Fatura ${order.orderNumber} u anulua.`);
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const renderSpatialTableTile = (def: SpatialTableDef) => {
    const openOrd = findOpenOrderForTable(def);
    const isOccupied = Boolean(openOrd);
    const isBarCounter = def.shape === "bar";
    const isRound = def.shape === "round";

    return (
      <button
        key={def.id}
        type="button"
        id={`table-tile-${def.id}`}
        onClick={() => setSelectedTableName(def.name)}
        className={`group relative flex flex-col justify-between text-left transition active:scale-[0.98] ${
          isBarCounter
            ? "col-span-2 min-h-[96px] rounded-2xl p-4"
            : isRound
            ? "min-h-[118px] rounded-[28px] p-4"
            : "min-h-[118px] rounded-2xl p-4"
        } ${
          isOccupied
            ? "border-2 border-rose-500/80 bg-[#FFF8F1] text-slate-900 shadow-[0_8px_24px_-6px_rgba(225,29,72,0.18)]"
            : "border border-slate-200/95 bg-white text-slate-800 shadow-2xs hover:border-slate-400 hover:shadow-sm"
        }`}
      >
        {/* Subtle Architectural Chair / Stool Accents */}
        {!isBarCounter ? (
          <>
            <span
              className={`pointer-events-none absolute -top-[5px] left-1/2 h-[4px] w-10 -translate-x-1/2 rounded-full ${
                isOccupied ? "bg-rose-400/70" : "bg-slate-200"
              }`}
            />
            <span
              className={`pointer-events-none absolute -bottom-[5px] left-1/2 h-[4px] w-10 -translate-x-1/2 rounded-full ${
                isOccupied ? "bg-rose-400/70" : "bg-slate-200"
              }`}
            />
          </>
        ) : (
          <div className="pointer-events-none absolute -bottom-[6px] left-6 flex gap-4">
            {[0, 1, 2, 3].map((s) => (
              <span
                key={s}
                className={`h-2 w-4 rounded-full ${
                  isOccupied ? "bg-rose-400/70" : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        )}

        {/* Top Row: Table Name + Guest / Seat Indicator */}
        <div className="flex w-full items-start justify-between gap-2">
          <div>
            <span
              className={`inline-block text-xs font-extrabold tracking-wide uppercase ${
                isOccupied ? "text-rose-700" : "text-slate-400"
              }`}
            >
              {def.shortCode}
            </span>
            <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
              {def.name}
            </h3>
          </div>

          {isOccupied && openOrd ? (
            <span className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1 text-[11px] font-extrabold text-white tabular-nums">
              <Users className="h-3 w-3" />
              {openOrd.guestCount}
            </span>
          ) : (
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 tabular-nums">
              {def.seats} vende
            </span>
          )}
        </div>

        {/* Bottom Row: Running Total if Occupied, or Clean Neutral State if Free */}
        {isOccupied && openOrd ? (
          <div className="mt-3 border-t border-rose-200/70 pt-2">
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-base font-extrabold text-slate-900 tabular-nums sm:text-lg">
                {formatMoney(openOrd.totalRevenue, cur)}
              </span>
              <span className="text-[11px] font-bold text-rose-700">
                {formatTimeOnly(openOrd.createdAt)}
              </span>
            </div>
            <p className="truncate text-[11px] font-medium text-slate-600">
              {openOrd.createdByName.split("—").pop()?.trim() ||
                openOrd.createdByName}
            </p>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>E lirë</span>
            <span className="opacity-0 transition group-hover:opacity-100 font-bold text-slate-700">
              Hap +
            </span>
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="no-print flex min-h-screen flex-col bg-[#F3F4F6] text-slate-900 lg:h-screen lg:overflow-hidden">
      {/* Minimal Top Bar */}
      <header className="flex min-h-[58px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            id="floor-back-launcher-btn"
            onClick={onBackToLauncher}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Menu
          </button>

          <div className="h-5 w-[1px] bg-slate-200" />

          <h1 className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
            Tavolinat — {roleLabel(currentUser.role)}:{" "}
            <span className="text-emerald-700">{currentUser.fullName}</span>
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {locations.length > 1 && (
            <div className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs sm:flex">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              <select
                value={activeLocationId}
                onChange={(e) => onChangeLocation(e.target.value)}
                className="bg-transparent font-bold text-slate-800 outline-none"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Receipt className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Faturat</span>
          </button>

          {openAlertsCount > 0 && (
            <button
              type="button"
              onClick={onOpenAlerts}
              className="relative flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              title="Sinjalizimet e Stokut"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-extrabold text-white">
                {openAlertsCount}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Full-Height Two-Column Workspace: Spatial Floor Map (Left/Center) + Slim Fixed Sidebar (Right) */}
      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        {/* LEFT / CENTER MAIN CANVAS */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {zone === "indoor" && (
            <div className="mx-auto max-w-5xl space-y-6">
              {/* Bar Counter Strip */}
              <div className="rounded-3xl border border-slate-200/80 bg-slate-100/80 p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500">
                    Zona e Banakut & Ekspres
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    Shërbim i shpejtë & Bar
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {INDOOR_TABLES.filter((t) => t.shape === "bar").map(
                    renderSpatialTableTile
                  )}
                </div>
              </div>

              {/* Main Dining Room Spatial Floor Plan */}
              <div className="rounded-3xl border border-slate-200/80 bg-white/60 p-4 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-slate-500">
                    Plani i Sallës Brenda
                  </span>
                  <div className="flex items-center gap-4 text-xs font-semibold text-slate-500">
                    <span>Majtas: Dritaret (T1–T4)</span>
                    <span className="hidden sm:inline">•</span>
                    <span className="hidden sm:inline">
                      Qendër: Salla (T5–T8)
                    </span>
                    <span className="hidden sm:inline">•</span>
                    <span className="hidden sm:inline">
                      Djathtas: Familjare (T9–T12)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {INDOOR_TABLES.filter((t) => t.shape !== "bar").map(
                    renderSpatialTableTile
                  )}
                </div>
              </div>
            </div>
          )}

          {zone === "outdoor" && (
            <div className="mx-auto max-w-5xl space-y-6">
              <div className="rounded-3xl border border-slate-200/80 bg-white/70 p-4 sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-slate-500">
                    Veranda e Jashtme (V1–V8)
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    Ambient i Hapur
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {OUTDOOR_TABLES.filter((t) => t.section === "Veranda").map(
                    renderSpatialTableTile
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200/80 bg-white/70 p-4 sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-slate-500">
                    Kopshti & Lounge (K1–K4)
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    Tavolina 4–8 Vende
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {OUTDOOR_TABLES.filter((t) => t.section === "Kopshti").map(
                    renderSpatialTableTile
                  )}
                </div>
              </div>
            </div>
          )}

          {zone === "events" && (
            <div className="mx-auto max-w-5xl">
              <EventsView
                business={business}
                currentUser={currentUser}
                activeLocationId={activeLocationId}
                events={events}
                fixedMenus={fixedMenus}
                products={products}
                onRefresh={onRefresh}
                onOpenPrintModal={onOpenPrintModal}
                onNotify={onNotify}
              />
            </div>
          )}
        </main>

        {/* RIGHT CONTROL SIDEBAR (Slim & Fixed) */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-t border-slate-200 bg-white p-4 lg:w-[300px] lg:border-t-0 lg:border-l xl:w-[320px]">
          {/* TOP ZONE TABS */}
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
              Zonat e Shërbimit
            </p>
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              <button
                type="button"
                id="zone-tab-indoor"
                onClick={() => setZone("indoor")}
                className={`flex min-h-[54px] items-center justify-between rounded-2xl px-4 py-3 text-left text-xs font-extrabold tracking-wide transition active:scale-[0.99] ${
                  zone === "indoor"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Utensils className="h-4 w-4 shrink-0" />
                  <span>SALLA BRENDA</span>
                </span>
              </button>

              <button
                type="button"
                id="zone-tab-outdoor"
                onClick={() => setZone("outdoor")}
                className={`flex min-h-[54px] items-center justify-between rounded-2xl px-4 py-3 text-left text-xs font-extrabold tracking-wide transition active:scale-[0.99] ${
                  zone === "outdoor"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sun className="h-4 w-4 shrink-0" />
                  <span>SALLA JASHTË</span>
                </span>
              </button>

              <button
                type="button"
                id="zone-tab-events"
                onClick={() => setZone("events")}
                className={`flex min-h-[54px] items-center justify-between rounded-2xl px-4 py-3 text-left text-xs font-extrabold tracking-wide transition active:scale-[0.99] ${
                  zone === "events"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <CalendarDays className="h-4 w-4 shrink-0" />
                  <span>EVENTE</span>
                </span>
              </button>
            </div>
          </div>

          {/* MIDDLE AREA: Visually Clean & Open Minimal Live Zone Status */}
          <div className="my-4 hidden rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 lg:block">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {zoneStats.label}
            </p>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Aktive:</span>
                <span className="font-extrabold text-slate-900 tabular-nums">
                  {zoneStats.activeCount} / {zoneStats.totalSlots}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Mysafirë në Zonë:</span>
                <span className="font-extrabold text-slate-900 tabular-nums">
                  {zoneStats.guests}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200/70 pt-2">
                <span className="text-slate-500">Fatura Hapur:</span>
                <span className="font-extrabold text-emerald-700 tabular-nums">
                  {formatMoney(zoneStats.runningTotal, cur)}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-slate-300 bg-white" />
                E Lirë
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />E Zënë
              </span>
            </div>
          </div>

          {/* BOTTOM 2x2 QUICK-ACTION GRID */}
          <div className="pt-3 lg:pt-0">
            <div className="grid grid-cols-2 gap-2.5">
              {/* 1. Close Day (Mbyll Ditarin) */}
              <button
                type="button"
                id="quick-action-close-day"
                onClick={handleCloseDayZReport}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 active:scale-[0.97]"
              >
                <FileCheck2 className="h-5 w-5 text-emerald-600" />
                <span className="text-xs font-extrabold leading-tight">
                  Mbyll Ditarin
                </span>
              </button>

              {/* 2. Refresh (Rifresko) */}
              <button
                type="button"
                id="quick-action-refresh"
                onClick={handleManualRefresh}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 active:scale-[0.97]"
              >
                <RefreshCw
                  className={`h-5 w-5 text-slate-700 ${
                    refreshing ? "animate-spin" : ""
                  }`}
                />
                <span className="text-xs font-extrabold leading-tight">
                  Rifresko
                </span>
              </button>

              {/* 3. Get Totals (Merr Totale) */}
              <button
                type="button"
                id="quick-action-get-totals"
                onClick={handleOpenQuickTotals}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 active:scale-[0.97]"
              >
                <Calculator className="h-5 w-5 text-slate-800" />
                <span className="text-xs font-extrabold leading-tight">
                  Merr Totale
                </span>
              </button>

              {/* 4. Exit / Lock (Dalje) */}
              <button
                type="button"
                id="quick-action-lock-exit"
                onClick={onLockAndSwitchWaiter}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center text-rose-800 transition hover:bg-rose-100 active:scale-[0.97]"
              >
                <Lock className="h-5 w-5 text-rose-600" />
                <span className="text-xs font-extrabold leading-tight">
                  Dalje
                </span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Table Touch Order Screen when any Table / BANAK is tapped */}
      {selectedTableName && (
        <TableOrderModal
          tableName={selectedTableName}
          existingOrder={activeTableOrder}
          business={business}
          currentUser={currentUser}
          activeLocationId={activeLocationId}
          products={products}
          inventory={inventory}
          onClose={() => setSelectedTableName(null)}
          onRefresh={onRefresh}
          onOpenPrintModal={onOpenPrintModal}
          onNotify={onNotify}
        />
      )}

      {/* Quick Totals & Per-Waiter Receipts Modal ("Merr Totale") */}
      {totalsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Totalet e Ditës & Faturat e Kamarierëve
                </h3>
                <p className="text-xs text-slate-500">
                  Përmbledhje e shpejtë dhe printim termik 80mm
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTotalsModalOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {totalsLoading ? (
              <div className="py-10 text-center text-xs font-semibold text-slate-500">
                Po llogariten totalet e sotme...
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {quickZReport && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-500">
                          Xhiro Totale e Ditës (POS + Evente)
                        </p>
                        <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                          {formatMoney(quickZReport.totalRevenue, cur)}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {quickZReport.posOrdersCount} fatura të mbyllura •{" "}
                          {quickZReport.totalGuestArrivals} mysafirë gjithsej
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTotalsModalOpen(false);
                          onOpenPrintModal({
                            kind: "Z_REPORT",
                            report: quickZReport,
                          });
                        }}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-slate-900 px-4 text-xs font-extrabold text-white hover:bg-slate-800"
                      >
                        <Printer className="h-4 w-4 text-emerald-400" />
                        Printo Z-Raport
                      </button>
                    </div>
                  </div>
                )}

                {/* Per-Waiter Daily Sales Receipt Option */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                      Fatura Ditore sipas Kamarierit
                    </span>
                    {!isWaiter && (
                      <select
                        value={selectedWaiterId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setSelectedWaiterId(nextId);
                          void fetchQuickTotals(nextId);
                        }}
                        className="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                      >
                        {staffDirectory.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.fullName} ({roleLabel(u.role)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {quickWaiterReport && (
                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">
                          {quickWaiterReport.waiterName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {quickWaiterReport.completedOrdersCount} fatura •{" "}
                          {quickWaiterReport.guestsServed} mysafirë •{" "}
                          <strong className="text-emerald-700">
                            {formatMoney(quickWaiterReport.totalRevenue, cur)}
                          </strong>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTotalsModalOpen(false);
                          onOpenPrintModal({
                            kind: "WAITER_REPORT",
                            report: quickWaiterReport,
                          });
                        }}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-emerald-600 px-4 text-xs font-extrabold text-white hover:bg-emerald-700"
                      >
                        <Printer className="h-4 w-4" />
                        Printo Kamarierin
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Receipts Modal (for 1-tap reprint or Manager void) */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Faturat & Porositë e Fundit
                </h3>
                <p className="text-xs text-slate-500">
                  Rishtypni faturën me QR{isManager ? " ose anuloni (Menaxher)" : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Nr.</th>
                    <th className="py-2 pr-3">Tavolina</th>
                    <th className="py-2 pr-3">Kamarieri</th>
                    <th className="py-2 pr-3">Statusi</th>
                    <th className="py-2 pr-3 text-right">Totali</th>
                    <th className="py-2 text-right">Veprime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.slice(0, 25).map((o) => (
                    <tr
                      key={o.id}
                      className={o.status === "VOIDED" ? "opacity-45" : ""}
                    >
                      <td className="py-2.5 pr-3 font-mono font-bold">
                        {o.orderNumber}
                      </td>
                      <td className="py-2.5 pr-3 font-bold">
                        {o.tableName} ({o.guestCount} mys.)
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {o.createdByName}
                        <div className="text-[10px] text-slate-400">
                          {formatDateTime(o.createdAt)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-bold">
                        {o.status === "COMPLETED"
                          ? "E Mbyllur"
                          : o.status === "OPEN"
                          ? "E Hapur"
                          : "E Anuluar"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-extrabold tabular-nums">
                        {formatMoney(o.totalRevenue, cur)}
                      </td>
                      <td className="py-2.5 text-right">
                        {o.status !== "VOIDED" && (
                          <div className="inline-flex items-center gap-1.5">
                            {o.status === "OPEN" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setHistoryOpen(false);
                                  setSelectedTableName(o.tableName);
                                }}
                                className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <Edit3 className="inline h-3 w-3 mr-1" />
                                Hap
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setHistoryOpen(false);
                                const tickets = buildRoutedTicketsFromOrder(
                                  o,
                                  business
                                );
                                onOpenPrintModal({
                                  kind: "STATION_TICKETS",
                                  title: `Fatura — ${o.tableName} (${o.orderNumber})`,
                                  defaultTab: "client",
                                  ...tickets,
                                });
                              }}
                              className="rounded-lg bg-slate-900 px-2.5 py-1.5 font-bold text-white hover:bg-slate-800"
                            >
                              Printo
                            </button>
                            {isManager && (
                              <button
                                type="button"
                                onClick={() => handleManagerVoidClosedOrder(o)}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Anulo Faturën (Menaxher)"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
