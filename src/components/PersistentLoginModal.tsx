"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Delete,
  Keyboard,
  Lock,
  RotateCcw,
  ShieldCheck,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { roleLabel } from "@/lib/format";
import type {
  BusinessSettings,
  PublicUserDirectoryItem,
  SafeUser,
  UserRole,
} from "@/lib/types";
import type { LauncherDestination } from "./MainLauncher";

interface PersistentLoginModalProps {
  open: boolean;
  business: BusinessSettings;
  userDirectory: PublicUserDirectoryItem[];
  showDefaultLoginHint: boolean;
  destination: LauncherDestination;
  requireManagerOnly?: boolean;
  onLoginSuccess: (
    user: SafeUser,
    destination: LauncherDestination
  ) => Promise<void> | void;
  onCancelToLauncher: () => void;
}

const ROLE_GROUPS: Array<{
  role: UserRole;
  title: string;
  activeClass: string;
  badgeClass: string;
}> = [
  {
    role: "manager",
    title: "Menaxher",
    activeClass: "border-slate-900 bg-slate-900 text-white shadow-sm",
    badgeClass: "bg-slate-900 text-white",
  },
  {
    role: "waiter",
    title: "Kamarier",
    activeClass: "border-emerald-600 bg-emerald-600 text-white shadow-sm",
    badgeClass: "bg-emerald-600 text-white",
  },
  {
    role: "cashier",
    title: "Arkëtar",
    activeClass: "border-amber-600 bg-amber-600 text-white shadow-sm",
    badgeClass: "bg-amber-600 text-white",
  },
];

function RoleIcon({ role }: { role: UserRole }) {
  if (role === "manager") return <ShieldCheck className="h-4 w-4" />;
  if (role === "waiter") return <UtensilsCrossed className="h-4 w-4" />;
  return <Wallet className="h-4 w-4" />;
}

const DESTINATION_LABELS: Record<LauncherDestination, string> = {
  sales: "SHITJE — Plani i Tavolinave",
  settings: "KONFIGURIME — Vetëm Menaxher",
  reports: "RAPORTE — Ditore & Mujore",
};

