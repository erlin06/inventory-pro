"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  FileText,
  KeyRound,
  Lock,
  MapPin,
  Package,
  PackageCheck,
  Plus,
  Truck,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import DashboardView, {
  type DashboardPayload,
} from "@/components/DashboardView";
import EventsView from "@/components/EventsView";
import InventoryView from "@/components/InventoryView";
import MainLauncher, {
  type LauncherDestination,
} from "@/components/MainLauncher";
import {
  AddLocationModal,
  AlertsDrawer,
  ManagerOwnPasswordModal,
  ShareInstallModal,
} from "@/components/ModalsAndDrawers";
import PersistentLoginModal from "@/components/PersistentLoginModal";
import PrintCenterModal, {
  type PrintModalPayload,
} from "@/components/PrintCenterModal";
import ProductsView from "@/components/ProductsView";
import ReportsView from "@/components/ReportsView";
import RestockView from "@/components/RestockView";
import SpatialSalesWorkspace from "@/components/SpatialSalesWorkspace";
import StaffSettingsView from "@/components/StaffSettingsView";
import { roleLabel } from "@/lib/format";
import type {
  AlertSettings,
  BusinessSettings,
  EventBooking,
  FixedMenu,
  InventoryItem,
  LedgerEntry,
  LocationBranch,
  Order,
  Product,
  PublicUserDirectoryItem,
  PurchaseOrder,
  SafeUser,
  StockAlert,
  Supplier,
} from "@/lib/types";

type ActiveScreen = "launcher" | "sales" | "settings" | "reports";
type SettingsSubTab =
  | "staff"
  | "products"
  | "fixed_menus"
  | "inventory"
  | "restock";
type ReportsSubTab = "z_reports" | "analytics";

const DEFAULT_BUSINESS: BusinessSettings = {
  businessName: "Restorant & Market Tirana",
  nipt: "L91234567A",
  currency: "EUR",
  phone: "+355 69 200 4500",
  address: "Rr. Ibrahim Rugova, Tiranë",
  receiptFooter: "Faleminderit që na zgjodhët! Mirupafshim!",
  taxRatePct: 20,
  fiscalQrTemplate: "",
  printers: {
    barPrinterName: "Printeri i Barit (80mm)",
    kitchenPrinterName: "Printeri i Kuzhinës (80mm)",
    clientPrinterName: "Printeri i Klientit — Arkë (80mm)",
    autoOpenPrintModal: true,
  },
};

