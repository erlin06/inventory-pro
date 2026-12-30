"use client";

import React, { useMemo, useState } from "react";
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Clock,
  Edit3,
  PackageCheck,
  Plus,
  Printer,
  QrCode,
  Send,
  Sparkles,
  Trash2,
  Users,
  Wine,
  X,
} from "lucide-react";
import { formatDateOnly, formatMoney, todayIsoDate } from "@/lib/format";
import type {
  BusinessSettings,
  EventBooking,
  FixedMenu,
  FixedMenuPricingMode,
  Product,
  SafeUser,
} from "@/lib/types";
import type { PrintModalPayload } from "./PrintCenterModal";

interface EventsViewProps {
  business: BusinessSettings;
  currentUser: SafeUser;
  activeLocationId: string;
  events: EventBooking[];
  fixedMenus: FixedMenu[];
  products: Product[];
  initialSubTab?: "events" | "menus";
  onRefresh: () => Promise<void>;
  onOpenPrintModal: (payload: PrintModalPayload) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

const HALL_PRESETS = [
  "Salla VIP",
  "Salla e Madhe Gala",
  "Veranda e Mbyllur",
  "Kopshti & Lounge",
  "Salla e Konferencave",
];

export default function EventsView({
  business,
  currentUser,
  activeLocationId,
  events,
  fixedMenus,
  products,
  initialSubTab = "events",
  onRefresh,
  onOpenPrintModal,
  onNotify,
}: EventsViewProps) {
  const isManager = currentUser.role === "manager";
  const cur = business.currency;

  const [subTab, setSubTab] = useState<"events" | "menus">(initialSubTab);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "UPCOMING" | "COMPLETED"
  >("ALL");

  // Event Create / Edit Modal State
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState("");
  const [evClientName, setEvClientName] = useState("");
  const [evClientPhone, setEvClientPhone] = useState("");
  const [evHallName, setEvHallName] = useState(HALL_PRESETS[0]);
  const [evDate, setEvDate] = useState(todayIsoDate());
  const [evTime, setEvTime] = useState("19:30");
  const [evGuestCount, setEvGuestCount] = useState(30);
  const [evFixedMenuId, setEvFixedMenuId] = useState<string>(
    fixedMenus[0]?.id || ""
  );
  const [evDeposit, setEvDeposit] = useState("0");
  const [evNotes, setEvNotes] = useState("");
  const [evExtras, setEvExtras] = useState<Record<string, number>>({});
  const [evSaving, setEvSaving] = useState(false);

  // Fixed Menu Create / Edit Modal State (Manager-Only)
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [fmName, setFmName] = useState("");
  const [fmDesc, setFmDesc] = useState("");
  const [fmPricingMode, setFmPricingMode] =
    useState<FixedMenuPricingMode>("PER_PERSON");
  const [fmPrice, setFmPrice] = useState("25");
  const [fmItems, setFmItems] = useState<Record<string, number>>({});
  const [fmSaving, setFmSaving] = useState(false);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );
  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (statusFilter === "UPCOMING") {
        return e.status === "PLANNED" || e.status === "ACTIVE";
      }
      if (statusFilter === "COMPLETED") {
        return e.status === "COMPLETED";
      }
      return true;
    });
  }, [events, statusFilter]);

  const metrics = useMemo(() => {
    const upcoming = events.filter(
      (e) => e.status === "PLANNED" || e.status === "ACTIVE"
    );
    const completed = events.filter((e) => e.status === "COMPLETED");
    const completedRevenue = completed.reduce((s, e) => s + e.totalRevenue, 0);
    const completedGuests = completed.reduce((s, e) => s + e.guestCount, 0);
    const upcomingGuests = upcoming.reduce((s, e) => s + e.guestCount, 0);
    return {
      upcomingCount: upcoming.length,
      upcomingGuests,
      completedCount: completed.length,
      completedRevenue,
      completedGuests,
    };
  }, [events]);

  const selectedFixedMenu = useMemo(
    () => fixedMenus.find((m) => m.id === evFixedMenuId) || null,
    [fixedMenus, evFixedMenuId]
  );

  const previewEventTotal = useMemo(() => {
    let menuTotal = 0;
    if (selectedFixedMenu) {
      menuTotal =
        selectedFixedMenu.pricingMode === "PER_PERSON"
          ? selectedFixedMenu.price * evGuestCount
          : selectedFixedMenu.price;
    }
    let extrasTotal = 0;
    for (const [pid, qty] of Object.entries(evExtras)) {
      if (qty <= 0) continue;
      const p = productMap.get(pid);
      if (p) extrasTotal += p.price * qty;
    }
    return Number((menuTotal + extrasTotal).toFixed(2));
  }, [selectedFixedMenu, evGuestCount, evExtras, productMap]);

  const openNewEventModal = () => {
    setEditingEventId(null);
    setEvTitle("");
    setEvClientName("");
    setEvClientPhone("");
    setEvHallName(HALL_PRESETS[0]);
    setEvDate(todayIsoDate());
    setEvTime("19:30");
    setEvGuestCount(30);
    setEvFixedMenuId(fixedMenus.find((m) => m.isActive)?.id || "");
    setEvDeposit("0");
    setEvNotes("");
    setEvExtras({});
    setEventModalOpen(true);
  };

  const openEditEventModal = (ev: EventBooking) => {
    if (
      (ev.prepDispatched || ev.stockDeducted || ev.status === "COMPLETED") &&
      !isManager
    ) {
      onNotify(
        "error",
        "Vetëm Menaxheri mund të modifikojë një event të dërguar ose të përfunduar."
      );
      return;
    }
    setEditingEventId(ev.id);
    setEvTitle(ev.title);
    setEvClientName(ev.clientName);
    setEvClientPhone(ev.clientPhone);
    setEvHallName(ev.hallName);
    setEvDate(ev.eventDate);
    setEvTime(ev.eventTime);
    setEvGuestCount(ev.guestCount);
    setEvFixedMenuId(ev.fixedMenuId || "");
    setEvDeposit(String(ev.depositAmount || 0));
    setEvNotes(ev.notes || "");
    const extrasObj: Record<string, number> = {};
    for (const ex of ev.extraItems) {
      extrasObj[ex.productId] = ex.qty;
    }
    setEvExtras(extrasObj);
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvSaving(true);
    try {
      const extraItems = Object.entries(evExtras)
        .filter(([, q]) => q > 0)
        .map(([productId, qty]) => ({ productId, qty }));

      const payload = {
        locationId: activeLocationId,
        title: evTitle,
        clientName: evClientName,
        clientPhone: evClientPhone,
        hallName: evHallName,
        eventDate: evDate,
        eventTime: evTime,
        guestCount: evGuestCount,
        fixedMenuId: evFixedMenuId || null,
        depositAmount: Number(evDeposit) || 0,
        notes: evNotes,
        extraItems,
      };

      const url = editingEventId
        ? `/api/events/${editingEventId}`
        : "/api/events";
      const method = editingEventId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ruajtja e eventit dështoi.");
        return;
      }
      setEventModalOpen(false);
      await onRefresh();
      onNotify(
        "success",
        editingEventId
          ? `Eventi "${data.event.title}" u përditësua.`
          : `Eventi "${data.event.title}" (${data.event.eventNumber}) u regjistrua!`
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    } finally {
      setEvSaving(false);
    }
  };

  const handleEventAction = async (
    ev: EventBooking,
    action: "DISPATCH_PREP" | "COMPLETE" | "PRINT" | "CANCEL"
  ) => {
    let reason = "";
    if (action === "CANCEL") {
      if (!isManager) return;
      const r = window.prompt(
        `Arsyeja e anulimit të eventit "${ev.title}" (${ev.eventNumber}):`,
        "Anuluar nga organizatori"
      );
      if (r === null) return;
      reason = r;
    }

    try {
      const res = await fetch(`/api/events/${ev.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Veprimi dështoi.");
        return;
      }
      await onRefresh();

      if (action === "CANCEL") {
        onNotify(
          "success",
          `Eventi ${ev.eventNumber} u anulua dhe stoku u rikthye.`
        );
        return;
      }

      if (action === "DISPATCH_PREP") {
        onNotify(
          "success",
          `U dërguan fletët e përgatitjes në Bar & Kuzhinë për ${ev.guestCount} mysafirë!`
        );
      } else if (action === "COMPLETE") {
        onNotify(
          "success",
          `Eventi ${ev.eventNumber} u mbyll dhe u përfshi në xhiro & mysafirë!`
        );
      }

      if (data.routedTickets) {
        onOpenPrintModal({
          kind: "STATION_TICKETS",
          title:
            action === "DISPATCH_PREP"
              ? `Përgatitje Eventi — ${ev.title} (${ev.guestCount} mysafirë)`
              : `Fatura e Eventit — ${ev.title} (${ev.eventNumber})`,
          defaultTab: action === "COMPLETE" ? "client" : "all",
          barTicket: data.routedTickets.barTicket,
          kitchenTicket: data.routedTickets.kitchenTicket,
          clientReceipt: data.routedTickets.clientReceipt,
        });
      }
    } catch {
      onNotify("error", "Gabim lidhjeje me serverin.");
    }
  };

  // Fixed Menus CRUD (Manager)
  const openNewFixedMenuModal = () => {
    setEditingMenuId(null);
    setFmName("");
    setFmDesc("");
    setFmPricingMode("PER_PERSON");
    setFmPrice("25");
    setFmItems({});
    setMenuModalOpen(true);
  };

  const openEditFixedMenuModal = (fm: FixedMenu) => {
    setEditingMenuId(fm.id);
    setFmName(fm.name);
    setFmDesc(fm.description);
    setFmPricingMode(fm.pricingMode);
    setFmPrice(String(fm.price));
    const map: Record<string, number> = {};
    for (const it of fm.items) {
      map[it.productId] = it.qtyPerUnit;
    }
    setFmItems(map);
    setMenuModalOpen(true);
  };

  const handleSaveFixedMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = Object.entries(fmItems)
      .filter(([, q]) => q > 0)
      .map(([productId, qtyPerUnit]) => ({ productId, qtyPerUnit }));

    if (items.length === 0) {
      onNotify("error", "Zgjidhni të paktën 1 produkt për menunë fikse.");
      return;
    }

    setFmSaving(true);
    try {
      const url = editingMenuId
        ? `/api/fixed-menus/${editingMenuId}`
        : "/api/fixed-menus";
      const method = editingMenuId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: activeLocationId,
          name: fmName,
          description: fmDesc,
          pricingMode: fmPricingMode,
          price: Number(fmPrice),
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ruajtja e menusë fikse dështoi.");
        return;
      }
      setMenuModalOpen(false);
      await onRefresh();
      onNotify("success", `Menuja fikse "${data.fixedMenu.name}" u ruajt!`);
    } catch {
      onNotify("error", "Gabim rrjeti.");
    } finally {
      setFmSaving(false);
    }
  };

  const handleDeleteFixedMenu = async (fm: FixedMenu) => {
    if (
      !window.confirm(`Jeni i sigurt që doni të fshini menunë "${fm.name}"?`)
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/fixed-menus/${fm.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Fshirja dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", "Menuja fikse u fshi.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            Modul i Veçuar nga Tavolinat e Sallës
          </div>
          <h1 className="mt-1.5 text-lg font-extrabold text-slate-900 sm:text-xl">
            Menaxhimi i Eventeve & Menutë Fikse
          </h1>
          <p className="text-xs text-slate-500">
            Organizoni dasma, ditëlindje dhe darka korporate me paketa fikse pa
            ngarkuar tavolinat e shërbimit ditor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("events")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === "events"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Eventet ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("menus")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === "menus"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Menutë Fikse ({fixedMenus.length})
          </button>

          {subTab === "events" ? (
            <button
              type="button"
              onClick={openNewEventModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> Krijo Event
            </button>
          ) : (
            isManager && (
              <button
                type="button"
                onClick={openNewFixedMenuModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" /> Menu Fikse e Re
              </button>
            )
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">
            Evente në Pritje / Aktive
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
            {metrics.upcomingCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.upcomingGuests} mysafirë të rezervuar
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">
            Xhiro nga Eventet e Përfunduara
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatMoney(metrics.completedRevenue, cur)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.completedCount} evente të mbyllura (përfshirë në Z-Raport)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">
            Mysafirë Eventesh (Të Përfunduara)
          </p>
          <p className="mt-1 text-2xl font-extrabold text-indigo-700 tabular-nums">
            {metrics.completedGuests}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Shtohen automatikisht te Totali i Mysafirëve
          </p>
        </div>
      </div>

      {subTab === "events" ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(
              [
                { id: "ALL", label: "Të Gjitha Eventet" },
                { id: "UPCOMING", label: "Të Planifikuara & Aktive" },
                { id: "COMPLETED", label: "Të Përfunduara" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                  statusFilter === f.id
                    ? "bg-emerald-600 text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-700">
                Nuk ka evente në këtë kategori
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredEvents.map((ev) => {
                const balance = Math.max(0, ev.totalRevenue - ev.depositAmount);
                const canStaffEdit =
                  isManager || (!ev.prepDispatched && ev.status === "PLANNED");

                return (
                  <div
                    key={ev.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm ${
                      ev.status === "CANCELLED"
                        ? "border-slate-200 opacity-55"
                        : ev.status === "COMPLETED"
                        ? "border-emerald-200"
                        : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                              {ev.eventNumber}
                            </span>
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                              {ev.hallName}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                ev.status === "COMPLETED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : ev.status === "ACTIVE"
                                  ? "bg-amber-100 text-amber-900"
                                  : ev.status === "CANCELLED"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {ev.status === "COMPLETED"
                                ? "I Përfunduar"
                                : ev.status === "ACTIVE"
                                ? "Në Përgatitje / Aktiv"
                                : ev.status === "CANCELLED"
                                ? "I Anuluar"
                                : "I Planifikuar"}
                            </span>
                          </div>
                          <h3 className="mt-2 text-base font-extrabold text-slate-900">
                            {ev.title}
                          </h3>
                          <p className="text-xs text-slate-600">
                            Klienti:{" "}
                            <span className="font-semibold">
                              {ev.clientName}
                            </span>
                            {ev.clientPhone ? ` • ${ev.clientPhone}` : ""}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                            {formatMoney(ev.totalRevenue, cur)}
                          </p>
                          {ev.depositAmount > 0 && (
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              Kapar: {formatMoney(ev.depositAmount, cur)} •
                              Mbetja: {formatMoney(balance, cur)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
                          {formatDateOnly(ev.eventDate)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Clock className="h-3.5 w-3.5 text-slate-500" />
                          {ev.eventTime}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                          <Users className="h-3.5 w-3.5" />
                          {ev.guestCount} Mysafirë
                        </span>
                      </div>

                      {ev.fixedMenuName && (
                        <div className="mt-3 rounded-xl border border-slate-200 p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-900">
                              <PackageCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />
                              {ev.fixedMenuName}
                            </span>
                            <span className="font-semibold text-slate-600 tabular-nums">
                              {ev.pricingMode === "PER_PERSON"
                                ? `${formatMoney(
                                    ev.menuUnitPrice,
                                    cur
                                  )} / person`
                                : `${formatMoney(
                                    ev.menuUnitPrice,
                                    cur
                                  )} paketë fikse`}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            Përfshin:{" "}
                            {ev.menuPackageItems
                              .map(
                                (i) =>
                                  `${
                                    ev.pricingMode === "PER_PERSON"
                                      ? Number(
                                          (
                                            i.qtyPerUnit * ev.guestCount
                                          ).toFixed(1)
                                        )
                                      : i.qtyPerUnit
                                  }x ${i.productName}`
                              )
                              .join(", ")}
                          </p>
                        </div>
                      )}

                      {ev.extraItems.length > 0 && (
                        <p className="mt-2 text-xs text-slate-600">
                          <span className="font-bold">Artikuj Ekstra: </span>
                          {ev.extraItems
                            .map((x) => `${x.qty}x ${x.productName}`)
                            .join(", ")}
                        </p>
                      )}

                      {ev.notes && (
                        <p className="mt-2 text-xs italic text-slate-500">
                          “{ev.notes}”
                        </p>
                      )}
                    </div>

                    {ev.status !== "CANCELLED" && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        {ev.status !== "COMPLETED" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleEventAction(ev, "DISPATCH_PREP")
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                            >
                              <Send className="h-3.5 w-3.5 text-emerald-400" />
                              Fletët Bar & Kuzhinë
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEventAction(ev, "COMPLETE")}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              Përfundo & Fatura QR
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => handleEventAction(ev, "PRINT")}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Printo
                        </button>

                        {canStaffEdit && (
                          <button
                            type="button"
                            onClick={() => openEditEventModal(ev)}
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Ndrysho
                          </button>
                        )}

                        {isManager && (
                          <button
                            type="button"
                            onClick={() => handleEventAction(ev, "CANCEL")}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Anulo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* FIXED MENUS SUB-TAB */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {fixedMenus.map((fm) => (
            <div
              key={fm.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      fm.pricingMode === "PER_PERSON"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-indigo-50 text-indigo-700"
                    }`}
                  >
                    {fm.pricingMode === "PER_PERSON"
                      ? "Çmim për Person"
                      : "Çmim Fiks Pakete"}
                  </span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {formatMoney(fm.price, cur)}
                    {fm.pricingMode === "PER_PERSON" ? " / person" : ""}
                  </span>
                </div>

                <h3 className="mt-2 text-base font-extrabold text-slate-900">
                  {fm.name}
                </h3>
                {fm.description && (
                  <p className="mt-1 text-xs text-slate-500">
                    {fm.description}
                  </p>
                )}

                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Artikujt e Përfshirë{" "}
                    {fm.pricingMode === "PER_PERSON"
                      ? "(për 1 person)"
                      : "(në paketë)"}
                  </p>
                  {fm.items.map((it) => (
                    <div
                      key={it.productId}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-slate-800">
                        {it.station === "bar" ? (
                          <Wine className="h-3.5 w-3.5 text-indigo-600" />
                        ) : (
                          <ChefHat className="h-3.5 w-3.5 text-amber-600" />
                        )}
                        {it.productName}
                      </span>
                      <span className="font-bold tabular-nums text-slate-700">
                        x{it.qtyPerUnit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {isManager && (
                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditFixedMenuModal(fm)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Ndrysho
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFixedMenu(fm)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Fshi
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* EVENT CREATE / EDIT MODAL */}
      {eventModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="my-auto w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingEventId ? "Ndrysho Eventin" : "Regjistro Event të Ri"}
              </h3>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Titulli i Eventit *
                  </label>
                  <input
                    type="text"
                    required
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder="p.sh. Ditëlindje — Familja Kola"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Salla / Ambienti
                  </label>
                  <select
                    value={evHallName}
                    onChange={(e) => setEvHallName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {HALL_PRESETS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Emri i Klientit / Organizatorit *
                  </label>
                  <input
                    type="text"
                    required
                    value={evClientName}
                    onChange={(e) => setEvClientName(e.target.value)}
                    placeholder="Emri Mbiemri"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Telefoni i Klientit
                  </label>
                  <input
                    type="text"
                    value={evClientPhone}
                    onChange={(e) => setEvClientPhone(e.target.value)}
                    placeholder="+355 69..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Data e Eventit
                  </label>
                  <input
                    type="date"
                    required
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Ora
                    </label>
                    <input
                      type="time"
                      value={evTime}
                      onChange={(e) => setEvTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Mysafirë *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={evGuestCount}
                      onChange={(e) =>
                        setEvGuestCount(
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Fixed Menu Assignment */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                <label className="mb-1 block text-xs font-extrabold text-slate-800">
                  Zgjidh Menunë Fikse të Eventit
                </label>
                <select
                  value={evFixedMenuId}
                  onChange={(e) => setEvFixedMenuId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option value="">-- Pa Menu Fikse (vetëm artikuj ekstra) --</option>
                  {fixedMenus.map((fm) => (
                    <option key={fm.id} value={fm.id}>
                      {fm.name} — {formatMoney(fm.price, cur)}
                      {fm.pricingMode === "PER_PERSON"
                        ? " / person"
                        : " (Paketë Fikse)"}
                    </option>
                  ))}
                </select>
                {selectedFixedMenu && (
                  <p className="mt-1.5 text-xs text-emerald-900">
                    {selectedFixedMenu.pricingMode === "PER_PERSON"
                      ? `${evGuestCount} mysafirë x ${formatMoney(
                          selectedFixedMenu.price,
                          cur
                        )} = ${formatMoney(
                          selectedFixedMenu.price * evGuestCount,
                          cur
                        )}`
                      : `Çmim fiks pakete: ${formatMoney(
                          selectedFixedMenu.price,
                          cur
                        )}`}
                  </p>
                )}
              </div>

              {/* Optional Extra Items */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Artikuj / Pije Ekstra mbi Menunë Fikse (Opsionale)
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const pid = e.target.value;
                    if (!pid) return;
                    setEvExtras((prev) => ({
                      ...prev,
                      [pid]: (prev[pid] || 0) + 1,
                    }));
                    e.target.value = "";
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="">+ Shto produkt ekstra...</option>
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(p.price, cur)})
                    </option>
                  ))}
                </select>

                {Object.entries(evExtras).filter(([, q]) => q > 0).length >
                  0 && (
                  <div className="mt-2 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    {Object.entries(evExtras)
                      .filter(([, q]) => q > 0)
                      .map(([pid, qty]) => {
                        const p = productMap.get(pid);
                        return (
                          <div
                            key={pid}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="font-semibold">
                              {p?.name || pid}
                            </span>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={0}
                                value={qty}
                                onChange={(e) =>
                                  setEvExtras((prev) => ({
                                    ...prev,
                                    [pid]: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  }))
                                }
                                className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-bold"
                              />
                              <span className="w-16 text-right font-bold tabular-nums">
                                {formatMoney((p?.price || 0) * qty, cur)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kapari i Parapaguar ({cur})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={evDeposit}
                    onChange={(e) => setEvDeposit(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Shënime Organizimi
                  </label>
                  <input
                    type="text"
                    value={evNotes}
                    onChange={(e) => setEvNotes(e.target.value)}
                    placeholder="Dekori, alergji, orari i tortës..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <div>
                  <span className="text-xs text-slate-500">
                    Totali i Parashikuar i Eventit:
                  </span>
                  <p className="text-lg font-extrabold text-emerald-700 tabular-nums">
                    {formatMoney(previewEventTotal, cur)}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEventModalOpen(false)}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700"
                  >
                    Anulo
                  </button>
                  <button
                    type="submit"
                    disabled={evSaving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {evSaving ? "Po ruhet..." : "Ruaj Eventin"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FIXED MENU CREATE / EDIT MODAL (Manager) */}
      {isManager && menuModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="my-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingMenuId
                  ? "Ndrysho Menunë Fikse"
                  : "Krijo Menu Fikse për Evente"}
              </h3>
              <button
                type="button"
                onClick={() => setMenuModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFixedMenu} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Emri i Menusë / Paketës *
                </label>
                <input
                  type="text"
                  required
                  value={fmName}
                  onChange={(e) => setFmName(e.target.value)}
                  placeholder="p.sh. Menu Dasmë Gold / Paketë Koktej"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Mënyra e Çmimit
                  </label>
                  <select
                    value={fmPricingMode}
                    onChange={(e) =>
                      setFmPricingMode(
                        e.target.value === "FLAT" ? "FLAT" : "PER_PERSON"
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  >
                    <option value="PER_PERSON">Çmim për Person</option>
                    <option value="FLAT">Çmim Fiks Pakete</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Çmimi ({cur}) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={fmPrice}
                    onChange={(e) => setFmPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Përshkrimi
                </label>
                <input
                  type="text"
                  value={fmDesc}
                  onChange={(e) => setFmDesc(e.target.value)}
                  placeholder="Përshkrim i shkurtër i pjatave dhe pijeve..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Artikujt e Përfshirë{" "}
                  {fmPricingMode === "PER_PERSON"
                    ? "(sasia për 1 mysafir, p.sh. 1 ose 0.5)"
                    : "(sasia totale në paketë)"}
                </label>
                <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  {activeProducts.map((p) => {
                    const val = fmItems[p.id] || 0;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-slate-200"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {p.name}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {p.station === "bar" ? "Bar (Pije)" : "Kuzhinë (Ushqim)"}
                          </p>
                        </div>
                        <input
                          type="number"
                          min={0}
                          step="0.25"
                          value={val || ""}
                          placeholder="0"
                          onChange={(e) =>
                            setFmItems((prev) => ({
                              ...prev,
                              [p.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-center text-xs font-bold"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setMenuModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  disabled={fmSaving}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {fmSaving ? "Po ruhet..." : "Ruaj Menunë Fikse"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
