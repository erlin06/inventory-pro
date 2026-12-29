"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Calendar,
  ChefHat,
  FileText,
  Printer,
  RefreshCw,
  TrendingUp,
  UserCheck,
  Users,
  Wine,
} from "lucide-react";
import {
  currentIsoMonth,
  formatDateOnly,
  formatMoney,
  roleLabel,
  todayIsoDate,
} from "@/lib/format";
import type {
  BusinessSettings,
  DailyZReport,
  MonthlyRevenueReport,
  PerWaiterDailyReport,
  PublicUserDirectoryItem,
  SafeUser,
} from "@/lib/types";
import type { PrintModalPayload } from "./PrintCenterModal";

interface ReportsViewProps {
  business: BusinessSettings;
  currentUser: SafeUser;
  activeLocationId: string;
  staffDirectory: PublicUserDirectoryItem[];
  onOpenPrintModal: (payload: PrintModalPayload) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

export default function ReportsView({
  business,
  currentUser,
  activeLocationId,
  staffDirectory,
  onOpenPrintModal,
  onNotify,
}: ReportsViewProps) {
  const isManager = currentUser.role === "manager";
  const isWaiter = currentUser.role === "waiter";
  const cur = business.currency;

  const [activeTab, setActiveTab] = useState<"z_report" | "waiter" | "monthly">(
    isWaiter ? "waiter" : "z_report"
  );
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [selectedMonth, setSelectedMonth] = useState(currentIsoMonth());
  const [selectedWaiterId, setSelectedWaiterId] = useState<string>(
    isWaiter
      ? currentUser.id
      : staffDirectory.find((u) => u.role === "waiter")?.id ||
          staffDirectory[0]?.id ||
          currentUser.id
  );

  const [loading, setLoading] = useState(true);
  const [zReport, setZReport] = useState<DailyZReport | null>(null);
  const [waiterReport, setWaiterReport] =
    useState<PerWaiterDailyReport | null>(null);
  const [monthlyReport, setMonthlyReport] =
    useState<MonthlyRevenueReport | null>(null);

  const loadReportsData = useCallback(async () => {
    const qs = new URLSearchParams({
      locationId: activeLocationId,
      date: selectedDate,
      month: selectedMonth,
      waiterId: isWaiter ? currentUser.id : selectedWaiterId,
    });
    const res = await fetch(`/api/reports?${qs.toString()}`);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || "Ngarkimi i raporteve dështoi.");
    }
    return data as {
      zReport: DailyZReport | null;
      waiterReport: PerWaiterDailyReport | null;
      monthlyReport: MonthlyRevenueReport | null;
    };
  }, [
    activeLocationId,
    selectedDate,
    selectedMonth,
    selectedWaiterId,
    isWaiter,
    currentUser.id,
  ]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loadReportsData();
      setZReport(data.zReport);
      setWaiterReport(data.waiterReport);
      setMonthlyReport(data.monthlyReport);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? err.message
          : "Gabim lidhjeje gjatë ngarkimit të raporteve."
      );
    } finally {
      setLoading(false);
    }
  }, [loadReportsData, onNotify]);

  useEffect(() => {
    let active = true;
    loadReportsData()
      .then((data) => {
        if (!active) return;
        setZReport(data.zReport);
        setWaiterReport(data.waiterReport);
        setMonthlyReport(data.monthlyReport);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        onNotify(
          "error",
          err instanceof Error
            ? err.message
            : "Gabim lidhjeje gjatë ngarkimit të raporteve."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadReportsData, onNotify]);

  return (
    <div className="space-y-6">
      {/* Top Sub-Navigation & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 sm:text-xl">
            Raportet Ditore, Kamarierët, Xhiro Mujore & Mysafirët
          </h1>
          <p className="text-xs text-slate-500">
            Z-Raport përmbledhës 80mm, fatura individuale sipas kamarierit dhe
            statistika të plota të mysafirëve.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isWaiter && (
            <button
              type="button"
              onClick={() => setActiveTab("z_report")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "z_report"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Z-Raport Ditor
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab("waiter")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "waiter"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Fatura e Kamarierit
          </button>

          {isManager && (
            <button
              type="button"
              onClick={() => setActiveTab("monthly")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "monthly"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Xhiro Mujore
            </button>
          )}

          <button
            type="button"
            onClick={fetchReports}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100"
            title="Rifresko"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* 1. CONSOLIDATED DAILY Z-REPORT */}
      {activeTab === "z_report" && zReport && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 text-slate-500" />
              <label className="text-xs font-bold text-slate-700">
                Data e Z-Raportit:
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenPrintModal({
                  kind: "Z_REPORT",
                  report: zReport,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Printer className="h-4 w-4" />
              Printo Z-Raportin e Ditës (80mm)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Xhiro Totale Ditore
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatMoney(zReport.totalRevenue, cur)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                POS: {formatMoney(zReport.posRevenue, cur)} • Evente:{" "}
                {formatMoney(zReport.eventsRevenue, cur)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Mysafirë Gjithsej (Arrivals)
              </p>
              <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-indigo-700 tabular-nums">
                <Users className="h-5 w-5" />
                {zReport.totalGuestArrivals}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Tavolina: {zReport.posGuestsCount} • Evente:{" "}
                {zReport.eventGuestsCount}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Bar (Pije) vs Kuzhinë (Ushqim)
              </p>
              <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums">
                Bar: {formatMoney(zReport.barRevenue, cur)}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-amber-800 tabular-nums">
                Kuzhinë: {formatMoney(zReport.kitchenRevenue, cur)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Fatura & Evente të Mbyllura
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                {zReport.posOrdersCount + zReport.eventsCompletedCount}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {zReport.posOrdersCount} fatura POS •{" "}
                {zReport.openOrdersCount} ende hapur
              </p>
            </div>
          </div>

          {/* Itemized Breakdown of Every Product Sold */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h3 className="text-sm font-extrabold text-slate-900">
                Detajimi i Çdo Produkti të Shitur ({zReport.itemsSold.length})
              </h3>
              {zReport.itemsSold.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Nuk ka shitje të përfunduara në datën{" "}
                  {formatDateOnly(zReport.date)}.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                        <th className="py-2 pr-3">Produkti / Paketa</th>
                        <th className="py-2 pr-3">Stacioni</th>
                        <th className="py-2 pr-3 text-right">Sasia</th>
                        <th className="py-2 text-right">Xhiro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {zReport.itemsSold.map((it) => (
                        <tr key={it.key}>
                          <td className="py-2.5 pr-3 font-bold text-slate-900">
                            {it.name}
                            <div className="text-[10px] font-normal text-slate-400">
                              {it.category}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                it.station === "bar"
                                  ? "bg-indigo-50 text-indigo-700"
                                  : it.station === "kitchen"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {it.station === "bar"
                                ? "Bar"
                                : it.station === "kitchen"
                                ? "Kuzhinë"
                                : "Event"}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-extrabold tabular-nums">
                            {it.qtySold}
                          </td>
                          <td className="py-2.5 text-right font-bold tabular-nums text-slate-900">
                            {formatMoney(it.revenue, cur)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Waiter Breakdown with Quick-Print */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
              <h3 className="text-sm font-extrabold text-slate-900">
                Xhiro Ditore sipas Kamarierit
              </h3>
              {zReport.waiterBreakdown.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Nuk ka porosi POS të mbyllura në këtë datë.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {zReport.waiterBreakdown.map((w) => (
                    <div
                      key={w.userId}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          {w.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {w.ordersCount} fatura • {w.guestsServed} mysafirë
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                          {formatMoney(w.revenue, cur)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWaiterId(w.userId);
                            setActiveTab("waiter");
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          Fatura
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. PER-WAITER DAILY RECEIPT */}
      {activeTab === "waiter" && waiterReport && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700">Data:</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
                />
              </div>

              {!isWaiter && (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">
                    Kamarieri / Stafi:
                  </label>
                  <select
                    value={selectedWaiterId}
                    onChange={(e) => setSelectedWaiterId(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                  >
                    {staffDirectory.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({roleLabel(u.role)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenPrintModal({
                  kind: "WAITER_REPORT",
                  report: waiterReport,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Printer className="h-4 w-4" />
              Printo Faturën e Kamarierit (80mm)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Totali i Shitjeve ({waiterReport.waiterName})
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                {formatMoney(waiterReport.totalRevenue, cur)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Mysafirë të Shërbyer
              </p>
              <p className="mt-1 text-2xl font-extrabold text-indigo-700 tabular-nums">
                {waiterReport.guestsServed}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Tavolina të Mbyllura / Hapur
              </p>
              <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
                {waiterReport.completedOrdersCount} /{" "}
                <span className="text-amber-600">
                  {waiterReport.openOrdersCount}
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Bar vs Kuzhinë
              </p>
              <p className="mt-1 text-xs font-bold text-indigo-700 tabular-nums">
                <Wine className="mr-1 inline h-3.5 w-3.5" />
                Bar: {formatMoney(waiterReport.barRevenue, cur)}
              </p>
              <p className="mt-1 text-xs font-bold text-amber-800 tabular-nums">
                <ChefHat className="mr-1 inline h-3.5 w-3.5" />
                Kuzhinë: {formatMoney(waiterReport.kitchenRevenue, cur)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900">
              Artikujt e Shitur nga {waiterReport.waiterName}
            </h3>
            {waiterReport.itemsSold.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Nuk ka shitje të mbyllura për këtë kamarier në datën e zgjedhur.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-3">Produkti</th>
                      <th className="py-2 pr-3">Stacioni</th>
                      <th className="py-2 pr-3 text-right">Sasia</th>
                      <th className="py-2 text-right">Vlera</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {waiterReport.itemsSold.map((it) => (
                      <tr key={it.key}>
                        <td className="py-2 pr-3 font-bold text-slate-900">
                          {it.name}
                        </td>
                        <td className="py-2 pr-3">
                          {it.station === "bar" ? "Bar" : "Kuzhinë"}
                        </td>
                        <td className="py-2 pr-3 text-right font-bold tabular-nums">
                          {it.qtySold}
                        </td>
                        <td className="py-2 text-right font-extrabold tabular-nums">
                          {formatMoney(it.revenue, cur)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. MONTHLY REVENUE & GUEST ARRIVALS (Manager) */}
      {isManager && activeTab === "monthly" && monthlyReport && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <label className="text-xs font-bold text-slate-700">
                Muaji i Raportimit:
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900"
              />
            </div>
            <span className="text-xs font-semibold text-slate-500">
              Përfshin të gjitha shitjet POS dhe Eventet e përfunduara në{" "}
              {monthlyReport.locationName}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Xhiro Mujore Totale
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatMoney(monthlyReport.totalRevenue, cur)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                POS: {formatMoney(monthlyReport.posRevenue, cur)} • Evente:{" "}
                {formatMoney(monthlyReport.eventsRevenue, cur)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Fitimi Bruto Mujor
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                {formatMoney(monthlyReport.totalProfit, cur)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Marzhi mesatar: {monthlyReport.grossMarginPct}%
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Mysafirë në Muaj (Total Arrivals)
              </p>
              <p className="mt-1 text-2xl font-extrabold text-indigo-700 tabular-nums">
                {monthlyReport.totalGuestArrivals}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Tavolina: {monthlyReport.posGuestsCount} • Evente:{" "}
                {monthlyReport.eventGuestsCount}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                 Transaksione të Mbyllura
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                {monthlyReport.posOrdersCount +
                  monthlyReport.eventsCompletedCount}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {monthlyReport.posOrdersCount} fatura POS •{" "}
                {monthlyReport.eventsCompletedCount} evente
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h3 className="text-sm font-extrabold text-slate-900">
                Ditët me Aktivitet gjatë Muajit ({monthlyReport.month})
              </h3>
              <div className="mt-3 max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-3">Data</th>
                      <th className="py-2 pr-3 text-right">Fatura / Evente</th>
                      <th className="py-2 pr-3 text-right">Mysafirë</th>
                      <th className="py-2 pr-3 text-right">Xhiro</th>
                      <th className="py-2 text-right">Fitimi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthlyReport.dailyBreakdown
                      .filter(
                        (d) =>
                          d.totalRevenue > 0 ||
                          d.ordersCount > 0 ||
                          d.eventsCount > 0
                      )
                      .reverse()
                      .map((d) => (
                        <tr key={d.date}>
                          <td className="py-2 pr-3 font-bold text-slate-900">
                            {formatDateOnly(d.date)}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {d.ordersCount} POS / {d.eventsCount} Ev.
                          </td>
                          <td className="py-2 pr-3 text-right font-semibold text-indigo-700 tabular-nums">
                            {d.guestArrivals}
                          </td>
                          <td className="py-2 pr-3 text-right font-bold tabular-nums">
                            {formatMoney(d.totalRevenue, cur)}
                          </td>
                          <td className="py-2 text-right font-semibold text-emerald-700 tabular-nums">
                            {formatMoney(d.totalProfit, cur)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
              <h3 className="text-sm font-extrabold text-slate-900">
                Performanca Mujore e Kamarierëve
              </h3>
              {monthlyReport.waiterLeaderboard.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Nuk ka të dhëna për këtë muaj.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {monthlyReport.waiterLeaderboard.map((w, idx) => (
                    <div
                      key={w.userId}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-xs font-extrabold text-slate-900">
                            {w.fullName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {w.ordersCount} fatura • {w.guestsServed} mysafirë
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                        {formatMoney(w.revenue, cur)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
