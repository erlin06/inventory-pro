"use client";

import React, { useMemo, useState } from "react";
import {
  ClipboardCheck,
  Edit3,
  Flame,
  History,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  formatDateTime,
  formatMoney,
  formatQty,
  unitLabel,
} from "@/lib/format";
import type {
  BaseUnit,
  BusinessSettings,
  InventoryItem,
  LedgerEntry,
  SafeUser,
  Supplier,
} from "@/lib/types";

interface InventoryViewProps {
  business: BusinessSettings;
  currentUser: SafeUser;
  activeLocationId: string;
  inventory: InventoryItem[];
  ledger: LedgerEntry[];
  suppliers: Supplier[];
  onRefresh: () => Promise<void>;
  onNotify: (type: "success" | "error", text: string) => void;
}

const LEDGER_LABELS: Record<
  LedgerEntry["type"],
  { label: string; badgeClass: string }
> = {
  SALE: { label: "SHITJE", badgeClass: "bg-blue-50 text-blue-700" },
  RESTOCK: { label: "FURNIZIM", badgeClass: "bg-emerald-50 text-emerald-700" },
  WASTE: { label: "FIRO", badgeClass: "bg-amber-50 text-amber-800" },
  VOID: { label: "ANULIM", badgeClass: "bg-purple-50 text-purple-700" },
  AUDIT: { label: "INVENTAR", badgeClass: "bg-slate-100 text-slate-800" },
};

