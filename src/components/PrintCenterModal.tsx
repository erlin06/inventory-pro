"use client";

import React, { useMemo, useState } from "react";
import {
  ChefHat,
  CheckCircle2,
  Printer,
  QrCode,
  Receipt,
  Wine,
  X,
} from "lucide-react";
import {
  formatDateOnly,
  formatDateTime,
  formatMoney,
  roleLabel,
  stationLabel,
} from "@/lib/format";
import type {
  BusinessSettings,
  DailyZReport,
  PerWaiterDailyReport,
  RoutedStationTicket,
} from "@/lib/types";

export type PrintModalPayload =
  | {
      kind: "STATION_TICKETS";
      title: string;
      defaultTab?: "client" | "bar" | "kitchen" | "all";
      barTicket: RoutedStationTicket | null;
      kitchenTicket: RoutedStationTicket | null;
      clientReceipt: RoutedStationTicket | null;
    }
  | {
      kind: "Z_REPORT";
      report: DailyZReport;
    }
  | {
      kind: "WAITER_REPORT";
      report: PerWaiterDailyReport;
    };

interface PrintCenterModalProps {
  payload: PrintModalPayload | null;
  business: BusinessSettings;
  onClose: () => void;
}

function PrepTicketSheet({
  ticket,
  business,
  withPageBreak,
}: {
  ticket: RoutedStationTicket;
  business: BusinessSettings;
  withPageBreak?: boolean;
}) {
  const isBar = ticket.station === "bar";
  return (
    <div
      className={`receipt-print-area mx-auto w-full max-w-[320px] rounded-2xl border border-slate-300 bg-white p-4 font-mono text-xs text-black shadow-sm ${
        withPageBreak ? "receipt-page-break mb-4" : ""
      }`}
    >
      <div className="border-b-2 border-dashed border-black pb-2 text-center">
        <p className="text-[11px] font-bold uppercase tracking-widest">
          {ticket.printerName}
        </p>
        <h3 className="mt-0.5 text-base font-extrabold uppercase">
          {isBar ? "FLETË POROSIE — BARI" : "FLETË POROSIE — KUZHINA"}
        </h3>
        <p className="text-[11px]">{business.businessName}</p>
      </div>

      <div className="space-y-0.5 border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between font-bold text-sm">
          <span>{ticket.tableName}</span>
          <span>Raundi #{ticket.roundNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Dokumenti: {ticket.orderNumber}</span>
          <span>Mysafirë: {ticket.guestCount}</span>
        </div>
        <div className="flex justify-between">
          <span>Stafi: {ticket.staffName}</span>
          <span>{formatDateTime(ticket.createdAt)}</span>
        </div>
      </div>

      <div className="py-2.5">
        <div className="mb-1.5 flex justify-between border-b border-black pb-1 text-[11px] font-bold uppercase">
          <span>Sasia & Artikulli</span>
          <span>Stacioni</span>
        </div>
        <div className="space-y-1.5">
          {ticket.items.map((it, idx) => (
            <div
              key={`${it.productId}_${idx}`}
              className="flex items-start justify-between gap-2 text-xs font-bold"
            >
              <span className="leading-snug">
                {it.qty}x {it.productName}
              </span>
              <span className="shrink-0 text-[10px] font-normal uppercase">
                {isBar ? "BAR" : "KUZH"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {ticket.note && (
        <div className="mt-1 rounded border border-black p-1.5 text-[11px]">
          <span className="font-bold">SHËNIM: </span>
          {ticket.note}
        </div>
      )}

      <div className="mt-3 border-t border-dashed border-black pt-2 text-center text-[10px]">
        Gjeneruar automatikisht nga InventoryPro POS
      </div>
    </div>
  );
}

function ClientReceiptSheet({
  ticket,
  business,
  withPageBreak,
}: {
  ticket: RoutedStationTicket;
  business: BusinessSettings;
  withPageBreak?: boolean;
}) {
  const cur = business.currency;
  return (
    <div
      className={`receipt-print-area mx-auto w-full max-w-[320px] rounded-2xl border border-slate-300 bg-white p-4 font-mono text-xs text-black shadow-sm ${
        withPageBreak ? "receipt-page-break mb-4" : ""
      }`}
    >
      {/* Business Header */}
      <div className="border-b-2 border-dashed border-black pb-2.5 text-center">
        <h3 className="text-base font-extrabold uppercase tracking-tight">
          {business.businessName}
        </h3>
        {business.nipt && (
          <p className="mt-0.5 text-[11px] font-semibold">
            NIPT: {business.nipt}
          </p>
        )}
        {business.address && (
          <p className="text-[11px] leading-tight">{business.address}</p>
        )}
        {business.phone && <p className="text-[11px]">Tel: {business.phone}</p>}
        <p className="mt-1.5 inline-block border border-black px-2 py-0.5 text-[10px] font-bold uppercase">
          FATURË PËRMBLEDHËSE PËR KLIENTIN
        </p>
      </div>

      {/* Metadata */}
      <div className="space-y-0.5 border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between font-bold">
          <span>Fatura Nr:</span>
          <span>{ticket.orderNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Tavolina / Salla:</span>
          <span className="font-semibold text-right max-w-[180px] truncate">
            {ticket.tableName}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Mysafirë:</span>
          <span>{ticket.guestCount}</span>
        </div>
        <div className="flex justify-between">
          <span>Shërbeu:</span>
          <span>{ticket.staffName}</span>
        </div>
        <div className="flex justify-between">
          <span>Data & Ora:</span>
          <span>{formatDateTime(ticket.createdAt)}</span>
        </div>
      </div>

      {/* Consolidated Items (Drinks + Food + Other) */}
      <div className="py-2">
        <div className="mb-1 flex justify-between border-b border-black pb-1 text-[10px] font-bold uppercase">
          <span>Artikulli (Sasia x Çmimi)</span>
          <span>Vlera</span>
        </div>
        <div className="space-y-1.5">
          {ticket.items.map((it, idx) => (
            <div key={`${it.productId}_${idx}`} className="text-[11px]">
              <div className="flex justify-between gap-2 font-semibold">
                <span className="leading-tight">{it.productName}</span>
                <span className="shrink-0 tabular-nums font-bold">
                  {formatMoney(it.lineTotal, cur)}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-neutral-700">
                <span>
                  {it.qty} x {formatMoney(it.unitPrice, cur)}
                </span>
                <span>{it.station === "bar" ? "Bar" : "Kuzhinë"}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Totals */}
      <div className="space-y-1 border-t-2 border-dashed border-black pt-2 text-[11px]">
        {ticket.taxRatePct > 0 && (
          <>
            <div className="flex justify-between">
              <span>Vlera pa TVSH:</span>
              <span className="tabular-nums">
                {formatMoney(ticket.subtotal, cur)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>TVSH ({ticket.taxRatePct}%):</span>
              <span className="tabular-nums">
                {formatMoney(ticket.taxAmount, cur)}
              </span>
            </div>
          </>
        )}
        <div className="flex justify-between border-t border-black pt-1 text-sm font-extrabold">
          <span>TOTALI PËR PAGESË:</span>
          <span className="tabular-nums">{formatMoney(ticket.total, cur)}</span>
        </div>
      </div>

      {ticket.note && (
        <div className="mt-2 border-t border-dashed border-black pt-1.5 text-[10px]">
          {ticket.note}
        </div>
      )}

      {/* Modular QR Code Hook */}
      {ticket.qrSvg && (
        <div className="mt-3 flex flex-col items-center border-t border-dashed border-black pt-3 text-center">
          <div
            className="h-32 w-32 bg-white p-1"
            dangerouslySetInnerHTML={{ __html: ticket.qrSvg }}
          />
          {ticket.qrVerificationCode && (
            <p className="mt-1 text-[10px] font-bold tracking-wider">
              KOD VERIFIKIMI: {ticket.qrVerificationCode}
            </p>
          )}
          <p className="text-[9px] text-neutral-700">
            Skano kodin QR për verifikimin e faturës
          </p>
        </div>
      )}

      {business.receiptFooter && (
        <div className="mt-2.5 border-t border-dashed border-black pt-2 text-center text-[10px] font-medium">
          {business.receiptFooter}
        </div>
      )}
    </div>
  );
}

function DailyZReportSheet({
  report,
  business,
}: {
  report: DailyZReport;
  business: BusinessSettings;
}) {
  const cur = business.currency;
  return (
    <div className="receipt-print-area mx-auto w-full max-w-[330px] rounded-2xl border border-slate-300 bg-white p-4 font-mono text-xs text-black shadow-sm">
      <div className="border-b-2 border-dashed border-black pb-2 text-center">
        <h3 className="text-base font-extrabold uppercase">
          {business.businessName}
        </h3>
        {business.nipt && <p className="text-[11px]">NIPT: {business.nipt}</p>}
        <p className="text-[11px]">{report.locationName}</p>
        <p className="mt-1.5 inline-block border border-black px-2 py-0.5 text-[11px] font-extrabold uppercase">
          Z-RAPORT DITOR (MBYLLJE DITE)
        </p>
      </div>

      <div className="space-y-0.5 border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between font-bold">
          <span>Data e Raportit:</span>
          <span>{formatDateOnly(report.date)}</span>
        </div>
        <div className="flex justify-between">
          <span>Gjeneruar më:</span>
          <span>{formatDateTime(report.generatedAt)}</span>
        </div>
        <div className="flex justify-between">
          <span>Operatori:</span>
          <span>{report.generatedBy}</span>
        </div>
      </div>

      <div className="space-y-0.5 border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between">
          <span>Fatura POS të Mbyllura:</span>
          <span className="font-bold tabular-nums">{report.posOrdersCount}</span>
        </div>
        <div className="flex justify-between">
          <span>Tavolina Ende Hapur:</span>
          <span className="tabular-nums">{report.openOrdersCount}</span>
        </div>
        <div className="flex justify-between">
          <span>Porosi të Anuluara:</span>
          <span className="tabular-nums">{report.voidedOrdersCount}</span>
        </div>
        <div className="flex justify-between">
          <span>Evente të Përfunduara:</span>
          <span className="font-bold tabular-nums">
            {report.eventsCompletedCount}
          </span>
        </div>
        <div className="flex justify-between border-t border-dotted border-black pt-1 font-bold">
          <span>MYSAFIRË GJITHSEJ (ARRIVALS):</span>
          <span className="tabular-nums">{report.totalGuestArrivals}</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span>• Tavolina POS / Evente:</span>
          <span>
            {report.posGuestsCount} / {report.eventGuestsCount}
          </span>
        </div>
      </div>

      {/* Itemized Products Sold */}
      <div className="py-2">
        <p className="mb-1 border-b border-black pb-0.5 text-[10px] font-extrabold uppercase">
          DETAJIMI I ARTIKUJVE TË SHITUR ({report.itemsSold.length})
        </p>
        {report.itemsSold.length === 0 ? (
          <p className="py-2 text-center text-[11px]">
            Nuk ka shitje të mbyllura në këtë datë.
          </p>
        ) : (
          <div className="space-y-1">
            {report.itemsSold.map((it) => (
              <div
                key={it.key}
                className="flex items-start justify-between gap-2 text-[11px]"
              >
                <span className="leading-tight">
                  {it.qtySold}x {it.name}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatMoney(it.revenue, cur)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Waiter Summary */}
      {report.waiterBreakdown.length > 0 && (
        <div className="border-t border-dashed border-black py-2">
          <p className="mb-1 text-[10px] font-extrabold uppercase">
            SHITJET SIPAS KAMARIERIT / STAFIT
          </p>
          <div className="space-y-1 text-[11px]">
            {report.waiterBreakdown.map((w) => (
              <div key={w.userId} className="flex justify-between">
                <span className="truncate max-w-[185px]">
                  {w.fullName} ({w.ordersCount} fat. / {w.guestsServed} mys.)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(w.revenue, cur)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Revenue Breakdown */}
      <div className="space-y-1 border-t-2 border-dashed border-black pt-2 text-[11px]">
        <div className="flex justify-between">
          <span>Xhiro Bar (Pije):</span>
          <span className="tabular-nums">
            {formatMoney(report.barRevenue, cur)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Xhiro Kuzhinë (Ushqim):</span>
          <span className="tabular-nums">
            {formatMoney(report.kitchenRevenue, cur)}
          </span>
        </div>
        {report.eventsRevenue > 0 && (
          <div className="flex justify-between">
            <span>Xhiro Evente & Menu Fikse:</span>
            <span className="tabular-nums">
              {formatMoney(report.eventsRevenue, cur)}
            </span>
          </div>
        )}
        {report.taxRatePct > 0 && (
          <>
            <div className="flex justify-between border-t border-dotted border-black pt-1">
              <span>Neto pa TVSH:</span>
              <span className="tabular-nums">
                {formatMoney(report.netBeforeTax, cur)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>TVSH ({report.taxRatePct}%):</span>
              <span className="tabular-nums">
                {formatMoney(report.taxAmount, cur)}
              </span>
            </div>
          </>
        )}
        <div className="flex justify-between border-t border-black pt-1 text-sm font-extrabold">
          <span>XHIRO TOTALE DITORE:</span>
          <span className="tabular-nums">
            {formatMoney(report.totalRevenue, cur)}
          </span>
        </div>
      </div>

      <div className="mt-3 border-t border-dashed border-black pt-2 text-center text-[10px]">
        Z-Raport zyrtar i brendshëm — InventoryPro
      </div>
    </div>
  );
}

function PerWaiterReceiptSheet({
  report,
  business,
}: {
  report: PerWaiterDailyReport;
  business: BusinessSettings;
}) {
  const cur = business.currency;
  return (
    <div className="receipt-print-area mx-auto w-full max-w-[330px] rounded-2xl border border-slate-300 bg-white p-4 font-mono text-xs text-black shadow-sm">
      <div className="border-b-2 border-dashed border-black pb-2 text-center">
        <h3 className="text-base font-extrabold uppercase">
          {business.businessName}
        </h3>
        <p className="text-[11px]">{report.locationName}</p>
        <p className="mt-1.5 inline-block border border-black px-2 py-0.5 text-[11px] font-extrabold uppercase">
          FATURË DITORE E KAMARIERIT
        </p>
      </div>

      <div className="space-y-0.5 border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between font-bold">
          <span>Stafi:</span>
          <span>{report.waiterName}</span>
        </div>
        <div className="flex justify-between">
          <span>Roli:</span>
          <span>{roleLabel(report.waiterRole)}</span>
        </div>
        <div className="flex justify-between">
          <span>Data:</span>
          <span>{formatDateOnly(report.date)}</span>
        </div>
        <div className="flex justify-between">
          <span>Fatura të Mbyllura:</span>
          <span className="font-bold">{report.completedOrdersCount}</span>
        </div>
        <div className="flex justify-between">
          <span>Tavolina Hapur:</span>
          <span>
            {report.openOrdersCount} ({formatMoney(report.openOrdersValue, cur)})
          </span>
        </div>
        <div className="flex justify-between font-bold">
          <span>Mysafirë të Shërbyer:</span>
          <span>{report.guestsServed}</span>
        </div>
      </div>

      <div className="py-2">
        <p className="mb-1 border-b border-black pb-0.5 text-[10px] font-extrabold uppercase">
          ARTIKUJT E SHITUR NGA KAMARIERI
        </p>
        {report.itemsSold.length === 0 ? (
          <p className="py-2 text-center text-[11px]">
            Nuk ka fatura të mbyllura për këtë datë.
          </p>
        ) : (
          <div className="space-y-1">
            {report.itemsSold.map((it) => (
              <div
                key={it.key}
                className="flex items-start justify-between gap-2 text-[11px]"
              >
                <span>
                  {it.qtySold}x {it.name}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatMoney(it.revenue, cur)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1 border-t-2 border-dashed border-black pt-2 text-[11px]">
        <div className="flex justify-between">
          <span>Shitje Bar (Pije):</span>
          <span className="tabular-nums">
            {formatMoney(report.barRevenue, cur)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Shitje Kuzhinë (Ushqim):</span>
          <span className="tabular-nums">
            {formatMoney(report.kitchenRevenue, cur)}
          </span>
        </div>
        <div className="flex justify-between border-t border-black pt-1 text-sm font-extrabold">
          <span>TOTALI PËR DORËZIM:</span>
          <span className="tabular-nums">
            {formatMoney(report.totalRevenue, cur)}
          </span>
        </div>
      </div>

      <div className="mt-4 border-t border-dashed border-black pt-3 text-[10px]">
        <div className="flex justify-between">
          <span>Dorëzoi: _____________</span>
          <span>Pranoi: _____________</span>
        </div>
      </div>
    </div>
  );
}

export default function PrintCenterModal({
  payload,
  business,
  onClose,
}: PrintCenterModalProps) {
  const availableStationTabs = useMemo(() => {
    if (!payload || payload.kind !== "STATION_TICKETS") return [];
    const tabs: Array<{
      id: "bar" | "kitchen" | "client" | "all";
      label: string;
    }> = [];
    if (payload.barTicket) {
      tabs.push({
        id: "bar",
        label: `Bari (${payload.barTicket.items.length})`,
      });
    }
    if (payload.kitchenTicket) {
      tabs.push({
        id: "kitchen",
        label: `Kuzhina (${payload.kitchenTicket.items.length})`,
      });
    }
    if (payload.clientReceipt) {
      tabs.push({
        id: "client",
        label: "Fatura e Klientit (QR)",
      });
    }
    if (tabs.length > 1) {
      tabs.push({
        id: "all",
        label: "Të Gjitha Stacionet",
      });
    }
    return tabs;
  }, [payload]);

  const initialTab = useMemo(() => {
    if (!payload || payload.kind !== "STATION_TICKETS") return "client";
    if (
      payload.defaultTab &&
      availableStationTabs.some((t) => t.id === payload.defaultTab)
    ) {
      return payload.defaultTab;
    }
    if (payload.barTicket && payload.kitchenTicket) return "all";
    if (payload.clientReceipt) return "client";
    if (payload.barTicket) return "bar";
    return "kitchen";
  }, [payload, availableStationTabs]);

  const payloadKey = useMemo(() => {
    if (!payload) return "none";
    if (payload.kind === "STATION_TICKETS") {
      return `st_${payload.title}_${payload.defaultTab || ""}`;
    }
    if (payload.kind === "Z_REPORT") {
      return `z_${payload.report.date}_${payload.report.generatedAt}`;
    }
    return `w_${payload.report.waiterId}_${payload.report.date}_${payload.report.generatedAt}`;
  }, [payload]);

  const [tabSelection, setTabSelection] = useState<{
    key: string;
    tab: "bar" | "kitchen" | "client" | "all";
  }>({ key: "", tab: initialTab });

  const activeTab =
    tabSelection.key === payloadKey &&
    availableStationTabs.some((t) => t.id === tabSelection.tab)
      ? tabSelection.tab
      : initialTab;

  const setActiveTab = (tab: "bar" | "kitchen" | "client" | "all") => {
    setTabSelection({ key: payloadKey, tab });
  };

  if (!payload) return null;

  const handleTriggerPrint = () => {
    window.print();
  };

  return (
    <div className="print-modal-root fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-5 overflow-y-auto">
      <div className="print-modal-card my-auto flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-2xl">
        {/* Modal Header (Hidden on Print) */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Printer className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900">
                {payload.kind === "STATION_TICKETS"
                  ? payload.title
                  : payload.kind === "Z_REPORT"
                  ? `Z-Raport Ditor — ${formatDateOnly(payload.report.date)}`
                  : `Fatura Ditore — ${payload.report.waiterName}`}
              </h2>
              <p className="text-xs text-slate-500">
                Format termik 80mm gati për printim direkt
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Multi-Station Routing Banner & Tabs (Hidden on Print) */}
        {payload.kind === "STATION_TICKETS" && (
          <div className="no-print border-b border-slate-200 bg-white px-5 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {payload.barTicket && (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 border border-indigo-200">
                  <Wine className="h-3.5 w-3.5" />
                  U dërgua në {payload.barTicket.printerName}
                </span>
              )}
              {payload.kitchenTicket && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 border border-amber-200">
                  <ChefHat className="h-3.5 w-3.5" />
                  U dërgua në {payload.kitchenTicket.printerName}
                </span>
              )}
              {payload.clientReceipt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 border border-emerald-200">
                  <QrCode className="h-3.5 w-3.5" />
                  Faturë Klienti me Kod QR Aktiv
                </span>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {availableStationTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    activeTab === t.id
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Scrollable 80mm Preview Canvas */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {payload.kind === "STATION_TICKETS" && (
            <>
              {activeTab === "bar" && payload.barTicket && (
                <PrepTicketSheet
                  ticket={payload.barTicket}
                  business={business}
                />
              )}
              {activeTab === "kitchen" && payload.kitchenTicket && (
                <PrepTicketSheet
                  ticket={payload.kitchenTicket}
                  business={business}
                />
              )}
              {activeTab === "client" && payload.clientReceipt && (
                <ClientReceiptSheet
                  ticket={payload.clientReceipt}
                  business={business}
                />
              )}
              {activeTab === "all" && (
                <div>
                  {payload.barTicket && (
                    <PrepTicketSheet
                      ticket={payload.barTicket}
                      business={business}
                      withPageBreak
                    />
                  )}
                  {payload.kitchenTicket && (
                    <PrepTicketSheet
                      ticket={payload.kitchenTicket}
                      business={business}
                      withPageBreak
                    />
                  )}
                  {payload.clientReceipt && (
                    <ClientReceiptSheet
                      ticket={payload.clientReceipt}
                      business={business}
                    />
                  )}
                </div>
              )}
            </>
          )}

          {payload.kind === "Z_REPORT" && (
            <DailyZReportSheet report={payload.report} business={business} />
          )}

          {payload.kind === "WAITER_REPORT" && (
            <PerWaiterReceiptSheet
              report={payload.report}
              business={business}
            />
          )}
        </div>

        {/* Footer Print Action Bar (Hidden on Print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              {payload.kind === "STATION_TICKETS"
                ? activeTab === "bar"
                  ? stationLabel("bar")
                  : activeTab === "kitchen"
                  ? stationLabel("kitchen")
                  : activeTab === "client"
                  ? "Printeri i Klientit (80mm + QR)"
                  : "Printim sekuencial për të gjitha stacionet"
                : "Faturë raporti 80mm"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Mbyll
            </button>
            <button
              type="button"
              onClick={handleTriggerPrint}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Receipt className="h-4 w-4" />
              Printo Tani
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
