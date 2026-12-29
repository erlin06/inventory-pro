export type UserRole = "manager" | "waiter" | "cashier";

export type CurrencyCode = "EUR" | "ALL";

export type BaseUnit = "g" | "ml" | "pcs";

export type PrintStation = "bar" | "kitchen";

export type LocationType = "restaurant" | "retail" | "hybrid";

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  passwordHash: string;
  assignedLocationId: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  assignedLocationId: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface PublicUserDirectoryItem {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  assignedLocationId: string | null;
  assignedLocationName: string | null;
}

export interface PrinterConfig {
  barPrinterName: string;
  kitchenPrinterName: string;
  clientPrinterName: string;
  autoOpenPrintModal: boolean;
}

export interface BusinessSettings {
  businessName: string;
  nipt: string;
  currency: CurrencyCode;
  phone: string;
  address: string;
  receiptFooter: string;
  taxRatePct: number;
  fiscalQrTemplate: string;
  printers: PrinterConfig;
}

export interface LocationBranch {
  id: string;
  name: string;
  address: string;
  type: LocationType;
  isActive: boolean;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  locationId: string;
  name: string;
  sku: string;
  category: string;
  baseUnit: BaseUnit;
  onHand: number;
  reorderPoint: number;
  parLevel: number;
  unitCost: number;
  packSize: number;
  packName: string;
  supplierId: string | null;
  supplierName?: string | null;
  updatedAt: string;
}

export interface RecipeIngredient {
  inventoryItemId: string;
  inventoryItemName?: string;
  baseUnit?: BaseUnit;
  unitCost?: number;
  qtyRequired: number;
  wastePct: number;
}

export interface Product {
  id: string;
  locationId: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  station: PrintStation;
  price: number;
  isActive: boolean;
  recipe: RecipeIngredient[];
  recipeCost?: number;
  profitPerUnit?: number;
  marginPct?: number;
  availablePortions?: number | null;
  createdAt: string;
}

export interface OrderLineItem {
  id: string;
  productId: string;
  productName: string;
  station: PrintStation;
  qty: number;
  unitPrice: number;
  unitCost: number;
  lineRevenue: number;
  lineCost: number;
  roundNumber: number;
  addedAt: string;
  addedByName: string;
}

export type OrderStatus = "OPEN" | "COMPLETED" | "VOIDED";

export interface StationTicketItem {
  productId: string;
  productName: string;
  station: PrintStation;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  roundNumber?: number;
}

export interface RoutedStationTicket {
  ticketId: string;
  station: "bar" | "kitchen" | "client";
  printerName: string;
  orderId: string;
  orderNumber: string;
  tableName: string;
  guestCount: number;
  roundNumber: number;
  staffName: string;
  staffRole: UserRole;
  note: string;
  createdAt: string;
  items: StationTicketItem[];
  subtotal: number;
  taxRatePct: number;
  taxAmount: number;
  total: number;
  qrPayload?: string;
  qrVerificationCode?: string;
  qrSvg?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  locationId: string;
  tableName: string;
  guestCount: number;
  status: OrderStatus;
  roundCount: number;
  stockDeducted: boolean;
  note: string;
  items: OrderLineItem[];
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  createdByUserId: string;
  createdByName: string;
  createdByRole: UserRole;
  closedByUserId?: string | null;
  closedByName?: string | null;
  modifiedByName?: string | null;
  modifiedAt?: string | null;
  voidReason?: string | null;
  voidedByName?: string | null;
  voidedAt?: string | null;
  createdAt: string;
  completedAt: string | null;
  qrPayload?: string;
  qrVerificationCode?: string;
  qrSvg?: string;
}

export type LedgerEntryType = "SALE" | "RESTOCK" | "WASTE" | "VOID" | "AUDIT";

export interface LedgerEntry {
  id: string;
  locationId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  baseUnit: BaseUnit;
  type: LedgerEntryType;
  qtyDelta: number;
  balanceAfter: number;
  unitCostSnapshot: number;
  referenceId: string | null;
  note: string;
  createdByName: string;
  createdAt: string;
}

export interface PurchaseOrderLine {
  inventoryItemId: string;
  inventoryItemName: string;
  baseUnit: BaseUnit;
  qtyUnits: number;
  packInfo: string;
  unitCost: number;
  lineTotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  locationId: string;
  supplierId: string | null;
  supplierName: string;
  status: "ORDERED" | "RECEIVED" | "CANCELLED";
  note: string;
  items: PurchaseOrderLine[];
  totalCost: number;
  createdByName: string;
  createdAt: string;
  receivedAt: string | null;
}

