"use client";

import React, { useState } from "react";
import {
  AlertOctagon,
  Building2,
  KeyRound,
  Plus,
  Printer,
  QrCode,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { roleLabel } from "@/lib/format";
import type {
  BusinessSettings,
  CurrencyCode,
  LocationBranch,
  SafeUser,
  UserRole,
} from "@/lib/types";

interface StaffSettingsViewProps {
  business: BusinessSettings;
  currentUser: SafeUser;
  users: SafeUser[];
  locations: LocationBranch[];
  onRefresh: () => Promise<void>;
  onNotify: (type: "success" | "error", text: string) => void;
}

export default function StaffSettingsView({
  business,
  currentUser,
  users,
  locations,
  onRefresh,
  onNotify,
}: StaffSettingsViewProps) {
  // Staff account creation state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("waiter");
  const [assignedLocationId, setAssignedLocationId] = useState<string>(
    locations[0]?.id || ""
  );

  // Manager Password Reset Modal for any staff account
  const [pwdTargetUser, setPwdTargetUser] = useState<SafeUser | null>(null);
  const [newStaffPassword, setNewStaffPassword] = useState("");

  // Business, Printer & Modular QR Settings
  const [bizName, setBizName] = useState(business.businessName);
  const [nipt, setNipt] = useState(business.nipt);
  const [currency, setCurrency] = useState<CurrencyCode>(business.currency);
  const [phone, setPhone] = useState(business.phone);
  const [address, setAddress] = useState(business.address);
  const [receiptFooter, setReceiptFooter] = useState(business.receiptFooter);
  const [taxRatePct, setTaxRatePct] = useState(String(business.taxRatePct));
  const [fiscalQrTemplate, setFiscalQrTemplate] = useState(
    business.fiscalQrTemplate || ""
  );
  const [barPrinterName, setBarPrinterName] = useState(
    business.printers.barPrinterName
  );
  const [kitchenPrinterName, setKitchenPrinterName] = useState(
    business.printers.kitchenPrinterName
  );
  const [clientPrinterName, setClientPrinterName] = useState(
    business.printers.clientPrinterName
  );
  const [autoOpenPrintModal, setAutoOpenPrintModal] = useState(
    business.printers.autoOpenPrintModal
  );

  const [clearConfirmText, setClearConfirmText] = useState("");

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          username,
          password,
          role,
          assignedLocationId: role === "manager" ? null : assignedLocationId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Krijimi i llogarisë dështoi.");
        return;
      }
      setAddModalOpen(false);
      setFullName("");
      setUsername("");
      setPassword("");
      await onRefresh();
      onNotify(
        "success",
        `Llogaria "${data.user.fullName}" (${roleLabel(
          data.user.role
        )}) u shtua në drejtorinë e hyrjes!`
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleToggleUserActive = async (u: SafeUser) => {
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Përditësimi dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", "Statusi i llogarisë u ndryshua.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleChangeUserRole = async (u: SafeUser, nextRole: UserRole) => {
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ndryshimi i rolit dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", `Roli i ${u.fullName} u ndryshua në ${roleLabel(nextRole)}.`);
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleDeleteUser = async (u: SafeUser) => {
    if (!window.confirm(`Fshini llogarinë e stafit "${u.fullName}"?`)) return;
    try {
      const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Fshirja dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", "Llogaria e stafit u fshi.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleResetStaffPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdTargetUser) return;
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: pwdTargetUser.id,
          newPassword: newStaffPassword,
          skipCurrentCheck: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ndryshimi i fjalëkalimit dështoi.");
        return;
      }
      setPwdTargetUser(null);
      setNewStaffPassword("");
      onNotify(
        "success",
        `Fjalëkalimi për ${pwdTargetUser.fullName} u përditësua nga Menaxheri.`
      );
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleSaveBusinessSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: bizName,
          nipt,
          currency,
          phone,
          address,
          receiptFooter,
          taxRatePct: Number(taxRatePct) || 0,
          fiscalQrTemplate,
          printers: {
            barPrinterName,
            kitchenPrinterName,
            clientPrinterName,
            autoOpenPrintModal,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ruajtja e cilësimeve dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", data?.message || "Cilësimet u ruajtën!");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleClearDemoData = async () => {
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CLEAR_DEMO_DATA",
          confirmText: clearConfirmText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Pastrimi dështoi.");
        return;
      }
      setClearConfirmText("");
      await onRefresh();
      onNotify("success", data?.message || "Të dhënat demo u pastruan.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Staff Accounts & 3-Role RBAC Management */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Ekskluzive për Menaxherin
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
              Menaxhimi i Stafit, Roleve & Fjalëkalimeve
            </h2>
            <p className="text-xs text-slate-500">
              Të gjitha llogaritë aktive shfaqen automatikisht në shiritin
              majtas të dritares së hyrjes (Menaxher, Kamarier, Arkëtar).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <UserPlus className="h-4 w-4" /> Shto Llogari Stafi
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2 pr-3">Emri i Plotë</th>
                <th className="py-2 pr-3">Username</th>
                <th className="py-2 pr-3">Roli (RBAC)</th>
                <th className="py-2 pr-3">Pika e Caktuar</th>
                <th className="py-2 pr-3">Statusi</th>
                <th className="py-2 text-right">Veprime Menaxheri</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const locName = u.assignedLocationId
                  ? locations.find((l) => l.id === u.assignedLocationId)?.name
                  : "Të gjitha pikat";
                return (
                  <tr key={u.id}>
                    <td className="py-3 pr-3 font-bold text-slate-900">
                      {u.fullName}
                      {u.id === currentUser.id && (
                        <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          Ju
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-600">
                      @{u.username}
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          handleChangeUserRole(u, e.target.value as UserRole)
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
                      >
                        <option value="manager">Menaxher</option>
                        <option value="waiter">Kamarier</option>
                        <option value="cashier">Arkëtar</option>
                      </select>
                    </td>
                    <td className="py-3 pr-3 text-slate-600">{locName}</td>
                    <td className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => handleToggleUserActive(u)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          u.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {u.isActive ? "Aktiv" : "Joaktiv"}
                      </button>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPwdTargetUser(u);
                            setNewStaffPassword("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-100"
                        >
                          <KeyRound className="h-3 w-3" /> Fjalëkalimi
                        </button>
                        {u.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Business Profile, Multi-Station Printers & Modular QR Hook */}
      <form
        onSubmit={handleSaveBusinessSettings}
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3.5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Building2 className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Profili i Biznesit & Fatura e Klientit
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Emri i Biznesit
              </label>
              <input
                type="text"
                required
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                NIPT / NUIS
              </label>
              <input
                type="text"
                value={nipt}
                onChange={(e) => setNipt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Monedha & TVSH (%)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-bold"
                >
                  <option value="EUR">EUR (€)</option>
                  <option value="ALL">ALL (Lekë)</option>
                </select>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(e.target.value)}
                  placeholder="TVSH %"
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-bold"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Telefoni
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Adresa
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Mesazhi në Fund të Faturës
              </label>
              <input
                type="text"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3.5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Printer className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Stacionet e Printerëve & Shablloni QR Fiskal
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Printeri i Barit (Pije)
              </label>
              <input
                type="text"
                value={barPrinterName}
                onChange={(e) => setBarPrinterName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Printeri i Kuzhinës (Ushqim)
              </label>
              <input
                type="text"
                value={kitchenPrinterName}
                onChange={(e) => setKitchenPrinterName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Printeri i Klientit (Fatura Përmbledhëse + QR)
              </label>
              <input
                type="text"
                value={clientPrinterName}
                onChange={(e) => setClientPrinterName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3">
              <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <QrCode className="h-4 w-4 text-emerald-700" />
                URL / Shabllon Modular i Kodit QR (e-Fiskalizimi / NIPT Hook)
              </label>
              <input
                type="text"
                value={fiscalQrTemplate}
                onChange={(e) => setFiscalQrTemplate(e.target.value)}
                placeholder="Lëreni bosh për kodin standard ose p.sh. https://efiskalizimi.../verify?iic={IIC}&tin={NIPT}&prc={TOTAL}"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
              />
              <p className="mt-1 text-[11px] text-slate-600">
                Variabla të gatshme: <code>{"{NIPT}"}</code>,{" "}
                <code>{"{ORDER_NO}"}</code>, <code>{"{IIC}"}</code>,{" "}
                <code>{"{TOTAL}"}</code>, <code>{"{TAX}"}</code>,{" "}
                <code>{"{CURRENCY}"}</code>, <code>{"{TIMESTAMP}"}</code>.
              </p>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={autoOpenPrintModal}
                onChange={(e) => setAutoOpenPrintModal(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              Hap automatikisht dritaren e printimit pas çdo porosie
            </label>

            <div className="pt-2">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Save className="h-4 w-4" />
                Ruaj Konfigurimet e Biznesit, Printerëve & QR
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Clean Demo Data Section */}
      <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-rose-900">
              <AlertOctagon className="h-4 w-4" />
              Nisje e Pastër në Prodhim (Pastro të Dhënat Demo)
            </h3>
            <p className="mt-0.5 text-xs text-rose-800">
              Fshin produktet, stokun, porositë dhe eventet demo, duke ruajtur
              profilin e biznesit dhe llogaritë e stafit.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={clearConfirmText}
              onChange={(e) => setClearConfirmText(e.target.value)}
              placeholder='Shkruaj "PASTRO"'
              className="w-36 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-bold"
            />
            <button
              type="button"
              disabled={clearConfirmText !== "PASTRO"}
              onClick={handleClearDemoData}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40"
            >
              Pastro Tani
            </button>
          </div>
        </div>
      </section>

      {/* Create Staff Account Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Regjistro Llogari të Re Stafi
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Roli në Sistem *
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                >
                  <option value="waiter">Kamarier (Waiter)</option>
                  <option value="cashier">Arkëtar (Cashier)</option>
                  <option value="manager">Menaxher (Manager)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Emri i Plotë (shfaqet te lista e hyrjes & faturat) *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="p.sh. Kamarier 4 — Alban"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="p.sh. kamarier4"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Kodi PIN Numerik (ose Fjalëkalimi) *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="p.sh. 4 shifra (1234, 2580...)"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {role !== "manager" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Pika e Caktuar
                  </label>
                  <select
                    value={assignedLocationId}
                    onChange={(e) => setAssignedLocationId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4" /> Krijo Llogarinë
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manager Reset Any User Password / PIN Modal */}
      {pwdTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Ndrysho PIN / Fjalëkalimin — {pwdTargetUser.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setPwdTargetUser(null)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleResetStaffPassword} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Kodi i Ri PIN për @{pwdTargetUser.username}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  placeholder="Shkruani PIN-in e ri (min. 4 shifra)..."
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdTargetUser(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
                >
                  Anulo
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white"
                >
                  Përditëso Fjalëkalimin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