export default function InventoryView({
  business,
  currentUser,
  activeLocationId,
  inventory,
  ledger,
  suppliers,
  onRefresh,
  onNotify,
}: InventoryViewProps) {
  const isManager = currentUser.role === "manager";
  const cur = business.currency;

  const [subTab, setSubTab] = useState<"stock" | "ledger">("stock");
  const [search, setSearch] = useState("");
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  // Add / Edit Stock Item Modal (Manager-only)
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("Kuzhinë");
  const [baseUnit, setBaseUnit] = useState<BaseUnit>("pcs");
  const [onHand, setOnHand] = useState("0");
  const [reorderPoint, setReorderPoint] = useState("10");
  const [parLevel, setParLevel] = useState("30");
  const [unitCost, setUnitCost] = useState("0.5");
  const [packSize, setPackSize] = useState("1");
  const [packName, setPackName] = useState("Njësi");
  const [supplierId, setSupplierId] = useState("");

  // Waste / Physical Audit Modal
  const [adjustTarget, setAdjustTarget] = useState<{
    item: InventoryItem;
    mode: "WASTE" | "AUDIT";
  } | null>(null);
  const [adjustVal, setAdjustVal] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((i) => {
      if (onlyLowStock && i.onHand > i.reorderPoint) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
      );
    });
  }, [inventory, search, onlyLowStock]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName("");
    setSku("");
    setCategory("Përbërës");
    setBaseUnit("pcs");
    setOnHand("20");
    setReorderPoint("10");
    setParLevel("40");
    setUnitCost("0.5");
    setPackSize("1");
    setPackName("Copë");
    setSupplierId(suppliers[0]?.id || "");
    setItemModalOpen(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setName(item.name);
    setSku(item.sku);
    setCategory(item.category);
    setBaseUnit(item.baseUnit);
    setOnHand(String(item.onHand));
    setReorderPoint(String(item.reorderPoint));
    setParLevel(String(item.parLevel));
    setUnitCost(String(item.unitCost));
    setPackSize(String(item.packSize));
    setPackName(item.packName);
    setSupplierId(item.supplierId || "");
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        locationId: activeLocationId,
        name,
        sku,
        category,
        baseUnit,
        onHand: Number(onHand) || 0,
        reorderPoint: Number(reorderPoint) || 0,
        parLevel: Number(parLevel) || 0,
        unitCost: Number(unitCost) || 0,
        packSize: Number(packSize) || 1,
        packName,
        supplierId: supplierId || null,
      };
      const res = await fetch(
        editingItem ? `/api/inventory/${editingItem.id}` : "/api/inventory",
        {
          method: editingItem ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ruajtja dështoi.");
        return;
      }
      setItemModalOpen(false);
      await onRefresh();
      onNotify(
        "success",
        editingItem
          ? "Artikulli i stokut u përditësua."
          : "Artikulli i ri u shtua në stok."
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleDeleteItem = async (item: InventoryItem) => {
    if (
      !window.confirm(
        `Fshini artikullin "${item.name}" nga stoku përfundimisht?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/inventory/${item.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Fshirja dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", "Artikulli u fshi nga stoku.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    try {
      const isAudit = adjustTarget.mode === "AUDIT";
      const res = await fetch(
        `/api/inventory/${adjustTarget.item.id}/adjust`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: isAudit ? "SET_EXACT" : "DELTA",
            type: isAudit ? "AUDIT" : "WASTE",
            value: Number(adjustVal),
            note: adjustNote,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Rregullimi dështoi.");
        return;
      }
      setAdjustTarget(null);
      setAdjustVal("");
      setAdjustNote("");
      await onRefresh();
      onNotify("success", "Gjendja e stokut u përditësua.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("stock")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
              subTab === "stock"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Package className="h-3.5 w-3.5" /> Stoku ({inventory.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("ledger")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
              subTab === "ledger"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <History className="h-3.5 w-3.5" /> Historia ({ledger.length})
          </button>
        </div>

        {isManager && subTab === "stock" && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" /> Shto Artikull Stoku
          </button>
        )}
      </div>

      {subTab === "stock" ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kërko përbërës, SKU ose kategori..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-10 text-sm outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={onlyLowStock}
                onChange={(e) => setOnlyLowStock(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              Vetëm me stok të ulët
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Artikulli</th>
                  <th className="py-2 pr-3">Kategoria</th>
                  <th className="py-2 pr-3 text-right">Në Gjendje</th>
                  <th className="py-2 pr-3 text-right">Pragu Min.</th>
                  <th className="py-2 pr-3 text-right">Kosto/Njësi</th>
                  <th className="py-2 pr-3">Furnitori</th>
                  <th className="py-2 text-right">Veprime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const isLow = item.onHand <= item.reorderPoint;
                  return (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="font-bold text-slate-900">{item.name}</p>
                        <p className="font-mono text-[10px] text-slate-400">
                          {item.sku}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-slate-600">
                        {item.category}
                      </td>
                      <td className="py-3 pr-3 text-right font-extrabold tabular-nums">
                        <span
                          className={`rounded-full px-2.5 py-0.5 ${
                            isLow
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {formatQty(item.onHand, item.baseUnit)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right text-slate-500 tabular-nums">
                        {formatQty(item.reorderPoint, item.baseUnit)}
                      </td>
                      <td className="py-3 pr-3 text-right text-slate-700 tabular-nums">
                        {formatMoney(item.unitCost, cur, 4)} /{" "}
                        {unitLabel(item.baseUnit)}
                      </td>
                      <td className="py-3 pr-3 text-slate-600">
                        {item.supplierName || "—"}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustTarget({ item, mode: "WASTE" });
                              setAdjustVal("");
                              setAdjustNote("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                          >
                            <Flame className="h-3 w-3" /> Firo
                          </button>

                          {isManager && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustTarget({ item, mode: "AUDIT" });
                                  setAdjustVal(String(item.onHand));
                                  setAdjustNote("Numërim fizik");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                              >
                                <ClipboardCheck className="h-3 w-3" /> Inventar
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item)}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2 pr-3">Data</th>
                <th className="py-2 pr-3">Artikulli</th>
                <th className="py-2 pr-3">Tipi</th>
                <th className="py-2 pr-3 text-right">Lëvizja</th>
                <th className="py-2 pr-3 text-right">Gjendja Pas</th>
                <th className="py-2 pr-3">Shënim</th>
                <th className="py-2">Stafi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.map((l) => {
                const meta = LEDGER_LABELS[l.type];
                return (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">
                      {l.inventoryItemName}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-extrabold tabular-nums ${
                        l.qtyDelta >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {l.qtyDelta > 0 ? "+" : ""}
                      {formatQty(l.qtyDelta, l.baseUnit)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                      {formatQty(l.balanceAfter, l.baseUnit)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{l.note}</td>
                    <td className="py-2.5 text-slate-600">{l.createdByName}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Manager Create/Edit Stock Modal */}
      {isManager && itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="my-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingItem
                  ? "Ndrysho Artikullin e Stokut"
                  : "Shto Artikull të Ri në Stok"}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Emri i Përbërësit / Artikullit *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kategoria
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Njësia Bazë
                  </label>
                  <select
                    value={baseUnit}
                    onChange={(e) => setBaseUnit(e.target.value as BaseUnit)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  >
                    <option value="pcs">Copë (pcs)</option>
                    <option value="g">Gram (g)</option>
                    <option value="ml">Mililitër (ml)</option>
                  </select>
                </div>
                {!editingItem && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Gjendja Fillestare
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={onHand}
                      onChange={(e) => setOnHand(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Pragu Minimal
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={reorderPoint}
                    onChange={(e) => setReorderPoint(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Niveli Optimal (Par)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={parLevel}
                    onChange={(e) => setParLevel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kosto për Njësi Bazë ({cur})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Emri Paketimit (p.sh. Arka 24)
                  </label>
                  <input
                    type="text"
                    value={packName}
                    onChange={(e) => setPackName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Njësi në Paketim
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={packSize}
                    onChange={(e) => setPackSize(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Furnitori
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">— Pa furnitor specifik —</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Ruaj Artikullin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Waste / Physical Inventory Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {adjustTarget.mode === "AUDIT"
                  ? `Inventar Fizik — ${adjustTarget.item.name}`
                  : `Regjistro Firo — ${adjustTarget.item.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {adjustTarget.mode === "AUDIT"
                    ? `Gjendja e Re Fizike në ${unitLabel(
                        adjustTarget.item.baseUnit
                      )}`
                    : `Sasia e Humbur në ${unitLabel(
                        adjustTarget.item.baseUnit
                      )}`}
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  required
                  value={adjustVal}
                  onChange={(e) => setAdjustVal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Shënim / Arsye
                </label>
                <input
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Konfirmo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