export default function InventoryProPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null);
  const [business, setBusiness] = useState<BusinessSettings>(DEFAULT_BUSINESS);
  const [userDirectory, setUserDirectory] = useState<PublicUserDirectoryItem[]>(
    []
  );
  const [showDefaultLoginHint, setShowDefaultLoginHint] = useState(false);

  // 3-Step Zero-Clutter Navigation State
  const [screen, setScreen] = useState<ActiveScreen>("launcher");
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pendingDestination, setPendingDestination] =
    useState<LauncherDestination>("sales");
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>("staff");
  const [reportsTab, setReportsTab] = useState<ReportsSubTab>("z_reports");

  // Operational state (loaded ONLY when authenticated)
  const [locations, setLocations] = useState<LocationBranch[]>([]);
  const [activeLocationId, setActiveLocationId] = useState<string>("");
  const [days, setDays] = useState<number>(7);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [alertSettings, setAlertSettings] = useState<AlertSettings>({
    enableInApp: true,
    webhookUrl: "",
    notificationEmail: "",
  });
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [fixedMenus, setFixedMenus] = useState<FixedMenu[]>([]);
  const [events, setEvents] = useState<EventBooking[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<
    PublicUserDirectoryItem[]
  >([]);
  const [users, setUsers] = useState<SafeUser[]>([]);

  // Global Modals & Toast
  const [printPayload, setPrintPayload] = useState<PrintModalPayload | null>(
    null
  );
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [addLocationOpen, setAddLocationOpen] = useState(false);
  const [ownPasswordOpen, setOwnPasswordOpen] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const notify = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchAuthMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      const isAuthed = Boolean(data?.authenticated && data?.user);
      setAuthenticated(isAuthed);
      setCurrentUser(data?.user || null);
      if (data?.business) setBusiness(data.business);
      if (Array.isArray(data?.userDirectory)) {
        setUserDirectory(data.userDirectory);
      }
      setShowDefaultLoginHint(Boolean(data?.showDefaultLoginHint));
      return isAuthed;
    } catch {
      setAuthenticated(false);
      setCurrentUser(null);
      return false;
    } finally {
      setAuthChecked(true);
    }
  }, []);

  const fetchBootstrap = useCallback(
    async (overrideLocationId?: string, overrideDays?: number) => {
      const locParam = overrideLocationId ?? activeLocationId;
      const daysParam = overrideDays ?? days;
      const qs = new URLSearchParams();
      if (locParam) qs.set("locationId", locParam);
      qs.set("days", String(daysParam));

      const res = await fetch(`/api/bootstrap?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setCurrentUser(null);
        setScreen("launcher");
        setLoginModalOpen(true);
        await fetchAuthMe();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        notify("error", data?.error || "Ngarkimi i të dhënave dështoi.");
        return;
      }

      setBusiness(data.business);
      setCurrentUser(data.currentUser);
      setAuthenticated(true);
      setLocations(data.locations || []);
      setActiveLocationId(data.activeLocationId || "");
      setProducts(data.products || []);
      setInventory(data.inventory || []);
      setOrders(data.orders || []);
      setSuppliers(data.suppliers || []);
      setPurchaseOrders(data.purchaseOrders || []);
      setLedger(data.ledger || []);
      setAlerts(data.alerts || []);
      setAlertSettings(data.alertSettings);
      setDashboard(data.dashboard || null);
      setFixedMenus(data.fixedMenus || []);
      setEvents(data.events || []);
      setStaffDirectory(data.staffDirectory || []);
      setUsers(data.users || []);
      if (Array.isArray(data.staffDirectory)) {
        setUserDirectory(data.staffDirectory);
      }
    },
    [activeLocationId, days, fetchAuthMe, notify]
  );

  useEffect(() => {
    (async () => {
      const isAuthed = await fetchAuthMe();
      if (isAuthed) {
        await fetchBootstrap("", 7);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Launcher Action Handler: 1. Main Launcher -> 2. Fast PIN Login Modal -> 3. Target Workspace
  const handleSelectLauncherDestination = (dest: LauncherDestination) => {
    setPendingDestination(dest);

    if (!authenticated || !currentUser) {
      setLoginModalOpen(true);
      return;
    }

    // Enforce Manager-only gate on KONFIGURIME
    if (dest === "settings" && currentUser.role !== "manager") {
      notify(
        "error",
        "KONFIGURIME kërkon identifikim si Menaxher. Zgjidhni një llogari Menaxheri."
      );
      setLoginModalOpen(true);
      return;
    }

    setScreen(dest);
  };

  const handlePinLoginSuccess = async (
    loggedInUser: SafeUser,
    destination: LauncherDestination
  ) => {
    setCurrentUser(loggedInUser);
    setAuthenticated(true);
    setLoginModalOpen(false);

    if (destination === "settings" && loggedInUser.role !== "manager") {
      notify("error", "KONFIGURIME lejohet vetëm për rolin Menaxher.");
      setScreen("sales");
    } else {
      setScreen(destination);
    }

    await fetchBootstrap("", days);
  };

  // Locks session immediately and opens the PIN Login Modal for the next staff member
  const handleLockAndOpenPinModal = async (
    nextDest: LauncherDestination = "sales"
  ) => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setAuthenticated(false);
    setCurrentUser(null);
    setProducts([]);
    setInventory([]);
    setOrders([]);
    setEvents([]);
    setPrintPayload(null);
    setScreen("launcher");
    setPendingDestination(nextDest);
    setLoginModalOpen(true);
    await fetchAuthMe();
  };

  const handleQuickRestock = async () => {
    try {
      const res = await fetch("/api/purchase-orders/quick-restock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId: activeLocationId }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data?.error || "Porosia e shpejtë dështoi.");
        return;
      }
      await fetchBootstrap();
      setScreen("settings");
      setSettingsTab("restock");
      notify("success", data?.message || "Porositë e furnizimit u krijuan!");
    } catch {
      notify("error", "Gabim rrjeti.");
    }
  };

  const isManager = currentUser?.role === "manager";
  const openAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === "OPEN").length,
    [alerts]
  );

  // Never allow rendering an operational screen if unauthenticated or unauthorized
  const effectiveScreen: ActiveScreen = useMemo(() => {
    if (!authenticated || !currentUser) return "launcher";
    if (screen === "settings" && currentUser.role !== "manager") {
      return "launcher";
    }
    return screen;
  }, [authenticated, currentUser, screen]);

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-slate-900">
      {/* Toast Feedback */}
      {toast && (
        <div className="no-print fixed top-4 right-4 z-[70] max-w-sm">
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-extrabold shadow-lg ${
              toast.type === "success"
                ? "border-emerald-500 bg-emerald-600 text-white"
                : "border-rose-500 bg-rose-600 text-white"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* STEP 1: MINIMALIST ENTRY LAUNCHER */}
      {authChecked && effectiveScreen === "launcher" && (
        <MainLauncher
          business={business}
          currentUser={authenticated ? currentUser : null}
          onSelectDestination={handleSelectLauncherDestination}
          onLockExit={() => handleLockAndOpenPinModal("sales")}
          onOpenShareModal={() => setShareOpen(true)}
        />
      )}

      {/* STEP 3: SPATIAL FLOOR PLAN (`Tavolinat`) & FOCUSED RIGHT SIDEBAR */}
      {authChecked &&
        authenticated &&
        currentUser &&
        effectiveScreen === "sales" && (
          <SpatialSalesWorkspace
            business={business}
            currentUser={currentUser}
            locations={locations}
            activeLocationId={activeLocationId}
            onChangeLocation={(locId) => {
              setActiveLocationId(locId);
              void fetchBootstrap(locId, days);
            }}
            products={products}
            inventory={inventory}
            orders={orders}
            events={events}
            fixedMenus={fixedMenus}
            staffDirectory={staffDirectory}
            openAlertsCount={openAlertsCount}
            onOpenAlerts={() => setAlertsOpen(true)}
            onBackToLauncher={() => setScreen("launcher")}
            onLockAndSwitchWaiter={() => handleLockAndOpenPinModal("sales")}
            onRefresh={() => fetchBootstrap()}
            onOpenPrintModal={setPrintPayload}
            onNotify={notify}
          />
        )}

      {/* TUCKED WORKSPACE A: KONFIGURIME (Manager-Only) */}
      {authChecked &&
        authenticated &&
        currentUser &&
        isManager &&
        effectiveScreen === "settings" && (
          <div className="no-print min-h-screen bg-[#F3F4F6]">
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen("launcher")}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Menuja Kryesore
                  </button>
                  <h1 className="text-sm font-extrabold text-slate-900 sm:text-base">
                    Konfigurime — Menaxher:{" "}
                    <span className="text-emerald-700">
                      {currentUser.fullName}
                    </span>
                  </h1>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    <select
                      value={activeLocationId}
                      onChange={(e) => {
                        const locId = e.target.value;
                        setActiveLocationId(locId);
                        void fetchBootstrap(locId, days);
                      }}
                      className="bg-transparent font-bold text-slate-800 outline-none"
                    >
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAddLocationOpen(true)}
                      className="ml-1 inline-flex items-center gap-0.5 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-100"
                    >
                      <Plus className="h-3 w-3" /> Pikë
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOwnPasswordOpen(true)}
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    title="Ndrysho Fjalëkalimin / PIN-in Tuaj"
                  >
                    <KeyRound className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAlertsOpen(true)}
                    className="relative flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    title="Sinjalizimet e Stokut"
                  >
                    <Bell className="h-4 w-4" />
                    {openAlertsCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-extrabold text-white">
                        {openAlertsCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLockAndOpenPinModal("sales")}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-extrabold text-rose-800 hover:bg-rose-100"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Dalje
                  </button>
                </div>
              </div>

              {/* KONFIGURIME Module Tabs */}
              <div className="mx-auto mt-3 flex max-w-7xl gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  {
                    id: "staff" as const,
                    label: "Stafi, Printerët & QR",
                    icon: <Users className="h-4 w-4" />,
                  },
                  {
                    id: "products" as const,
                    label: "Menuja & Recetat",
                    icon: <UtensilsCrossed className="h-4 w-4" />,
                  },
                  {
                    id: "fixed_menus" as const,
                    label: "Menutë Fikse & Eventet",
                    icon: <PackageCheck className="h-4 w-4" />,
                  },
                  {
                    id: "inventory" as const,
                    label: "Stoku & Inventari",
                    icon: <Package className="h-4 w-4" />,
                  },
                  {
                    id: "restock" as const,
                    label: "Furnizim & Furnitorët",
                    icon: <Truck className="h-4 w-4" />,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSettingsTab(tab.id)}
                    className={`inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-2xl px-4 text-xs font-extrabold transition ${
                      settingsTab === tab.id
                        ? "bg-slate-900 text-white shadow-xs"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                ))}
              </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              {settingsTab === "staff" && (
                <StaffSettingsView
                  business={business}
                  currentUser={currentUser}
                  users={users}
                  locations={locations}
                  onRefresh={() => fetchBootstrap()}
                  onNotify={notify}
                />
              )}

              {settingsTab === "products" && (
                <ProductsView
                  business={business}
                  activeLocationId={activeLocationId}
                  products={products}
                  inventory={inventory}
                  suppliers={suppliers}
                  onRefresh={() => fetchBootstrap()}
                  onNotify={notify}
                />
              )}

              {settingsTab === "fixed_menus" && (
                <EventsView
                  business={business}
                  currentUser={currentUser}
                  activeLocationId={activeLocationId}
                  events={events}
                  fixedMenus={fixedMenus}
                  products={products}
                  initialSubTab="menus"
                  onRefresh={() => fetchBootstrap()}
                  onOpenPrintModal={setPrintPayload}
                  onNotify={notify}
                />
              )}

              {settingsTab === "inventory" && (
                <InventoryView
                  business={business}
                  currentUser={currentUser}
                  activeLocationId={activeLocationId}
                  inventory={inventory}
                  ledger={ledger}
                  suppliers={suppliers}
                  onRefresh={() => fetchBootstrap()}
                  onNotify={notify}
                />
              )}

              {settingsTab === "restock" && (
                <RestockView
                  business={business}
                  activeLocationId={activeLocationId}
                  inventory={inventory}
                  purchaseOrders={purchaseOrders}
                  suppliers={suppliers}
                  onQuickRestock={handleQuickRestock}
                  onRefresh={() => fetchBootstrap()}
                  onNotify={notify}
                />
              )}
            </main>
          </div>
        )}

      {/* TUCKED WORKSPACE B: RAPORTE (Role-Restricted) */}
      {authChecked &&
        authenticated &&
        currentUser &&
        effectiveScreen === "reports" && (
          <div className="no-print min-h-screen bg-[#F3F4F6]">
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setScreen("launcher")}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Menuja Kryesore
                  </button>
                  <h1 className="text-sm font-extrabold text-slate-900 sm:text-base">
                    Raporte — {roleLabel(currentUser.role)}:{" "}
                    <span className="text-emerald-700">
                      {currentUser.fullName}
                    </span>
                  </h1>
                </div>

                <div className="flex items-center gap-2">
                  {isManager && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReportsTab("z_reports")}
                        className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold ${
                          reportsTab === "z_reports"
                            ? "bg-slate-900 text-white"
                            : "border border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Z-Raporte & Mujore
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportsTab("analytics")}
                        className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold ${
                          reportsTab === "analytics"
                            ? "bg-slate-900 text-white"
                            : "border border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        <BarChart3 className="h-3.5 w-3.5" />
                        Fitimi & CSV
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleLockAndOpenPinModal("sales")}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-extrabold text-rose-800 hover:bg-rose-100"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Dalje
                  </button>
                </div>
              </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              {(!isManager || reportsTab === "z_reports") && (
                <ReportsView
                  business={business}
                  currentUser={currentUser}
                  activeLocationId={activeLocationId}
                  staffDirectory={staffDirectory}
                  onOpenPrintModal={setPrintPayload}
                  onNotify={notify}
                />
              )}

              {isManager && reportsTab === "analytics" && (
                <DashboardView
                  business={business}
                  activeLocationId={activeLocationId}
                  days={days}
                  onChangeDays={(d) => {
                    setDays(d);
                    void fetchBootstrap(activeLocationId, d);
                  }}
                  dashboard={dashboard}
                  onQuickRestock={handleQuickRestock}
                />
              )}
            </main>
          </div>
        )}

      {/* STEP 2: FAST TWO-COLUMN STAFF & TOUCH PIN LOGIN MODAL */}
      <PersistentLoginModal
        open={loginModalOpen}
        business={business}
        userDirectory={userDirectory}
        showDefaultLoginHint={showDefaultLoginHint}
        destination={pendingDestination}
        requireManagerOnly={pendingDestination === "settings"}
        onLoginSuccess={handlePinLoginSuccess}
        onCancelToLauncher={() => setLoginModalOpen(false)}
      />

      {/* 80mm Thermal Print Center Modal (Bar / Kitchen / Client QR / Z-Report / Waiter Receipt) */}
      <PrintCenterModal
        payload={printPayload}
        business={business}
        onClose={() => setPrintPayload(null)}
      />

      {/* Utility Modals */}
      {authenticated && currentUser && (
        <>
          <AlertsDrawer
            open={alertsOpen}
            onClose={() => setAlertsOpen(false)}
            isManager={Boolean(isManager)}
            alerts={alerts}
            alertSettings={alertSettings}
            onRefresh={() => fetchBootstrap()}
            onNotify={notify}
          />

          <AddLocationModal
            open={addLocationOpen}
            onClose={() => setAddLocationOpen(false)}
            onCreated={async (newLocId) => {
              setActiveLocationId(newLocId);
              await fetchBootstrap(newLocId, days);
            }}
            onNotify={notify}
          />

          {isManager && (
            <ManagerOwnPasswordModal
              open={ownPasswordOpen}
              onClose={() => setOwnPasswordOpen(false)}
              onNotify={notify}
            />
          )}
        </>
      )}

      <ShareInstallModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}
