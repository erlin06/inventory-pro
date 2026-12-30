"use client";

import React from "react";
import {
  ArrowRight,
  BarChart3,
  Lock,
  Settings,
  Share2,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { roleLabel } from "@/lib/format";
import type { BusinessSettings, SafeUser } from "@/lib/types";

export type LauncherDestination = "sales" | "settings" | "reports";

interface MainLauncherProps {
  business: BusinessSettings;
  currentUser: SafeUser | null;
  onSelectDestination: (dest: LauncherDestination) => void;
  onLockExit: () => Promise<void> | void;
  onOpenShareModal: () => void;
}

export default function MainLauncher({
  business,
  currentUser,
  onSelectDestination,
  onLockExit,
  onOpenShareModal,
}: MainLauncherProps) {
  return (
    <div className="no-print flex min-h-screen w-full items-center justify-center bg-[#F3F4F6] p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.10)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN: 4 Large Full-Width Vertical Action Buttons */}
          <div className="flex flex-col justify-between p-6 sm:p-9 lg:col-span-6">
            <div>
              {/* Brand Identity Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-xs">
                    <Store className="h-6 w-6 text-emerald-400" />
                  </div>
                  <div>
                    <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                      {business.businessName || "InventoryPro"}
                    </h1>
                    <p className="text-xs font-medium text-slate-500">
                      Sistem POS, Tavolina, Evente & Inventar
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  id="launcher-install-btn"
                  onClick={onOpenShareModal}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  title="Ndaj ose Instalo në Telefon"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>

              {/* Active Session / Lock Indicator */}
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/90 px-4 py-2.5 text-xs">
                {currentUser ? (
                  <>
                    <span className="font-semibold text-slate-700">
                      Aktiv:{" "}
                      <strong className="text-slate-900">
                        {currentUser.fullName}
                      </strong>
                    </span>
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white">
                      {roleLabel(currentUser.role)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-slate-600">
                      Terminali i Kyçur — Zgjidhni modulin për hyrje me PIN
                    </span>
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                  </>
                )}
              </div>

              {/* 4 Large Touch Action Buttons */}
              <nav
                aria-label="Menuja Kryesore POS"
                className="mt-6 space-y-3.5"
              >
                {/* 1. SALES (SHITJE) */}
                <button
                  type="button"
                  id="launcher-btn-sales"
                  onClick={() => onSelectDestination("sales")}
                  className="group flex min-h-[72px] w-full items-center justify-between rounded-2xl bg-slate-900 px-5 py-4 text-left text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                      <UtensilsCrossed className="h-6 w-6" />
                    </div>
                    <div>
                      <span className="block text-base font-extrabold tracking-wide">
                        SHITJE
                      </span>
                      <span className="block text-xs text-slate-300">
                        Plani i Tavolinave, Banaku & Eventet
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-emerald-400 transition-transform group-hover:translate-x-1" />
                </button>

                {/* 2. SETTINGS (KONFIGURIME) */}
                <button
                  type="button"
                  id="launcher-btn-settings"
                  onClick={() => onSelectDestination("settings")}
                  className="group flex min-h-[68px] w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-left text-slate-900 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white transition">
                      <Settings className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold tracking-wide">
                          KONFIGURIME
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                          <ShieldCheck className="h-3 w-3" /> Menaxher
                        </span>
                      </div>
                      <span className="block text-xs text-slate-500">
                        Stafi, Fjalëkalimet, Printerët, Menuja & Stoku
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-800" />
                </button>

                {/* 3. REPORTS (RAPORTE) */}
                <button
                  type="button"
                  id="launcher-btn-reports"
                  onClick={() => onSelectDestination("reports")}
                  className="group flex min-h-[68px] w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-left text-slate-900 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white transition">
                      <BarChart3 className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-base font-extrabold tracking-wide">
                        RAPORTE
                      </span>
                      <span className="block text-xs text-slate-500">
                        Z-Raport Ditor, Kamarierët, Xhiro Mujore & Mysafirët
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-slate-800" />
                </button>

                {/* 4. EXIT / LOCK (DALJE) */}
                <button
                  type="button"
                  id="launcher-btn-exit"
                  onClick={onLockExit}
                  className="group flex min-h-[64px] w-full items-center justify-between rounded-2xl border border-rose-200/80 bg-rose-50/50 px-5 py-3.5 text-left text-rose-900 transition hover:border-rose-300 hover:bg-rose-50 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-base font-extrabold tracking-wide">
                        DALJE
                      </span>
                      <span className="block text-xs text-rose-700/80">
                        Kyç sesionin dhe hap dritaren e PIN-it
                      </span>
                    </div>
                  </div>
                </button>
              </nav>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400">
              <span>NIPT: {business.nipt || "—"}</span>
              <span>{business.address || "Tiranë"}</span>
            </div>
          </div>

          {/* RIGHT COLUMN: Clean, Calm Restaurant Brand Panel */}
          <div className="relative hidden min-h-[540px] overflow-hidden bg-slate-100 lg:col-span-6 lg:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/restaurant-brand.jpg"
              alt={business.businessName || "Ambienti i Restorantit"}
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
            <div className="absolute right-7 bottom-7 left-7 rounded-2xl border border-white/15 bg-slate-950/45 p-5 text-white backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                Shërbim i Shpejtë me Prekje
              </p>
              <p className="mt-1 text-lg font-bold tracking-tight">
                {business.businessName}
              </p>
              <p className="mt-0.5 text-xs text-slate-200/90">
                {business.phone
                  ? `${business.address} • ${business.phone}`
                  : business.address}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
