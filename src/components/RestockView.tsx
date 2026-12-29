"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Plus,
  Trash2,
  Truck,
  X,
  Zap,
} from "lucide-react";
import { formatDateTime, formatMoney, formatQty } from "@/lib/format";
import type {
  BusinessSettings,
  InventoryItem,
  PurchaseOrder,
  Supplier,
} from "@/lib/types";

interface RestockViewProps {
  business: BusinessSettings;
  activeLocationId: string;
  inventory: InventoryItem[];
  purchaseOrders: PurchaseOrder[];
  suppliers: Supplier[];
  onQuickRestock: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify: (type: "success" | "error", text: string) => void;
}

export default function RestockView({
  business,
  activeLocationId,
  inventory,
  purchaseOrders,
  suppliers,
  onQuickRestock,
  onRefresh,
  onNotify,
}: RestockViewProps) {
  const cur = business.currency;

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState(suppliers[0]?.id || "");
  const [poNote, setPoNote] = useState("");
  const [poRows, setPoRows] = useState<
    Array<{ inventoryItemId: string; qtyUnits: string }>
  >([]);

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [supName, setSupName] = useState("");
  const [supContact, setSupContact] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supEmail, setSupEmail] = useState("");
  const [supNotes, setSupNotes] = useState("");

  const lowStockCount = inventory.filter(
    (i) => i.onHand <= i.reorderPoint
  ).length;

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = poRows
      .filter((r) => r.inventoryItemId && Number(r.qtyUnits) > 0)
      .map((r) => ({
        inventoryItemId: r.inventoryItemId,
        qtyUnits: Number(r.qtyUnits),
      }));
    if (items.length === 0) {
      onNotify("error", "Shtoni të paktën 1 artikull për furnizim.");
      return;
    }

    try {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: activeLocationId,
          supplierId: poSupplierId || null,
          note: poNote,
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Krijimi i porosisë dështoi.");
        return;
      }
      setPoModalOpen(false);
      setPoNote("");
      await onRefresh();
      onNotify(
        "success",
        `Porosia e furnizimit ${data.purchaseOrder.poNumber} u krijua!`
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleReceivePo = async (po: PurchaseOrder) => {
    try {
      const res = await fetch(`/api/purchase-orders/${po.id}/receive`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Pranimi dështoi.");
        return;
      }
      await onRefresh();
      onNotify(
        "success",
        `Dorëzimi ${po.poNumber} u pranua dhe artikujt iu shtuan stokut!`
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: supName,
          contactName: supContact,
          phone: supPhone,
          email: supEmail,
          notes: supNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ruajtja e furnitorit dështoi.");
        return;
      }
      setSupModalOpen(false);
      setSupName("");
      setSupContact("");
      setSupPhone("");
      setSupEmail("");
      setSupNotes("");
      await onRefresh();
      onNotify("success", "Furnitori i ri u shtua.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleDeleteSupplier = async (s: Supplier) => {
    if (!window.confirm(`Fshini furnitorin "${s.name}"?`)) return;
    try {
      const res = await fetch(`/api/suppliers/${s.id}`, { method: "DELETE" });
      if (!res.ok) return;
      await onRefresh();
      onNotify("success", "Furnitori u fshi.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Porositë e Furnizimit & Furnitorët
          </h1>
          <p className="text-xs text-slate-500">
            {lowStockCount} artikuj aktualisht nën pragun minimal të stokut.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickRestock}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            <Zap className="h-3.5 w-3.5" /> Porosi e Shpejtë
          </button>
          <button
            type="button"
            onClick={() => {
              setPoRows(
                inventory[0]
                  ? [
                      {
                        inventoryItemId: inventory[0].id,
                        qtyUnits: String(inventory[0].packSize || 10),
                      },
                    ]
                  : []
              );
              setPoModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" /> Porosi Furnizimi
          </button>
          <button
            type="button"
            onClick={() => setSupModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Truck className="h-3.5 w-3.5" /> + Furnitor
          </button>
        </div>
      </div>

      {/* Purchase Orders */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <h2 className="text-sm font-extrabold text-slate-900">
            Porositë e Furnizimit ({purchaseOrders.length})
          </h2>
          {purchaseOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              Nuk ka ende porosi furnizimi. Klikoni &ldquo;Porosi e
              Shpejtë&rdquo; ose &ldquo;Porosi Furnizimi&rdquo;.
            </div>
          ) : (
            purchaseOrders.map((po) => (
              <div
                key={po.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-slate-900">
                        {po.poNumber}
                      </span>
                      <span className="text-xs font-bold text-slate-700">
                        • {po.supplierName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          po.status === "RECEIVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {po.status === "RECEIVED" ? "E Pranuar" : "E Porositur"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Krijuar nga {po.createdByName} më{" "}
                      {formatDateTime(po.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                      {formatMoney(po.totalCost, cur)}
                    </span>
                    {po.status === "ORDERED" && (
                      <button
                        type="button"
                        onClick={() => handleReceivePo(po)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Prano Dorëzimin
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {po.items.map((l, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                    >
                      {l.inventoryItemName}:{" "}
                      <strong>{formatQty(l.qtyUnits, l.baseUnit)}</strong>
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Suppliers */}
        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-sm font-extrabold text-slate-900">
            Furnitorët ({suppliers.length})
          </h2>
          {suppliers.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {s.name}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {s.contactName} {s.phone ? `• ${s.phone}` : ""}
                  </p>
                  {s.email && (
                    <p className="text-[11px] text-slate-400">{s.email}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSupplier(s)}
                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {s.notes && (
                <p className="mt-2 text-[11px] text-slate-500">{s.notes}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Create PO Modal */}
      {poModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="my-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Porosi e Re Furnizimi
              </h3>
              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePo} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Furnitori
                </label>
                <select
                  value={poSupplierId}
                  onChange={(e) => setPoSupplierId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Furnizim Direkt</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Artikujt & Sasia në Njësi Bazë
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPoRows((prev) => [
                        ...prev,
                        {
                          inventoryItemId: inventory[0]?.id || "",
                          qtyUnits: "10",
                        },
                      ])
                    }
                    className="text-xs font-bold text-emerald-700"
                  >
                    + Rresht
                  </button>
                </div>
                {poRows.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <select
                      value={row.inventoryItemId}
                      onChange={(e) =>
                        setPoRows((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, inventoryItemId: e.target.value }
                              : r
                          )
                        )
                      }
                      className="col-span-7 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {inventory.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name} ({it.baseUnit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      value={row.qtyUnits}
                      onChange={(e) =>
                        setPoRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, qtyUnits: e.target.value } : r
                          )
                        )
                      }
                      className="col-span-4 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPoRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex items-center justify-center text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <input
                type="text"
                value={poNote}
                onChange={(e) => setPoNote(e.target.value)}
                placeholder="Shënim për furnitorin..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPoModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white"
                >
                  Krijo Porosinë
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Supplier Modal */}
      {supModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Shto Furnitor të Ri
              </h3>
              <button
                type="button"
                onClick={() => setSupModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSupplier} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Emri i Kompanisë *"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={supContact}
                onChange={(e) => setSupContact(e.target.value)}
                placeholder="Personi i Kontaktit"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                placeholder="Telefoni"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                value={supEmail}
                onChange={(e) => setSupEmail(e.target.value)}
                placeholder="Email"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={supNotes}
                onChange={(e) => setSupNotes(e.target.value)}
                placeholder="Orari i dorëzimit / Shënime"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSupModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white"
                >
                  Ruaj Furnitorin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
