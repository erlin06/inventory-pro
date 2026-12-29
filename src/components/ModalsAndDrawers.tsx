"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  Copy,
  KeyRound,
  MapPin,
  Send,
  Share2,
  Smartphone,
  X,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";
import type {
  AlertSettings,
  LocationType,
  StockAlert,
} from "@/lib/types";

function AlertSettingsForm({
  alertSettings,
  onRefresh,
  onNotify,
}: {
  alertSettings: AlertSettings;
  onRefresh: () => Promise<void>;
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  const [enableInApp, setEnableInApp] = useState(alertSettings.enableInApp);
  const [webhookUrl, setWebhookUrl] = useState(alertSettings.webhookUrl);
  const [email, setEmail] = useState(alertSettings.notificationEmail);

  const handleSaveAlertSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enableInApp,
          webhookUrl,
          notificationEmail: email,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ruajtja dështoi.");
        return;
      }
      await onRefresh();
      onNotify("success", "Cilësimet e sinjalizimeve u ruajtën.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  const handleTestWebhook = async () => {
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TEST_ALERT" }),
      });
      const data = await res.json();
      onNotify(res.ok ? "success" : "error", data?.message || "Test u krye.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <form
      onSubmit={handleSaveAlertSettings}
      className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4"
    >
      <h4 className="text-xs font-extrabold uppercase text-slate-700">
        Konfigurimi i Njoftimeve
      </h4>
      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={enableInApp}
          onChange={(e) => setEnableInApp(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-emerald-600"
        />
        Aktivizo sinjalizimet brenda aplikacionit
      </label>
      <div>
        <label className="mb-1 block text-[11px] font-bold text-slate-600">
          Webhook URL (Slack / Discord / Telegram Bot)
        </label>
        <input
          type="text"
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
          placeholder="https://hooks..."
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11px] font-bold text-slate-600">
          Email Njoftimi
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="menaxheri@biznesi.al"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
        />
      </div>
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="flex-1 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white"
        >
          Ruaj
        </button>
        <button
          type="button"
          onClick={handleTestWebhook}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
        >
          <Send className="h-3 w-3" /> Testo
        </button>
      </div>
    </form>
  );
}

export function AlertsDrawer({
  open,
  onClose,
  isManager,
  alerts,
  alertSettings,
  onRefresh,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  isManager: boolean;
  alerts: StockAlert[];
  alertSettings: AlertSettings;
  onRefresh: () => Promise<void>;
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  if (!open) return null;

  const openAlerts = alerts.filter((a) => a.status === "OPEN");

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-amber-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Sinjalizimet e Stokut ({openAlerts.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {openAlerts.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
              Të gjithë përbërësit janë mbi pragun minimal të stokut.
            </div>
          ) : (
            openAlerts.map((a) => (
              <div
                key={a.id}
                className={`rounded-2xl border p-3.5 ${
                  a.severity === "CRITICAL"
                    ? "border-rose-200 bg-rose-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-900">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    {a.inventoryItemName}
                  </span>
                  <span className="text-[10px] font-bold uppercase text-amber-900">
                    {a.severity === "CRITICAL" ? "KRITIK" : "I ULËT"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-700">{a.message}</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {formatDateTime(a.createdAt)}
                </p>
              </div>
            ))
          )}

          {isManager && (
            <AlertSettingsForm
              key={`${alertSettings.enableInApp}-${alertSettings.webhookUrl}-${alertSettings.notificationEmail}`}
              alertSettings={alertSettings}
              onRefresh={onRefresh}
              onNotify={onNotify}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function ShareInstallModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const url =
    typeof window !== "undefined" ? window.location.origin : "";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `InventoryPro POS & Inventar: ${url}`
  )}`;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Ndaj & Instalo në Telefon (PWA)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs text-slate-600">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <input
              type="text"
              readOnly
              value={url}
              className="flex-1 bg-transparent font-mono text-xs text-slate-800 outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Kopjuar
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Kopjo
                </>
              )}
            </button>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Share2 className="h-4 w-4" />
            Dërgo Linkun në WhatsApp Stafit
          </a>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <p className="font-bold text-slate-900">
              Si ta instaloni si Aplikacion në Telefon:
            </p>
            <p>
              • <strong>iPhone (Safari):</strong> Shtypni ikonën{" "}
              <em>Share</em> poshtë dhe zgjidhni{" "}
              <strong>Add to Home Screen</strong>.
            </p>
            <p>
              • <strong>Android (Chrome):</strong> Shtypni menunë{" "}
              <em>⋮</em> lart dhe zgjidhni <strong>Install App</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AddLocationModal({
  open,
  onClose,
  onCreated,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (newLocationId: string) => Promise<void>;
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [type, setType] = useState<LocationType>("restaurant");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, address, type }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Krijimi i pikës dështoi.");
        return;
      }
      setName("");
      setAddress("");
      onClose();
      await onCreated(data.location.id);
      onNotify("success", `Pika "${data.location.name}" u krijua!`);
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Shto Pikë / Degë të Re
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Emri i Pikës (p.sh. Restorant Durrës) *"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Adresa"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as LocationType)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
          >
            <option value="restaurant">Restorant / Bar / Kafe</option>
            <option value="hybrid">Restorant & Market (Hibrid)</option>
            <option value="retail">Market / Shitje me Pakicë</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
            >
              Anulo
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white"
            >
              Krijo Pikën
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ManagerOwnPasswordModal({
  open,
  onClose,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data?.error || "Ndryshimi dështoi.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      onClose();
      onNotify("success", "Fjalëkalimi juaj u ndryshua me sukses.");
    } catch {
      onNotify("error", "Gabim rrjeti.");
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Ndrysho Fjalëkalimin (Menaxher)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Fjalëkalimi aktual"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={4}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Fjalëkalimi i ri (min. 4 karaktere)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
            >
              Anulo
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white"
            >
              Ruaj
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
