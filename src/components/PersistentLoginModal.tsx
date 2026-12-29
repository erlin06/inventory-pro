"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Share2,
  ShieldCheck,
  Store,
  UserCheck,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { roleLabel } from "@/lib/format";
import type {
  BusinessSettings,
  PublicUserDirectoryItem,
  UserRole,
} from "@/lib/types";

interface PersistentLoginModalProps {
  business: BusinessSettings;
  userDirectory: PublicUserDirectoryItem[];
  showDefaultLoginHint: boolean;
  dbEngine: string;
  onLoginSuccess: () => Promise<void> | void;
  onOpenShareModal: () => void;
}

const ROLE_GROUPS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  badgeClass: string;
  activeRingClass: string;
}> = [
  {
    role: "manager",
    title: "Menaxher",
    subtitle: "Kontroll i plotë & staf",
    badgeClass: "bg-slate-900 text-white",
    activeRingClass: "border-slate-900 bg-slate-900/5 ring-2 ring-slate-900/15",
  },
  {
    role: "waiter",
    title: "Kamarier",
    subtitle: "Tavolina, Bar & Kuzhinë",
    badgeClass: "bg-emerald-600 text-white",
    activeRingClass:
      "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20",
  },
  {
    role: "cashier",
    title: "Arkëtar",
    subtitle: "Arkë, Fatura & Z-Raport",
    badgeClass: "bg-amber-600 text-white",
    activeRingClass: "border-amber-600 bg-amber-50/70 ring-2 ring-amber-600/20",
  },
];

function RoleGroupIcon({ role }: { role: UserRole }) {
  if (role === "manager") return <ShieldCheck className="h-4 w-4" />;
  if (role === "waiter") return <UtensilsCrossed className="h-4 w-4" />;
  return <Wallet className="h-4 w-4" />;
}