export default function PersistentLoginModal({
  open,
  business,
  userDirectory,
  showDefaultLoginHint,
  destination,
  requireManagerOnly = false,
  onLoginSuccess,
  onCancelToLauncher,
}: PersistentLoginModalProps) {
  const defaultAccount = useMemo(() => {
    if (requireManagerOnly) {
      return (
        userDirectory.find((u) => u.role === "manager") ||
        userDirectory[0] ||
        null
      );
    }
    return (
      userDirectory.find((u) => u.role === "waiter") ||
      userDirectory[0] ||
      null
    );
  }, [userDirectory, requireManagerOnly]);

  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [pin, setPin] = useState<string>("");
  const [manualTextMode, setManualTextMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedAccount = useMemo(() => {
    const explicit = userDirectory.find((u) => u.id === selectedUserId);
    if (explicit) {
      if (requireManagerOnly && explicit.role !== "manager") {
        return defaultAccount;
      }
      return explicit;
    }
    return defaultAccount;
  }, [userDirectory, selectedUserId, requireManagerOnly, defaultAccount]);

  const groupedUsers = useMemo(() => {
    return ROLE_GROUPS.map((group) => ({
      ...group,
      users: userDirectory.filter((u) => u.role === group.role),
    }));
  }, [userDirectory]);

  const handleSelectAccount = (account: PublicUserDirectoryItem) => {
    if (requireManagerOnly && account.role !== "manager") {
      setError("Moduli KONFIGURIME lejohet vetëm për rolin Menaxher.");
      return;
    }
    setSelectedUserId(account.id);
    setPin("");
    setError(null);
  };

  const handleSubmitLogin = useCallback(async () => {
    if (!selectedAccount) {
      setError("Zgjidhni një përdorues nga lista majtas.");
      return;
    }
    if (!pin) {
      setError("Vendosni kodin PIN në tastierë.");
      return;
    }
    if (requireManagerOnly && selectedAccount.role !== "manager") {
      setError("Ky seksion kërkon identifikim si Menaxher.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: selectedAccount.username,
          password: pin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Kodi PIN nuk është i saktë.");
        setPin("");
        setLoading(false);
        return;
      }
      setPin("");
      setLoading(false);
      await onLoginSuccess(data.user, destination);
    } catch {
      setError("Gabim lidhjeje me serverin. Provoni përsëri.");
      setLoading(false);
    }
  }, [
    selectedAccount,
    pin,
    requireManagerOnly,
    onLoginSuccess,
    destination,
  ]);

  const handleDigitPress = useCallback((digit: string) => {
    setError(null);
    setPin((prev) => (prev.length < 16 ? prev + digit : prev));
  }, []);

  const handleBackspace = useCallback(() => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, []);

  const handleCancelOrClear = useCallback(() => {
    if (pin.length > 0) {
      setPin("");
      setError(null);
    } else {
      setError(null);
      onCancelToLauncher();
    }
  }, [pin.length, onCancelToLauncher]);

  // Support physical numeric keypad / Enter / Backspace / Escape seamlessly
  useEffect(() => {
    if (!open || manualTextMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        handleDigitPress(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (pin.length > 0 && !loading) {
          void handleSubmitLogin();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleCancelOrClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    open,
    manualTextMode,
    pin.length,
    loading,
    handleDigitPress,
    handleBackspace,
    handleSubmitLogin,
    handleCancelOrClear,
  ]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-md sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-login-modal-title"
    >
      <div className="my-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Modal Strip */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Lock className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2
                id="pin-login-modal-title"
                className="text-sm font-extrabold text-slate-900"
              >
                {business.businessName} — Identifikim i Shpejtë
              </h2>
              <p className="text-[11px] font-semibold text-slate-500">
                Destinacioni: {DESTINATION_LABELS[destination]}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="pin-login-close-btn"
            onClick={() => {
              setPin("");
              setError(null);
              onCancelToLauncher();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
            Menuja Kryesore
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* LEFT SIDEBAR: Role-Grouped Large Touch Staff Buttons */}
          <aside className="border-b border-slate-200 bg-slate-50/60 p-4 sm:p-5 md:col-span-6 md:border-r md:border-b-0">
            <div className="max-h-[40vh] space-y-4 overflow-y-auto pr-1 md:max-h-[520px]">
              {groupedUsers.map((group) => {
                const disabledGroup =
                  requireManagerOnly && group.role !== "manager";
                return (
                  <div key={group.role} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-lg ${group.badgeClass}`}
                        >
                          <RoleIcon role={group.role} />
                        </span>
                        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                          {group.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                        {group.users.length}
                      </span>
                    </div>

                    {group.users.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-400">
                        Nuk ka {group.title.toLowerCase()} aktiv
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {group.users.map((u) => {
                          const isSelected = selectedAccount?.id === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              disabled={disabledGroup}
                              onClick={() => handleSelectAccount(u)}
                              className={`flex min-h-[54px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                                disabledGroup
                                  ? "cursor-not-allowed border-slate-200 bg-slate-100/70 text-slate-400 opacity-50"
                                  : isSelected
                                  ? group.activeClass
                                  : "border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50"
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate text-sm font-extrabold">
                                  {u.fullName}
                                </p>
                                <p
                                  className={`truncate font-mono text-[11px] ${
                                    isSelected && !disabledGroup
                                      ? "text-white/80"
                                      : "text-slate-500"
                                  }`}
                                >
                                  @{u.username}
                                  {u.assignedLocationName
                                    ? ` • ${u.assignedLocationName}`
                                    : ""}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isSelected && !disabledGroup
                                    ? "bg-white/20 text-white"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {roleLabel(u.role)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* RIGHT PANEL: Read-Only Username + Masked PIN Dots + 0-9 Touch Keypad */}
          <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-6">
            <div className="space-y-4">
              {/* Read-only Përdoruesi Display */}
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Përdoruesi
                </label>
                <div className="flex min-h-[52px] items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                  {selectedAccount ? (
                    <>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900">
                          {selectedAccount.fullName}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          @{selectedAccount.username}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-bold ${
                          selectedAccount.role === "manager"
                            ? "bg-slate-900 text-white"
                            : selectedAccount.role === "waiter"
                            ? "bg-emerald-600 text-white"
                            : "bg-amber-600 text-white"
                        }`}
                      >
                        {roleLabel(selectedAccount.role)}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm text-slate-400">
                      Zgjidhni përdoruesin majtas...
                    </span>
                  )}
                </div>
              </div>

              {/* Masked Fjalëkalimi (PIN) Dot Indicator */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Fjalëkalimi (PIN)
                  </label>
                  <button
                    type="button"
                    onClick={() => setManualTextMode((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                    title="Shkruaj me tastierë nëse fjalëkalimi ka shkronja"
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                    {manualTextMode ? "Tastiera PIN" : "Tastierë"}
                  </button>
                </div>

                {manualTextMode ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSubmitLogin();
                    }}
                  >
                    <input
                      type="password"
                      autoFocus
                      value={pin}
                      onChange={(e) => {
                        setError(null);
                        setPin(e.target.value);
                      }}
                      placeholder="Shkruani fjalëkalimin..."
                      className="min-h-[54px] w-full rounded-2xl border-2 border-slate-300 bg-white px-4 text-center text-lg font-bold tracking-widest text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </form>
                ) : (
                  <div className="flex min-h-[56px] items-center justify-between rounded-2xl border-2 border-slate-200 bg-slate-50/80 px-4">
                    <div className="flex flex-1 items-center justify-center gap-3 py-2">
                      {pin.length === 0 ? (
                        <>
                          {[0, 1, 2, 3].map((idx) => (
                            <span
                              key={idx}
                              className="h-3.5 w-3.5 rounded-full border-2 border-slate-300 bg-transparent"
                            />
                          ))}
                        </>
                      ) : (
                        Array.from({ length: Math.min(pin.length, 10) }).map(
                          (_, idx) => (
                            <span
                              key={idx}
                              className="h-4 w-4 rounded-full bg-slate-900 transition-transform"
                            />
                          )
                        )
                      )}
                    </div>

                    {pin.length > 0 && (
                      <button
                        type="button"
                        onClick={handleBackspace}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                        title="Fshi shifrën e fundit"
                      >
                        <Delete className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-center text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}

              {/* Large Responsive 0-9 Numeric Touch Keypad */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    id={`pin-key-${digit}`}
                    disabled={loading}
                    onClick={() => handleDigitPress(digit)}
                    className="flex min-h-[60px] items-center justify-center rounded-2xl border border-slate-200 bg-white text-2xl font-extrabold text-slate-900 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.96] active:bg-slate-100 tabular-nums"
                  >
                    {digit}
                  </button>
                ))}

                {/* Bottom-Left: Cancel / Clear Button */}
                <button
                  type="button"
                  id="pin-key-clear"
                  disabled={loading}
                  onClick={handleCancelOrClear}
                  className="flex min-h-[60px] flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 active:scale-[0.96]"
                >
                  <RotateCcw className="h-5 w-5" />
                  <span className="mt-0.5 text-[11px] font-extrabold uppercase">
                    {pin.length > 0 ? "Pastro" : "Anulo"}
                  </span>
                </button>

                {/* Bottom-Center: 0 */}
                <button
                  type="button"
                  id="pin-key-0"
                  disabled={loading}
                  onClick={() => handleDigitPress("0")}
                  className="flex min-h-[60px] items-center justify-center rounded-2xl border border-slate-200 bg-white text-2xl font-extrabold text-slate-900 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.96] active:bg-slate-100 tabular-nums"
                >
                  0
                </button>

                {/* Bottom-Right: Green Confirm Button */}
                <button
                  type="button"
                  id="pin-key-confirm"
                  disabled={loading || pin.length === 0}
                  onClick={() => void handleSubmitLogin()}
                  className="flex min-h-[60px] flex-col items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.96] disabled:opacity-45"
                >
                  <Check className="h-6 w-6 stroke-[2.75]" />
                  <span className="mt-0.5 text-[11px] font-extrabold uppercase">
                    {loading ? "..." : "Konfirmo"}
                  </span>
                </button>
              </div>
            </div>

            {showDefaultLoginHint && (
              <p className="mt-4 text-center text-[11px] font-medium text-slate-400">
                PIN Fillestar: <strong className="text-slate-600">0000</strong>{" "}
                (Menaxher) • <strong className="text-slate-600">1234</strong>{" "}
                (Kamarier / Arkëtar)
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