export interface StockAlert {
  id: string;
  locationId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  status: "OPEN" | "RESOLVED";
  severity: "CRITICAL" | "LOW";
  message: string;
  onHandSnapshot: number;
  reorderPointSnapshot: number;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AlertSettings {
  enableInApp: boolean;
  webhookUrl: string;
  notificationEmail: string;
}

export type FixedMenuPricingMode = "PER_PERSON" | "FLAT";

export interface FixedMenuItem {
  productId: string;
  productName: string;
  station: PrintStation;
  qtyPerUnit: number;
}

export interface FixedMenu {
  id: string;
  locationId: string;
  name: string;
  description: string;
  pricingMode: FixedMenuPricingMode;
  price: number;
  isActive: boolean;
  items: FixedMenuItem[];
  estimatedUnitCost?: number;
  createdAt: string;
}

export type EventStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED";

export interface EventExtraItem {
  productId: string;
  productName: string;
  station: PrintStation;
  qty: number;
  unitPrice: number;
  unitCost: number;
  lineRevenue: number;
  lineCost: number;
}

export interface EventBooking {
  id: string;
  eventNumber: string;
  locationId: string;
  title: string;
  clientName: string;
  clientPhone: string;
  hallName: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:mm
  guestCount: number;
  status: EventStatus;
  fixedMenuId: string | null;
  fixedMenuName: string | null;
  pricingMode: FixedMenuPricingMode;
  menuUnitPrice: number;
  menuPackageItems: FixedMenuItem[];
  extraItems: EventExtraItem[];
  depositAmount: number;
  notes: string;
  prepDispatched: boolean;
  stockDeducted: boolean;
  menuRevenue: number;
  extrasRevenue: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  completedAt: string | null;
  cancelledByName?: string | null;
  cancelReason?: string | null;
  qrPayload?: string;
  qrVerificationCode?: string;
  qrSvg?: string;
}

export interface ReportItemBreakdown {
  key: string;
  name: string;
  category: string;
  station: PrintStation | "event";
  qtySold: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface DailyZReport {
  date: string; // YYYY-MM-DD
  locationId: string;
  locationName: string;
  generatedAt: string;
  generatedBy: string;
  posOrdersCount: number;
  openOrdersCount: number;
  voidedOrdersCount: number;
  eventsCompletedCount: number;
  posGuestsCount: number;
  eventGuestsCount: number;
  totalGuestArrivals: number;
  posRevenue: number;
  eventsRevenue: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  barRevenue: number;
  kitchenRevenue: number;
  taxRatePct: number;
  taxAmount: number;
  netBeforeTax: number;
  itemsSold: ReportItemBreakdown[];
  waiterBreakdown: Array<{
    userId: string;
    fullName: string;
    role: UserRole;
    ordersCount: number;
    guestsServed: number;
    revenue: number;
  }>;
}

export interface PerWaiterDailyReport {
  date: string;
  locationId: string;
  locationName: string;
  waiterId: string;
  waiterName: string;
  waiterRole: UserRole;
  generatedAt: string;
  completedOrdersCount: number;
  openOrdersCount: number;
  openOrdersValue: number;
  guestsServed: number;
  totalRevenue: number;
  barRevenue: number;
  kitchenRevenue: number;
  itemsSold: ReportItemBreakdown[];
  orders: Array<{
    id: string;
    orderNumber: string;
    tableName: string;
    guestCount: number;
    status: OrderStatus;
    totalRevenue: number;
    createdAt: string;
    completedAt: string | null;
  }>;
}

export interface MonthlyRevenueReport {
  month: string; // YYYY-MM
  locationId: string;
  locationName: string;
  posOrdersCount: number;
  eventsCompletedCount: number;
  posGuestsCount: number;
  eventGuestsCount: number;
  totalGuestArrivals: number;
  posRevenue: number;
  eventsRevenue: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  grossMarginPct: number;
  dailyBreakdown: Array<{
    date: string;
    posRevenue: number;
    eventsRevenue: number;
    totalRevenue: number;
    totalProfit: number;
    ordersCount: number;
    eventsCount: number;
    guestArrivals: number;
  }>;
  topItems: ReportItemBreakdown[];
  waiterLeaderboard: Array<{
    userId: string;
    fullName: string;
    role: UserRole;
    ordersCount: number;
    guestsServed: number;
    revenue: number;
  }>;
}

export interface AppDatabaseState {
  version: number;
  showDefaultLoginHint: boolean;
  business: BusinessSettings;
  alertSettings: AlertSettings;
  locations: LocationBranch[];
  users: UserAccount[];
  suppliers: Supplier[];
  inventory: InventoryItem[];
  products: Product[];
  orders: Order[];
  ledger: LedgerEntry[];
  purchaseOrders: PurchaseOrder[];
  alerts: StockAlert[];
  fixedMenus: FixedMenu[];
  events: EventBooking[];
  counters: {
    orderSeq: number;
    poSeq: number;
    eventSeq: number;
  };
}
