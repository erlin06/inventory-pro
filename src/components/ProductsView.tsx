"use client";

import React, { useMemo, useState } from "react";
import {
  ChefHat,
  Edit3,
  Plus,
  Trash2,
  Wine,
  X,
} from "lucide-react";
import {
  formatMoney,
  inferStationFromCategory,
  unitLabel,
} from "@/lib/format";
import type {
  BusinessSettings,
  InventoryItem,
  PrintStation,
  Product,
  Supplier,
} from "@/lib/types";

interface ProductsViewProps {
  business: BusinessSettings;
  activeLocationId: string;
  products: Product[];
  inventory: InventoryItem[];
  suppliers: Supplier[];
  onRefresh: () => Promise<void>;
  onNotify: (type: "success" | "error", text: string) => void;
}

export default function ProductsView({
  business,
  activeLocationId,
  products,
  inventory,
  suppliers,
  onRefresh,
  onNotify,
}: ProductsViewProps) {
  const cur = business.currency;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [creationMode, setCreationMode] = useState<"recipe" | "retail1to1">(
    "recipe"
  );

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Pjata Kryesore");
  const [station, setStation] = useState<PrintStation>("kitchen");
  const [price, setPrice] = useState("5.00");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [recipeRows, setRecipeRows] = useState<
    Array<{ inventoryItemId: string; qtyRequired: string; wastePct: string }>
  >([]);

  // Retail 1:1 quick fields
  const [rtlInitialStock, setRtlInitialStock] = useState("48");
  const [rtlUnitCost, setRtlUnitCost] = useState("0.70");
  const [rtlReorderPoint, setRtlReorderPoint] = useState("12");
  const [rtlSupplierId, setRtlSupplierId] = useState(suppliers[0]?.id || "");

  const invMap = useMemo(
    () => new Map(inventory.map((i) => [i.id, i])),
    [inventory]
  );

  const liveRecipeCost = useMemo(() => {
    if (creationMode === "retail1to1" && !editingProduct) {
      return Number(rtlUnitCost) || 0;
    }
    let cost = 0;
    for (const r of recipeRows) {
      const inv = invMap.get(r.inventoryItemId);
      if (!inv) continue;
      const q = Number(r.qtyRequired) || 0;
      const w = Number(r.wastePct) || 0;
      cost += q * (1 + w / 100) * inv.unitCost;
    }
    return cost;
  }, [creationMode, editingProduct, rtlUnitCost, recipeRows, invMap]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setCreationMode("recipe");
    setName("");
    setCategory("Pjata Kryesore");
    setStation("kitchen");
    setPrice("6.50");
    setSku("");
    setBarcode("");
    setIsActive(true);
    setRecipeRows(
      inventory[0]
        ? [
            {
              inventoryItemId: inventory[0].id,
              qtyRequired: "1",
              wastePct: "0",
            },
          ]
        : []
    );
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setCreationMode("recipe");
    setName(p.name);
    setCategory(p.category);
    setStation(p.station);
    setPrice(String(p.price));
    setSku(p.sku);
    setBarcode(p.barcode || "");
    setIsActive(p.isActive);
    setRecipeRows(
      p.recipe.map((r) => ({
        inventoryItemId: r.inventoryItemId,
        qtyRequired: String(r.qtyRequired),
        wastePct: String(r.wastePct || 0),
      }))
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: Record<string, unknown> = {
        locationId: activeLocationId,
        name,
        category,
        station,
        price: Number(price),
        sku,
        barcode,
        isActive,
      };

      if (!editingProduct && creationMode === "retail1to1") {
        payload.retail1to1 = {
          initialStock: Number(rtlInitialStock) || 0,
          unitCost: Number(rtlUnitCost) || 0,
          reorderPoint: Number(rtlReorderPoint) || 10,
          supplierId: rtlSupplierId || null,
        };
      } else {
        payload.recipe = recipeRows
          .filter((r) => r.inventoryItemId && Number(r.qtyRequired) > 0)
          .map((r) => ({
            inventoryItemId: r.inventoryItemId,
            qtyRequired: Number(r.qtyRequired),
            wastePct: Number(r.wastePct) || 0,
          }));
      }

      const res = await fetch(
        editingProduct ? `/api/products/${editingProduct.id}` : "/api/products",
        {
          method: editingProduct ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ruajtja e produktit dështoi.");
        return;
      }
      setModalOpen(false);
      await onRefresh();
      onNotify(
        "success",
        editingProduct ? "Produkti u përditësua." : "Produkti u shtua në menu!"
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Fshini ose arkivoni produktin "${p.name}"?`)) return;
    try {
      const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Fshirja dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", data?.message || "Produkti u hoq.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Menuja, Recetat & Stacionet e Printimit (Bar / Kuzhinë)
          </h1>
          <p className="text-xs text-slate-500">
            Çdo produkt drejtohet automatikisht në Printerin e Barit (Pije) ose
            Printerin e Kuzhinës (Ushqim) dhe zbret përbërësit e recetës.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" /> Shto Produkt në Menu
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {products.map((p) => (
          <div
            key={p.id}
            className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm ${
              p.isActive ? "border-slate-200" : "border-slate-200 opacity-55"
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    p.station === "bar"
                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {p.station === "bar" ? (
                    <>
                      <Wine className="h-3 w-3" /> Printeri i Barit
                    </>
                  ) : (
                    <>
                      <ChefHat className="h-3 w-3" /> Printeri i Kuzhinës
                    </>
                  )}
                </span>
                <span className="text-base font-extrabold text-slate-900 tabular-nums">
                  {formatMoney(p.price, cur)}
                </span>
              </div>

              <h3 className="mt-2 text-base font-extrabold text-slate-900">
                {p.name}
              </h3>
              <p className="text-xs text-slate-500">
                {p.category} • SKU: {p.sku}
                {!p.isActive ? " • (Arkivuar)" : ""}
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs">
                <div>
                  <p className="text-[10px] text-slate-400">Kosto Recete</p>
                  <p className="font-bold text-slate-800 tabular-nums">
                    {formatMoney(p.recipeCost || 0, cur)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Fitimi / Marzhi</p>
                  <p className="font-bold text-emerald-700 tabular-nums">
                    {p.marginPct ?? 0}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Në Stok</p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {p.availablePortions ?? "∞"} rac.
                  </p>
                </div>
              </div>

              {p.recipe.length > 0 && (
                <p className="mt-2.5 text-[11px] text-slate-500">
                  Receta:{" "}
                  {p.recipe
                    .map(
                      (r) =>
                        `${r.qtyRequired}${unitLabel(r.baseUnit || "pcs")} ${
                          r.inventoryItemName || ""
                        }`
                    )
                    .join(", ")}
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => openEditModal(p)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" /> Ndrysho
              </button>
              <button
                type="button"
                onClick={() => handleDelete(p)}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" /> Fshi
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="my-auto w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingProduct
                  ? `Ndrysho Produktin — ${editingProduct.name}`
                  : "Shto Produkt të Ri në Menu"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {!editingProduct && (
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setCreationMode("recipe")}
                    className={`rounded-xl py-2 text-xs font-bold ${
                      creationMode === "recipe"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600"
                    }`}
                  >
                    Recetë me Përbërës (Restorant/Bar)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreationMode("retail1to1")}
                    className={`rounded-xl py-2 text-xs font-bold ${
                      creationMode === "retail1to1"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600"
                    }`}
                  >
                    Produkt i Gatshëm 1:1 (Shishe/Kanaçe)
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Emri i Produktit *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setName(val);
                      if (!editingProduct) {
                        setStation(inferStationFromCategory(category, val));
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kategoria *
                  </label>
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setCategory(cat);
                      if (!editingProduct) {
                        setStation(inferStationFromCategory(cat, name));
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Stacioni i Printimit Automatik *
                  </label>
                  <select
                    value={station}
                    onChange={(e) =>
                      setStation(
                        e.target.value === "bar" ? "bar" : "kitchen"
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                  >
                    <option value="kitchen">
                      Printeri i Kuzhinës (Ushqim)
                    </option>
                    <option value="bar">Printeri i Barit (Pije)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Çmimi i Shitjes ({cur}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Gjenerohet automatikisht"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Barkodi (për skaner)
                  </label>
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {!editingProduct && creationMode === "retail1to1" ? (
                <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Stok Fillestar (copë)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={rtlInitialStock}
                      onChange={(e) => setRtlInitialStock(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Kosto Blerjeje ({cur})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={rtlUnitCost}
                      onChange={(e) => setRtlUnitCost(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Pragu Minimal
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={rtlReorderPoint}
                      onChange={(e) => setRtlReorderPoint(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Furnitori i Artikullit
                    </label>
                    <select
                      value={rtlSupplierId}
                      onChange={(e) => setRtlSupplierId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800">
                      Përbërësit e Recetës
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRecipeRows((prev) => [
                          ...prev,
                          {
                            inventoryItemId: inventory[0]?.id || "",
                            qtyRequired: "1",
                            wastePct: "0",
                          },
                        ])
                      }
                      className="text-xs font-bold text-emerald-700 hover:underline"
                    >
                      + Shto Përbërës
                    </button>
                  </div>

                  {recipeRows.map((row, idx) => {
                    const inv = invMap.get(row.inventoryItemId);
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-12 items-center gap-2"
                      >
                        <select
                          value={row.inventoryItemId}
                          onChange={(e) =>
                            setRecipeRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, inventoryItemId: e.target.value }
                                  : r
                              )
                            )
                          }
                          className="col-span-6 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          {inventory.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.name} ({unitLabel(it.baseUnit)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={row.qtyRequired}
                          onChange={(e) =>
                            setRecipeRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, qtyRequired: e.target.value }
                                  : r
                              )
                            )
                          }
                          placeholder={`Sasia (${unitLabel(
                            inv?.baseUnit || "pcs"
                          )})`}
                          className="col-span-3 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={row.wastePct}
                          onChange={(e) =>
                            setRecipeRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, wastePct: e.target.value }
                                  : r
                              )
                            )
                          }
                          placeholder="Firo %"
                          className="col-span-2 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRecipeRows((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="col-span-1 flex justify-center text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {editingProduct && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  Produkt aktiv në Arkën POS
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                <div className="text-xs">
                  <span className="text-slate-500">Kosto e llogaritur: </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatMoney(liveRecipeCost, cur)}
                  </span>{" "}
                  •{" "}
                  <span className="font-bold text-emerald-700 tabular-nums">
                    Fitimi:{" "}
                    {formatMoney((Number(price) || 0) - liveRecipeCost, cur)}
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                  >
                    Anulo
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Ruaj Produktin
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
