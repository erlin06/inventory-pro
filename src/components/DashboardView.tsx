"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { formatDateOnly, formatMoney, formatQty } from "@/lib/format";
import type { BusinessSettings, InventoryItem } from "@/lib/types";

export interface DashboardPayload {
  summary: {
    revenue: number;
    posRevenue: number;
    eventsRevenue: number;
    cogs: number;
    grossProfit: number;
    grossMarginPct: number;
    orderCount: number;
    eventsCount: number;
    totalGuests: number;
    lowStockCount: number;
    openAlertsCount: number;
  };
  dailyChart: Array<{
    date: string;
    revenue: number;
    profit: number;
    guests: number;
  }>;
  topProducts: Array<{
    productId: string;
    productName: string;
    qtySold: number;
    revenue: number;
    profit: number;
  }>;
  stockConsumption: Array<{
    inventoryItemId: string;
    name: string;
    baseUnit: string;
    qtyConsumed: number;
    totalCost: number;
  }>;
  lowStockItems: InventoryItem[];
}

interface DashboardViewProps {
  business: BusinessSettings;
  activeLocationId: string;
  days: number;
  onChangeDays: (days: number) => void;
  dashboard: DashboardPayload | null;
  onQuickRestock: () => Promise<void>;
}

const PERIOD_OPTIONS = [
  { days: 1, label: "Sot" },
  { days: 7, label: "7 Ditë" },
  { days: 30, label: "30 Ditë" },
  { days: 3650, label: "Gjithë Koha" },
];

export default function DashboardView({
  business,
  activeLocationId,
  days,
  onChangeDays,
  dashboard,
  onQuickRestock,
}: DashboardViewProps) {
  if (!dashboard) return null;
  const cur = business.currency;
  const { summary, dailyChart, topProducts, stockConsumption, lowStockItems } =
    dashboard;

  const maxChartRev = Math.max(
    1,
    ...dailyChart.map((d) => Math.max(d.revenue, 0))
  );

  return (
    <div className="space-y-6">
      {/* Period Selector & CSV Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.days}
              type="button"
              onClick={() => onChangeDays(p.days)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                days === p.days
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/export/sales?locationId=${encodeURIComponent(
              activeLocationId
            )}&days=${days}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            Shitjet CSV
          </a>
          <a
            href={`/api/export/ledger?locationId=${encodeURIComponent(
              activeLocationId
            )}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            Lëvizjet CSV
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Shitjet Totale</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatMoney(summary.revenue, cur)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary.orderCount} fatura POS • {summary.eventsCount} evente
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Fitimi Bruto</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums">
            <TrendingUp className="h-5 w-5" />
            {formatMoney(summary.grossProfit, cur)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Marzhi: {summary.grossMarginPct}% • Kosto:{" "}
            {formatMoney(summary.cogs, cur)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">
            Totali i Mysafirëve
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-indigo-700 tabular-nums">
            <Users className="h-5 w-5" />
            {summary.totalGuests}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Tavolina POS + Evente të mbyllura
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Stok i Ulët</p>
          <p
            className={`mt-1 flex items-center gap-1.5 text-2xl font-extrabold tabular-nums ${
              summary.lowStockCount > 0 ? "text-amber-600" : "text-slate-900"
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
            {summary.lowStockCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Artikuj nën pragun minimal të porosisë
          </p>
        </div>
      </div>

      {/* Low Stock Banner with 1-click Quick Restock */}
      {lowStockItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div>
            <p className="text-sm font-extrabold text-amber-950">
              {lowStockItems.length} artikuj kërkojnë furnizim të menjëhershëm
            </p>
            <p className="text-xs text-amber-800">
              {lowStockItems
                .slice(0, 5)
                .map(
                  (i) =>
                    `${i.name} (${formatQty(i.onHand, i.baseUnit)} / min ${formatQty(
                      i.reorderPoint,
                      i.baseUnit
                    )})`
                )
                .join(" • ")}
            </p>
          </div>
          <button
            type="button"
            onClick={onQuickRestock}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-700"
          >
            <Zap className="h-4 w-4" />
            Porosi e Shpejtë Furnizimi
          </button>
        </div>
      )}

      {/* Daily Revenue & Profit Bar Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-extrabold text-slate-900">
          Ecuria Ditore e Shitjeve & Fitimit
        </h3>
        <div className="mt-4 grid grid-cols-7 gap-2 sm:grid-cols-14">
          {dailyChart.map((d) => {
            const hPct = Math.max(
              6,
              Math.round((d.revenue / maxChartRev) * 100)
            );
            return (
              <div
                key={d.date}
                className="flex flex-col items-center justify-end gap-1.5"
              >
                <span className="text-[10px] font-bold text-slate-600 tabular-nums">
                  {d.revenue > 0 ? Math.round(d.revenue) : ""}
                </span>
                <div className="flex h-28 w-full items-end justify-center rounded-xl bg-slate-100 p-1">
                  <div
                    style={{ height: `${d.revenue > 0 ? hPct : 4}%` }}
                    className={`w-full rounded-lg transition-all ${
                      d.revenue > 0 ? "bg-emerald-600" : "bg-slate-300"
                    }`}
                    title={`${formatDateOnly(d.date)}: ${formatMoney(
                      d.revenue,
                      cur
                    )} (${d.guests} mysafirë)`}
                  />
                </div>
                <span className="text-[10px] font-medium text-slate-500">
                  {d.date.slice(8, 10)}/{d.date.slice(5, 7)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Products & Stock Consumption Tables */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900">
            Produktet më të Shitura
          </h3>
          {topProducts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Nuk ka shitje në këtë periudhë.
            </p>
          ) : (
            <table className="mt-3 w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2">Produkti</th>
                  <th className="py-2 text-right">Sasia</th>
                  <th className="py-2 text-right">Xhiro</th>
                  <th className="py-2 text-right">Fitimi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topProducts.map((p) => (
                  <tr key={p.productId}>
                    <td className="py-2.5 font-bold text-slate-900">
                      {p.productName}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      {p.qtySold}
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">
                      {formatMoney(p.revenue, cur)}
                    </td>
                    <td className="py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                      {formatMoney(p.profit, cur)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900">
            Konsumi i Përbërësve nga Stoku
          </h3>
          {stockConsumption.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Nuk ka konsum stoku në këtë periudhë.
            </p>
          ) : (
            <table className="mt-3 w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2">Përbërësi</th>
                  <th className="py-2 text-right">Konsumuar</th>
                  <th className="py-2 text-right">Kosto Totale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockConsumption.map((c) => (
                  <tr key={c.inventoryItemId}>
                    <td className="py-2.5 font-bold text-slate-900">
                      {c.name}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      {formatQty(c.qtyConsumed, c.baseUnit)}
                    </td>
                    <td className="py-2.5 text-right font-bold text-slate-800 tabular-nums">
                      {formatMoney(c.totalCost, cur)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
