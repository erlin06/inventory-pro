"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  CalendarDays,
  FileText,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Plus,
  Share2,
  ShoppingCart,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import DashboardView, { type DashboardPayload } from "@/components/DashboardView";
import EventsView from "@/components/EventsView";
import InventoryView from "@/components/InventoryView";
import {
  AddLocationModal,
  AlertsDrawer,
  ManagerOwnPasswordModal,
  ShareInstallModal,
} from "@/components/ModalsAndDrawers";
import PersistentLoginModal from "@/components/PersistentLoginModal";
import PosView from "@/components/PosView";
import PrintCenterModal, {
  type PrintModalPayload,
} from "@/components/PrintCenterModal";
import ProductsView from "@/components/ProductsView";
import ReportsView from "@/components/ReportsView";
import RestockView from "@/components/RestockView";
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

type NavTabId =
  | "pos"
  | "events"
  | "reports"
  | "dashboard"
  | "inventory"
  | "products"
  | "restock"
  | "staff";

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
  const [dbEngine, setDbEngine] = useState("Cloud Postgres");

  // Operational state (loaded ONLY when authenticated)
  const [activeTab, setActiveTab] = useState<NavTabId>("pos");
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
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchAuthMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      setAuthenticated(Boolean(data?.authenticated && data?.user));
      setCurrentUser(data?.user || null);
      if (data?.business) setBusiness(data.business);
      if (Array.isArray(data?.userDirectory)) {
        setUserDirectory(data.userDirectory);
      }
      setShowDefaultLoginHint(Boolean(data?.showDefaultLoginHint));
      if (data?.dbEngine) setDbEngine(data.dbEngine);
      return Boolean(data?.authenticated && data?.user);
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

  const handleLoginSuccess = async () => {
    const ok = await fetchAuthMe();
    if (ok) {
      setActiveTab("pos");
      await fetchBootstrap("", days);
    }
  };

  const handleLogout = async () => {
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
      setActiveTab("restock");
      notify("success", data?.message || "Porositë e furnizimit u krijuan!");
    } catch {
      notify("error", "Gabim rrjeti.");
    }
  };

  const isManager = currentUser?.role === "manager";

  const visibleTabs = useMemo(() => {
    const allTabs: Array<{
      id: NavTabId;
      label: string;
      icon: React.ReactNode;
      managerOnly?: boolean;
    }> = [
      {
        id: "pos",
        label: "Arka",
        icon: <ShoppingCart className="h-4 w-4" />,
      },
      {
        id: "events",
        label: "Eventet",
        icon: <CalendarDays className="h-4 w-4" />,
      },
      {
        id: "reports",
        label: "Raportet",
        icon: <FileText className="h-4 w-4" />,
      },
      {
        id: "dashboard",
        label: "Përmbledhje",
        icon: <BarChart3 className="h-4 w-4" />,
        managerOnly: true,
      },
      {
        id: "inventory",
        label: "Stoku",
        icon: <Package className="h-4 w-4" />,
      },
      {
        id: "products",
        label: "Menuja",
        icon: <UtensilsCrossed className="h-4 w-4" />,
        managerOnly: true,
      },
      {
        id: "restock",
        label: "Furnizim",
        icon: <Truck className="h-4 w-4" />,
        managerOnly: true,
      },
      {
        id: "staff",
        label: "Stafi",
        icon: <Users className="h-4 w-4" />,
        managerOnly: true,
      },
    ];
    return allTabs.filter((t) => !t.managerOnly || isManager);
  }, [isManager]);

  const currentTab: NavTabId = useMemo(
    () =>
      visibleTabs.some((t) => t.id === activeTab) ? activeTab : "pos",
    [visibleTabs, activeTab]
  );

  const openAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === "OPEN").length,
    [alerts]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed top-4 right-4 z-[60] max-w-sm animate-in fade-in slide-in-from-top-2">
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-600 text-white"
                : "border-rose-200 bg-rose-600 text-white"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* ALWAYS-ON PERSISTENT LOGIN MODAL WHEN UNAUTHENTICATED OR LOCKED */}
      {authChecked && (!authenticated || !currentUser) && (
        <>
          {/* Locked Non-Operational Backdrop Shell */}
          <div
            className="no-print pointer-events-none min-h-screen select-none blur-xs"
            aria-hidden="true"
          >
            <header className="border-b border-slate-200 bg-white px-6 py-4">
              <div className="mx-auto flex max-w-7xl items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <Store className="h-5 w-5 text-emerald-400" />
                  </div>
                  <span className="text-base font-extrabold">
                    {business.businessName}
                  </span>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500">
                  E Kyçur — Kërkohet Identifikim
                </span>
              </div>
            </header>
          </div>

          <PersistentLoginModal
            business={business}
            userDirectory={userDirectory}
            showDefaultLoginHint={showDefaultLoginHint}
            dbEngine={dbEngine}
            onLoginSuccess={handleLoginSuccess}
            onOpenShareModal={() => setShareOpen(true)}
          />
        </>
      )}

      {/* AUTHENTICATED OPERATIONAL WORKSPACE */}
      {authChecked && authenticated && currentUser && (
        <>
          {/* Top Navigation Bar */}
          <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              {/* Brand & Location Switcher */}
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-xs">
                  <Store className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                      {business.businessName}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        currentUser.role === "manager"
                          ? "bg-slate-900 text-white"
                          : currentUser.role === "waiter"
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-600 text-white"
                      }`}
                    >
                      {roleLabel(currentUser.role)}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3 w-3 text-emerald-600" />
                    {locations.length > 1 ? (
                      <select
                        value={activeLocationId}
                        onChange={(e) => {
                          const nextLoc = e.target.value;
                          setActiveLocationId(nextLoc);
                          fetchBootstrap(nextLoc, days);
                        }}
                        className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-800 outline-none"
                      >
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="font-semibold text-slate-700">
                        {locations[0]?.name || "Pika Kryesore"}
                      </span>
                    )}

                    {isManager && (
                      <button
                        type="button"
                        onClick={() => setAddLocationOpen(true)}
                        className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
                        title="Shto Pikë të Re"
                      >
                        <Plus className="h-2.5 w-2.5" /> Pikë
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Desktop Navigation Pills */}
              <nav className="hidden items-center gap-1 lg:flex">
                {visibleTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                      currentTab === t.id
                        ? "bg-slate-900 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                ))}
              </nav>

              {/* Right Utility Controls */}
              <div className="flex items-center gap-1.5">
                <span className="hidden text-xs font-semibold text-slate-600 xl:inline mr-1">
                  {currentUser.fullName}
                </span>

                {/* STRICT RBAC: Password Change Button ONLY for Managers */}
                {isManager && (
                  <button
                    type="button"
                    onClick={() => setOwnPasswordOpen(true)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100"
                    title="Ndrysho Fjalëkalimin (Menaxher)"
                  >
                    <KeyRound className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAlertsOpen(true)}
                  className="relative rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100"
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
                  onClick={() => setShareOpen(true)}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100"
                  title="Ndaj ose Instalo në Telefon"
                >
                  <Share2 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                  title="Kyç ekranin ose ndërro përdorues"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Dil</span>
                </button>
              </div>
            </div>
          </header>

          {/* Main Operational Screen */}
          <main className="no-print mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 lg:pb-10">
            {currentTab === "pos" && (
              <PosView
                business={business}
                currentUser={currentUser}
                activeLocationId={activeLocationId}
                products={products}
                inventory={inventory}
                orders={orders}
                onRefresh={() => fetchBootstrap()}
                onOpenPrintModal={setPrintPayload}
                onNotify={notify}
              />
            )}

            {currentTab === "events" && (
              <EventsView
                business={business}
                currentUser={currentUser}
                activeLocationId={activeLocationId}
                events={events}
                fixedMenus={fixedMenus}
                products={products}
                onRefresh={() => fetchBootstrap()}
                onOpenPrintModal={setPrintPayload}
                onNotify={notify}
              />
            )}

            {currentTab === "reports" && (
              <ReportsView
                business={business}
                currentUser={currentUser}
                activeLocationId={activeLocationId}
                staffDirectory={staffDirectory}
                onOpenPrintModal={setPrintPayload}
                onNotify={notify}
              />
            )}

            {isManager && currentTab === "dashboard" && (
              <DashboardView
                business={business}
                activeLocationId={activeLocationId}
                days={days}
                onChangeDays={(d) => {
                  setDays(d);
                  fetchBootstrap(activeLocationId, d);
                }}
                dashboard={dashboard}
                onQuickRestock={handleQuickRestock}
              />
            )}

            {currentTab === "inventory" && (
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

            {isManager && currentTab === "products" && (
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

            {isManager && currentTab === "restock" && (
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

            {isManager && currentTab === "staff" && (
              <StaffSettingsView
                business={business}
                currentUser={currentUser}
                users={users}
                locations={locations}
                onRefresh={() => fetchBootstrap()}
                onNotify={notify}
              />
            )}
          </main>

          {/* Mobile Bottom Navigation Bar */}
          <nav className="no-print fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden">
            <div className="flex items-center justify-around gap-1 overflow-x-auto no-scrollbar">
              {visibleTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-bold transition ${
                    currentTab === t.id
                      ? "bg-slate-900 text-white"
                      : "text-slate-600"
                  }`}
                >
                  {t.icon}
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </nav>

          {/* Print Center Modal (80mm Bar / Kitchen / Client Receipt with QR / Z-Report / Waiter Receipt) */}
          <PrintCenterModal
            payload={printPayload}
            business={business}
            onClose={() => setPrintPayload(null)}
          />

          {/* Drawers & Utility Modals */}
          <AlertsDrawer
            open={alertsOpen}
            onClose={() => setAlertsOpen(false)}
            isManager={isManager}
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