export default function PersistentLoginModal({
  business,
  userDirectory,
  showDefaultLoginHint,
  dbEngine,
  onLoginSuccess,
  onOpenShareModal,
}: PersistentLoginModalProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>(
    userDirectory[0]?.id || ""
  );
  const [username, setUsername] = useState<string | null>(
    userDirectory[0]?.username ?? null
  );
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveUsername = username ?? userDirectory[0]?.username ?? "";

  const groupedUsers = useMemo(() => {
    return ROLE_GROUPS.map((group) => ({
      ...group,
      users: userDirectory.filter((u) => u.role === group.role),
    }));
  }, [userDirectory]);

  const selectedAccount = useMemo(
    () =>
      userDirectory.find((u) => u.id === selectedUserId) ||
      userDirectory.find(
        (u) =>
          u.username.toLowerCase() === effectiveUsername.trim().toLowerCase()
      ) ||
      userDirectory[0] ||
      null,
    [userDirectory, selectedUserId, effectiveUsername]
  );

  const handleSelectAccount = (account: PublicUserDirectoryItem) => {
    setSelectedUserId(account.id);
    setUsername(account.username);
    setPassword("");
    setError(null);
    setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 30);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: effectiveUsername.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Hyrja dështoi. Kontrolloni fjalëkalimin.");
        setLoading(false);
        return;
      }
      setPassword("");
      await onLoginSuccess();
    } catch {
      setError("Gabim lidhjeje me serverin. Provoni përsëri.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-md sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="persistent-login-title"
    >
      <div className="my-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* LEFT SIDEBAR: Dynamic User Directory Grouped by Role */}
          <aside className="border-b border-slate-200 bg-slate-50/90 p-4 sm:p-5 md:col-span-5 md:border-r md:border-b-0">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
                  <Store className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Drejtoria e Stafit
                  </p>
                  <h2 className="text-sm font-bold text-slate-900">
                    Zgjidh Llogarinë sipas Rolit
                  </h2>
                </div>
              </div>
              <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
                {userDirectory.length} aktivë
              </span>
            </div>

            <div className="max-h-[42vh] space-y-4 overflow-y-auto pr-1 md:max-h-[500px]">
              {groupedUsers.map((group) => (
                <div key={group.role} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-md ${group.badgeClass}`}
                      >
                        <RoleGroupIcon role={group.role} />
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-800">
                        {group.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">
                      {group.users.length}{" "}
                      {group.users.length === 1 ? "llogari" : "llogari"}
                    </span>
                  </div>

                  {group.users.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-3 py-2 text-xs text-slate-400">
                      Nuk ka {group.title.toLowerCase()} të regjistruar
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {group.users.map((u) => {
                        const isSelected = selectedAccount?.id === u.id;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => handleSelectAccount(u)}
                            className={`group flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                              isSelected
                                ? group.activeRingClass
                                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {u.fullName}
                                </p>
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                                <span className="font-mono text-slate-600">
                                  @{u.username}
                                </span>
                                {u.assignedLocationName && (
                                  <span className="inline-flex items-center gap-0.5 truncate">
                                    <MapPin className="h-3 w-3 shrink-0" />
                                    <span className="truncate">
                                      {u.assignedLocationName}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                            {isSelected && (
                              <CheckCircle2 className="ml-2 h-4 w-4 shrink-0 text-emerald-600" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </aside>

          {/* RIGHT PANE: Persistent Login Authentication Form */}
          <div className="flex flex-col justify-between p-5 sm:p-7 md:col-span-7">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                    <Lock className="h-3.5 w-3.5" />
                    Identifikim i Detyrueshëm POS
                  </div>
                  <h1
                    id="persistent-login-title"
                    className="mt-2.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
                  >
                    {business.businessName || "InventoryPro"}
                  </h1>
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                    Zgjidhni përdoruesin tuaj nga lista majtas dhe vendosni
                    fjalëkalimin për të hapur sistemin.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenShareModal}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  title="Ndaj ose Instalo në Telefon"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Instalo</span>
                </button>
              </div>

              {selectedAccount && (
                <div className="mt-5 flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white font-bold">
                      <UserCheck className="h-5 w-5 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {selectedAccount.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Roli:{" "}
                        <span className="font-semibold text-slate-800">
                          {roleLabel(selectedAccount.role)}
                        </span>{" "}
                        • @{selectedAccount.username}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                      selectedAccount.role === "manager"
                        ? "bg-slate-900 text-white"
                        : selectedAccount.role === "waiter"
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-600 text-white"
                    }`}
                  >
                    {roleLabel(selectedAccount.role)}
                  </span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Përdoruesi (Username)
                  </label>
                  <input
                    type="text"
                    value={effectiveUsername}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setError(null);
                    }}
                    placeholder="p.sh. admin, kamarier1, arketar1"
                    autoComplete="username"
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Fjalëkalimi
                  </label>
                  <div className="relative">
                    <input
                      ref={passwordInputRef}
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError(null);
                      }}
                      placeholder="Shkruani fjalëkalimin..."
                      autoComplete="current-password"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  {loading
                    ? "Po verifikohet..."
                    : `Hyr si ${
                        selectedAccount
                          ? selectedAccount.fullName
                          : "Përdorues"
                      }`}
                </button>
              </form>

              {showDefaultLoginHint && (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
                  <p className="font-bold">
                     të Dhëna Hyrjeje Fillestare (Demo / Konfigurim i Parë):
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const m = userDirectory.find(
                          (u) => u.username === "admin"
                        );
                        if (m) handleSelectAccount(m);
                        setUsername("admin");
                        setPassword("admin123");
                      }}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-amber-100"
                    >
                      Menaxher: admin / admin123
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const w = userDirectory.find(
                          (u) => u.role === "waiter"
                        );
                        if (w) handleSelectAccount(w);
                        else setUsername("kamarier1");
                        setPassword("1234");
                      }}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-amber-100"
                    >
                      Kamarier: 1234
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const c = userDirectory.find(
                          (u) => u.role === "cashier"
                        );
                        if (c) handleSelectAccount(c);
                        else setUsername("arketar1");
                        setPassword("1234");
                      }}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-amber-100"
                    >
                      Arkëtar: 1234
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                RBAC Strikte: Vetëm Menaxheri modifikon/anulon porosi & fjalëkalime
              </span>
              <span className="font-medium text-slate-500">{dbEngine}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
