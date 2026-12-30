import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";
import {
  currentIsoMonth,
  inferStationFromCategory,
  todayIsoDate,
  toLocalDateKey,
} from "./format";
import { hashPassword, verifyPassword } from "./password";
import { generateReceiptQr } from "./receipt-qr";
import type {
  AppDatabaseState,
  DailyZReport,
  EventBooking,
  FixedMenu,
  InventoryItem,
  LedgerEntry,
  MonthlyRevenueReport,
  Order,
  OrderLineItem,
  PerWaiterDailyReport,
  PrintStation,
  Product,
  PublicUserDirectoryItem,
  ReportItemBreakdown,
  RoutedStationTicket,
  SafeUser,
  StationTicketItem,
  UserAccount,
  UserRole,
} from "./types";

declare global {
  var __inventoryProPgPool: Pool | undefined;
  var __inventoryProLocalLock: Promise<unknown> | undefined;
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function getPostgresConnectionString(): string | null {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    null
  );
}

export function getDbEngineLabel(): string {
  return getPostgresConnectionString() ? "Cloud Postgres" : "Local Storage";
}

function getPgPool(): Pool | null {
  const conn = getPostgresConnectionString();
  if (!conn) return null;
  if (!globalThis.__inventoryProPgPool) {
    const isLocalHost =
      conn.includes("localhost") || conn.includes("127.0.0.1");
    globalThis.__inventoryProPgPool = new Pool({
      connectionString: conn,
      max: 5,
      ssl: isLocalHost ? false : { rejectUnauthorized: false },
    });
  }
  return globalThis.__inventoryProPgPool;
}

function getLocalDbFilePath(): string {
  const preferredDir = path.join(process.cwd(), ".data");
  try {
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, { recursive: true });
    }
    return path.join(preferredDir, "inventorypro-state.json");
  } catch {
    return path.join("/tmp", "inventorypro-state.json");
  }
}

export function toSafeUser(u: UserAccount): SafeUser {
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    role: u.role,
    assignedLocationId: u.assignedLocationId,
    isActive: u.isActive,
    createdAt: u.createdAt,
  };
}

export function buildPublicUserDirectory(
  state: AppDatabaseState
): PublicUserDirectoryItem[] {
  const locMap = new Map(state.locations.map((l) => [l.id, l.name]));
  const roleOrder: Record<UserRole, number> = {
    manager: 0,
    waiter: 1,
    cashier: 2,
  };

  return state.users
    .filter((u) => u.isActive)
    .slice()
    .sort((a, b) => {
      const rDiff = roleOrder[a.role] - roleOrder[b.role];
      if (rDiff !== 0) return rDiff;
      return a.fullName.localeCompare(b.fullName, "sq");
    })
    .map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      role: u.role,
      assignedLocationId: u.assignedLocationId,
      assignedLocationName: u.assignedLocationId
        ? locMap.get(u.assignedLocationId) ?? null
        : "Të gjitha pikat",
    }));
}

export function createInitialSeedState(): AppDatabaseState {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayStr = todayIsoDate(now);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowStr = todayIsoDate(tomorrow);

  const locCenterId = "loc_tirana_center";
  const locBllokuId = "loc_blloku";

  const supFoodId = "sup_agrofresco";
  const supDrinkId = "sup_tiranabev";

  const adminHash = hashPassword("0000");
  const staffHash = hashPassword("1234");

  const users: UserAccount[] = [
    {
      id: "usr_manager_1",
      username: "admin",
      fullName: "Menaxher 1 — Erlin",
      role: "manager",
      passwordHash: adminHash,
      assignedLocationId: null,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: "usr_manager_2",
      username: "menaxher2",
      fullName: "Menaxher 2 — Arta Kola",
      role: "manager",
      passwordHash: adminHash,
      assignedLocationId: null,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: "usr_waiter_1",
      username: "kamarier1",
      fullName: "Kamarier 1 — Andi Hoxha",
      role: "waiter",
      passwordHash: staffHash,
      assignedLocationId: locCenterId,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: "usr_waiter_2",
      username: "kamarier2",
      fullName: "Kamarier 2 — Bora Dervishi",
      role: "waiter",
      passwordHash: staffHash,
      assignedLocationId: locCenterId,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: "usr_waiter_3",
      username: "kamarier3",
      fullName: "Kamarier 3 — Dritan Leka",
      role: "waiter",
      passwordHash: staffHash,
      assignedLocationId: locCenterId,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: "usr_cashier_1",
      username: "arketar1",
      fullName: "Arkëtar 1 — Elira Basha",
      role: "cashier",
      passwordHash: staffHash,
      assignedLocationId: locCenterId,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: "usr_cashier_2",
      username: "arketar2",
      fullName: "Arkëtar 2 — Klajdi Shehu",
      role: "cashier",
      passwordHash: staffHash,
      assignedLocationId: locBllokuId,
      isActive: true,
      createdAt: nowIso,
    },
  ];

  const inventory: InventoryItem[] = [
    {
      id: "inv_coffee",
      locationId: locCenterId,
      name: "Kafe Espresso Kokërr",
      sku: "BAR-KAF-01",
      category: "Kafe & Bar",
      baseUnit: "g",
      onHand: 4200,
      reorderPoint: 1000,
      parLevel: 6000,
      unitCost: 0.018,
      packSize: 1000,
      packName: "Qese 1kg",
      supplierId: supDrinkId,
      updatedAt: nowIso,
    },
    {
      id: "inv_milk",
      locationId: locCenterId,
      name: "Qumësht i Freskët Barista",
      sku: "BAR-QUM-02",
      category: "Kafe & Bar",
      baseUnit: "ml",
      onHand: 8500,
      reorderPoint: 3000,
      parLevel: 15000,
      unitCost: 0.0014,
      packSize: 1000,
      packName: "Kuti 1L",
      supplierId: supDrinkId,
      updatedAt: nowIso,
    },
    {
      id: "inv_water",
      locationId: locCenterId,
      name: "Ujë Natyral Lajthiza 0.5L",
      sku: "PIJ-UJE-01",
      category: "Pije Freskuese",
      baseUnit: "pcs",
      onHand: 118,
      reorderPoint: 36,
      parLevel: 180,
      unitCost: 0.28,
      packSize: 24,
      packName: "Arka 24 shishe",
      supplierId: supDrinkId,
      updatedAt: nowIso,
    },
    {
      id: "inv_cola",
      locationId: locCenterId,
      name: "Coca-Cola 0.33L",
      sku: "PIJ-COL-02",
      category: "Pije Freskuese",
      baseUnit: "pcs",
      onHand: 84,
      reorderPoint: 24,
      parLevel: 144,
      unitCost: 0.65,
      packSize: 24,
      packName: "Koli 24 kanaçe",
      supplierId: supDrinkId,
      updatedAt: nowIso,
    },
    {
      id: "inv_beer",
      locationId: locCenterId,
      name: "Birrë Korça Bjonde 0.33L",
      sku: "PIJ-BIR-01",
      category: "Birra & Alkoolike",
      baseUnit: "pcs",
      onHand: 18,
      reorderPoint: 24,
      parLevel: 96,
      unitCost: 0.9,
      packSize: 24,
      packName: "Arka 24 shishe",
      supplierId: supDrinkId,
      updatedAt: nowIso,
    },
    {
      id: "inv_wine",
      locationId: locCenterId,
      name: "Verë e Kuqe Kantina Shqiptare",
      sku: "PIJ-VER-01",
      category: "Verëra & Kokteje",
      baseUnit: "ml",
      onHand: 9000,
      reorderPoint: 3000,
      parLevel: 18000,
      unitCost: 0.011,
      packSize: 750,
      packName: "Shishe 750ml",
      supplierId: supDrinkId,
      updatedAt: nowIso,
    },
    {
      id: "inv_spritz",
      locationId: locCenterId,
      name: "Aperol & Prosecco Mix",
      sku: "PIJ-SPR-01",
      category: "Verëra & Kokteje",
      baseUnit: "ml",
      onHand: 4800,
      reorderPoint: 1500,
      parLevel: 9000,
      unitCost: 0.012,
      packSize: 1000,
      packName: "Set 1L",
      supplierId: supDrinkId,
      updatedAt: nowIso,
    },
    {
      id: "inv_beef",
      locationId: locCenterId,
      name: "Fileto Viçi e Freskët",
      sku: "KUZ-VIC-01",
      category: "Mish & Peshk",
      baseUnit: "g",
      onHand: 7400,
      reorderPoint: 3000,
      parLevel: 15000,
      unitCost: 0.016,
      packSize: 1000,
      packName: "Kg",
      supplierId: supFoodId,
      updatedAt: nowIso,
    },
    {
      id: "inv_chicken",
      locationId: locCenterId,
      name: "Fileto Pule Bio",
      sku: "KUZ-PUL-02",
      category: "Mish & Peshk",
      baseUnit: "g",
      onHand: 9200,
      reorderPoint: 3000,
      parLevel: 16000,
      unitCost: 0.0072,
      packSize: 1000,
      packName: "Kg",
      supplierId: supFoodId,
      updatedAt: nowIso,
    },
    {
      id: "inv_dough",
      locationId: locCenterId,
      name: "Brumë Pice Artizanal (Toptha)",
      sku: "KUZ-BRU-01",
      category: "Brumëra",
      baseUnit: "pcs",
      onHand: 45,
      reorderPoint: 15,
      parLevel: 80,
      unitCost: 0.55,
      packSize: 10,
      packName: "Arka 10 copë",
      supplierId: supFoodId,
      updatedAt: nowIso,
    },
    {
      id: "inv_mozzarella",
      locationId: locCenterId,
      name: "Djathë Mozzarella Fior di Latte",
      sku: "KUZ-MOZ-01",
      category: "Bulmet",
      baseUnit: "g",
      onHand: 5800,
      reorderPoint: 2000,
      parLevel: 10000,
      unitCost: 0.0085,
      packSize: 1000,
      packName: "Bllok 1kg",
      supplierId: supFoodId,
      updatedAt: nowIso,
    },
    {
      id: "inv_salad_veg",
      locationId: locCenterId,
      name: "Perime Sallate (Domate, Kastravec, Ullinj)",
      sku: "KUZ-PER-01",
      category: "Perime",
      baseUnit: "g",
      onHand: 11000,
      reorderPoint: 3500,
      parLevel: 18000,
      unitCost: 0.0032,
      packSize: 1000,
      packName: "Kg",
      supplierId: supFoodId,
      updatedAt: nowIso,
    },
    {
      id: "inv_feta",
      locationId: locCenterId,
      name: "Djathë i Bardhë Gjirokastre",
      sku: "KUZ-DJA-02",
      category: "Bulmet",
      baseUnit: "g",
      onHand: 4600,
      reorderPoint: 1500,
      parLevel: 8000,
      unitCost: 0.009,
      packSize: 1000,
      packName: "Kg",
      supplierId: supFoodId,
      updatedAt: nowIso,
    },
    {
      id: "inv_tiramisu",
      locationId: locCenterId,
      name: "Tiramisu Artizanale Porcion",
      sku: "KUZ-EMB-01",
      category: "Ëmbëlsira",
      baseUnit: "pcs",
      onHand: 28,
      reorderPoint: 10,
      parLevel: 45,
      unitCost: 1.35,
      packSize: 12,
      packName: "Tabaka 12 copë",
      supplierId: supFoodId,
      updatedAt: nowIso,
    },
  ];

  const products: Product[] = [
    {
      id: "prd_espresso",
      locationId: locCenterId,
      name: "Kafe Espresso",
      sku: "POS-BAR-01",
      barcode: "8600001001",
      category: "Kafe & Bar",
      station: "bar",
      price: 1.2,
      isActive: true,
      recipe: [{ inventoryItemId: "inv_coffee", qtyRequired: 8, wastePct: 3 }],
      createdAt: nowIso,
    },
    {
      id: "prd_macchiato",
      locationId: locCenterId,
      name: "Makiato e Madhe",
      sku: "POS-BAR-02",
      barcode: "8600001002",
      category: "Kafe & Bar",
      station: "bar",
      price: 1.6,
      isActive: true,
      recipe: [
        { inventoryItemId: "inv_coffee", qtyRequired: 9, wastePct: 3 },
        { inventoryItemId: "inv_milk", qtyRequired: 120, wastePct: 5 },
      ],
      createdAt: nowIso,
    },
    {
      id: "prd_water",
      locationId: locCenterId,
      name: "Ujë Natyral 0.5L",
      sku: "POS-BAR-03",
      barcode: "8600001003",
      category: "Pije Freskuese",
      station: "bar",
      price: 1.0,
      isActive: true,
      recipe: [{ inventoryItemId: "inv_water", qtyRequired: 1, wastePct: 0 }],
      createdAt: nowIso,
    },
    {
      id: "prd_cola",
      locationId: locCenterId,
      name: "Coca-Cola 0.33L",
      sku: "POS-BAR-04",
      barcode: "5449000000996",
      category: "Pije Freskuese",
      station: "bar",
      price: 2.0,
      isActive: true,
      recipe: [{ inventoryItemId: "inv_cola", qtyRequired: 1, wastePct: 0 }],
      createdAt: nowIso,
    },
    {
      id: "prd_beer",
      locationId: locCenterId,
      name: "Birrë Korça 0.33L",
      sku: "POS-BAR-05",
      barcode: "5301000001234",
      category: "Birra & Alkoolike",
      station: "bar",
      price: 2.8,
      isActive: true,
      recipe: [{ inventoryItemId: "inv_beer", qtyRequired: 1, wastePct: 0 }],
      createdAt: nowIso,
    },
    {
      id: "prd_wine_glass",
      locationId: locCenterId,
      name: "Gotë Verë e Kuqe",
      sku: "POS-BAR-06",
      barcode: "8600001006",
      category: "Verëra & Kokteje",
      station: "bar",
      price: 4.5,
      isActive: true,
      recipe: [{ inventoryItemId: "inv_wine", qtyRequired: 150, wastePct: 2 }],
      createdAt: nowIso,
    },
    {
      id: "prd_spritz",
      locationId: locCenterId,
      name: "Aperol Spritz",
      sku: "POS-BAR-07",
      barcode: "8600001007",
      category: "Verëra & Kokteje",
      station: "bar",
      price: 5.5,
      isActive: true,
      recipe: [{ inventoryItemId: "inv_spritz", qtyRequired: 180, wastePct: 2 }],
      createdAt: nowIso,
    },
    {
      id: "prd_village_salad",
      locationId: locCenterId,
      name: "Sallatë Fshati Tradicionale",
      sku: "POS-KUZ-01",
      barcode: "8600002001",
      category: "Antipasta & Sallata",
      station: "kitchen",
      price: 5.5,
      isActive: true,
      recipe: [
        { inventoryItemId: "inv_salad_veg", qtyRequired: 320, wastePct: 5 },
        { inventoryItemId: "inv_feta", qtyRequired: 75, wastePct: 2 },
      ],
      createdAt: nowIso,
    },
    {
      id: "prd_pizza_margherita",
      locationId: locCenterId,
      name: "Picë Margarita Artizanale",
      sku: "POS-KUZ-02",
      barcode: "8600002002",
      category: "Pica & Pasta",
      station: "kitchen",
      price: 7.5,
      isActive: true,
      recipe: [
        { inventoryItemId: "inv_dough", qtyRequired: 1, wastePct: 0 },
        { inventoryItemId: "inv_mozzarella", qtyRequired: 140, wastePct: 2 },
      ],
      createdAt: nowIso,
    },
    {
      id: "prd_grilled_chicken",
      locationId: locCenterId,
      name: "Fileto Pule në Zgarë",
      sku: "POS-KUZ-03",
      barcode: "8600002003",
      category: "Pjata Kryesore",
      station: "kitchen",
      price: 9.5,
      isActive: true,
      recipe: [
        { inventoryItemId: "inv_chicken", qtyRequired: 260, wastePct: 4 },
        { inventoryItemId: "inv_salad_veg", qtyRequired: 140, wastePct: 4 },
      ],
      createdAt: nowIso,
    },
    {
      id: "prd_beef_steak",
      locationId: locCenterId,
      name: "Biftek Viçi në Zgarë",
      sku: "POS-KUZ-04",
      barcode: "8600002004",
      category: "Pjata Kryesore",
      station: "kitchen",
      price: 16.5,
      isActive: true,
      recipe: [
        { inventoryItemId: "inv_beef", qtyRequired: 280, wastePct: 5 },
        { inventoryItemId: "inv_salad_veg", qtyRequired: 150, wastePct: 4 },
      ],
      createdAt: nowIso,
    },
    {
      id: "prd_tiramisu",
      locationId: locCenterId,
      name: "Tiramisu Shtëpie",
      sku: "POS-KUZ-05",
      barcode: "8600002005",
      category: "Ëmbëlsira",
      station: "kitchen",
      price: 4.2,
      isActive: true,
      recipe: [{ inventoryItemId: "inv_tiramisu", qtyRequired: 1, wastePct: 0 }],
      createdAt: nowIso,
    },
  ];

  const fixedMenus: FixedMenu[] = [
    {
      id: "fmenu_gala",
      locationId: locCenterId,
      name: "Menu Gala & Dasmë Premium",
      description:
        "Menu e plotë festive me 3 pjata dhe pije për çdo të ftuar (Sallatë Fshati, Biftek Viçi, Tiramisu, Verë e Kuqe & Ujë).",
      pricingMode: "PER_PERSON",
      price: 32.0,
      isActive: true,
      items: [
        {
          productId: "prd_village_salad",
          productName: "Sallatë Fshati Tradicionale",
          station: "kitchen",
          qtyPerUnit: 0.5,
        },
        {
          productId: "prd_beef_steak",
          productName: "Biftek Viçi në Zgarë",
          station: "kitchen",
          qtyPerUnit: 1,
        },
        {
          productId: "prd_tiramisu",
          productName: "Tiramisu Shtëpie",
          station: "kitchen",
          qtyPerUnit: 1,
        },
        {
          productId: "prd_wine_glass",
          productName: "Gotë Verë e Kuqe",
          station: "bar",
          qtyPerUnit: 1,
        },
        {
          productId: "prd_water",
          productName: "Ujë Natyral 0.5L",
          station: "bar",
          qtyPerUnit: 1,
        },
      ],
      createdAt: nowIso,
    },
    {
      id: "fmenu_birthday",
      locationId: locCenterId,
      name: "Menu Ditëlindje & Festa Familjare",
      description:
        "Paketë ideale për ditëlindje dhe darka grupi me antipastë, pjatë pule/pice, ëmbëlsirë dhe pije freskuese.",
      pricingMode: "PER_PERSON",
      price: 21.0,
      isActive: true,
      items: [
        {
          productId: "prd_village_salad",
          productName: "Sallatë Fshati Tradicionale",
          station: "kitchen",
          qtyPerUnit: 0.5,
        },
        {
          productId: "prd_grilled_chicken",
          productName: "Fileto Pule në Zgarë",
          station: "kitchen",
          qtyPerUnit: 1,
        },
        {
          productId: "prd_tiramisu",
          productName: "Tiramisu Shtëpie",
          station: "kitchen",
          qtyPerUnit: 1,
        },
        {
          productId: "prd_cola",
          productName: "Coca-Cola 0.33L",
          station: "bar",
          qtyPerUnit: 1,
        },
        {
          productId: "prd_water",
          productName: "Ujë Natyral 0.5L",
          station: "bar",
          qtyPerUnit: 1,
        },
      ],
      createdAt: nowIso,
    },
    {
      id: "fmenu_corp_flat",
      locationId: locCenterId,
      name: "Paketa Koktej Korporate (Çmim Fiks)",
      description:
        "Paketë me çmim fiks për evente biznesi & prezantime (deri në 25 persona) me kokteje, pica artizanale dhe sallata.",
      pricingMode: "FLAT",
      price: 380.0,
      isActive: true,
      items: [
        {
          productId: "prd_spritz",
          productName: "Aperol Spritz",
          station: "bar",
          qtyPerUnit: 25,
        },
        {
          productId: "prd_water",
          productName: "Ujë Natyral 0.5L",
          station: "bar",
          qtyPerUnit: 25,
        },
        {
          productId: "prd_pizza_margherita",
          productName: "Picë Margarita Artizanale",
          station: "kitchen",
          qtyPerUnit: 12,
        },
        {
          productId: "prd_village_salad",
          productName: "Sallatë Fshati Tradicionale",
          station: "kitchen",
          qtyPerUnit: 8,
        },
      ],
      createdAt: nowIso,
    },
  ];

  const earlierIso = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const oneHourAgoIso = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

  const orders: Order[] = [
    {
      id: "ord_seed_1001",
      orderNumber: "ORD-1001",
      locationId: locCenterId,
      tableName: "Tavolina 2",
      guestCount: 4,
      status: "COMPLETED",
      roundCount: 1,
      stockDeducted: true,
      note: "Pa qepë te sallata",
      items: [
        {
          id: "oli_1",
          productId: "prd_beef_steak",
          productName: "Biftek Viçi në Zgarë",
          station: "kitchen",
          qty: 2,
          unitPrice: 16.5,
          unitCost: 5.21,
          lineRevenue: 33.0,
          lineCost: 10.42,
          roundNumber: 1,
          addedAt: earlierIso,
          addedByName: "Kamarier 1 — Andi Hoxha",
        },
        {
          id: "oli_2",
          productId: "prd_village_salad",
          productName: "Sallatë Fshati Tradicionale",
          station: "kitchen",
          qty: 1,
          unitPrice: 5.5,
          unitCost: 1.76,
          lineRevenue: 5.5,
          lineCost: 1.76,
          roundNumber: 1,
          addedAt: earlierIso,
          addedByName: "Kamarier 1 — Andi Hoxha",
        },
        {
          id: "oli_3",
          productId: "prd_wine_glass",
          productName: "Gotë Verë e Kuqe",
          station: "bar",
          qty: 2,
          unitPrice: 4.5,
          unitCost: 1.68,
          lineRevenue: 9.0,
          lineCost: 3.36,
          roundNumber: 1,
          addedAt: earlierIso,
          addedByName: "Kamarier 1 — Andi Hoxha",
        },
        {
          id: "oli_4",
          productId: "prd_water",
          productName: "Ujë Natyral 0.5L",
          station: "bar",
          qty: 2,
          unitPrice: 1.0,
          unitCost: 0.28,
          lineRevenue: 2.0,
          lineCost: 0.56,
          roundNumber: 1,
          addedAt: earlierIso,
          addedByName: "Kamarier 1 — Andi Hoxha",
        },
      ],
      totalRevenue: 49.5,
      totalCost: 16.1,
      totalProfit: 33.4,
      createdByUserId: "usr_waiter_1",
      createdByName: "Kamarier 1 — Andi Hoxha",
      createdByRole: "waiter",
      closedByUserId: "usr_cashier_1",
      closedByName: "Arkëtar 1 — Elira Basha",
      createdAt: earlierIso,
      completedAt: oneHourAgoIso,
    },
    {
      id: "ord_seed_1002",
      orderNumber: "ORD-1002",
      locationId: locCenterId,
      tableName: "Tavolina 5",
      guestCount: 3,
      status: "COMPLETED",
      roundCount: 1,
      stockDeducted: true,
      note: "",
      items: [
        {
          id: "oli_5",
          productId: "prd_pizza_margherita",
          productName: "Picë Margarita Artizanale",
          station: "kitchen",
          qty: 2,
          unitPrice: 7.5,
          unitCost: 1.76,
          lineRevenue: 15.0,
          lineCost: 3.52,
          roundNumber: 1,
          addedAt: oneHourAgoIso,
          addedByName: "Kamarier 2 — Bora Dervishi",
        },
        {
          id: "oli_6",
          productId: "prd_beer",
          productName: "Birrë Korça 0.33L",
          station: "bar",
          qty: 3,
          unitPrice: 2.8,
          unitCost: 0.9,
          lineRevenue: 8.4,
          lineCost: 2.7,
          roundNumber: 1,
          addedAt: oneHourAgoIso,
          addedByName: "Kamarier 2 — Bora Dervishi",
        },
      ],
      totalRevenue: 23.4,
      totalCost: 6.22,
      totalProfit: 17.18,
      createdByUserId: "usr_waiter_2",
      createdByName: "Kamarier 2 — Bora Dervishi",
      createdByRole: "waiter",
      closedByUserId: "usr_waiter_2",
      closedByName: "Kamarier 2 — Bora Dervishi",
      createdAt: oneHourAgoIso,
      completedAt: nowIso,
    },
    {
      id: "ord_seed_1003",
      orderNumber: "ORD-1003",
      locationId: locCenterId,
      tableName: "Tavolina 3",
      guestCount: 2,
      status: "OPEN",
      roundCount: 1,
      stockDeducted: true,
      note: "Akull ekstra te Aperol Spritz",
      items: [
        {
          id: "oli_7",
          productId: "prd_spritz",
          productName: "Aperol Spritz",
          station: "bar",
          qty: 2,
          unitPrice: 5.5,
          unitCost: 2.2,
          lineRevenue: 11.0,
          lineCost: 4.4,
          roundNumber: 1,
          addedAt: nowIso,
          addedByName: "Kamarier 1 — Andi Hoxha",
        },
        {
          id: "oli_8",
          productId: "prd_grilled_chicken",
          productName: "Fileto Pule në Zgarë",
          station: "kitchen",
          qty: 2,
          unitPrice: 9.5,
          unitCost: 2.41,
          lineRevenue: 19.0,
          lineCost: 4.82,
          roundNumber: 1,
          addedAt: nowIso,
          addedByName: "Kamarier 1 — Andi Hoxha",
        },
      ],
      totalRevenue: 30.0,
      totalCost: 9.22,
      totalProfit: 20.78,
      createdByUserId: "usr_waiter_1",
      createdByName: "Kamarier 1 — Andi Hoxha",
      createdByRole: "waiter",
      createdAt: nowIso,
      completedAt: null,
    },
  ];

  const events: EventBooking[] = [
    {
      id: "evt_seed_101",
      eventNumber: "EVT-101",
      locationId: locCenterId,
      title: "Ditëlindje — Familja Hoxha",
      clientName: "Besnik Hoxha",
      clientPhone: "+355 69 441 8820",
      hallName: "Salla VIP",
      eventDate: tomorrowStr,
      eventTime: "19:30",
      guestCount: 30,
      status: "PLANNED",
      fixedMenuId: "fmenu_birthday",
      fixedMenuName: "Menu Ditëlindje & Festa Familjare",
      pricingMode: "PER_PERSON",
      menuUnitPrice: 21.0,
      menuPackageItems: fixedMenus[1].items,
      extraItems: [],
      depositAmount: 150.0,
      notes: "Tavolinë e gjatë festive, torta vjen në orën 21:30.",
      prepDispatched: false,
      stockDeducted: false,
      menuRevenue: 630.0,
      extrasRevenue: 0,
      totalRevenue: 630.0,
      totalCost: 195.0,
      totalProfit: 435.0,
      createdByUserId: "usr_manager_1",
      createdByName: "Menaxher 1 — Erlin",
      createdAt: nowIso,
      completedAt: null,
    },
    {
      id: "evt_seed_100",
      eventNumber: "EVT-100",
      locationId: locCenterId,
      title: "Drekë Biznesi — Studio Arkitekturore",
      clientName: "Alban Bregu",
      clientPhone: "+355 68 220 9911",
      hallName: "Veranda e Mbyllur",
      eventDate: todayStr,
      eventTime: "13:30",
      guestCount: 15,
      status: "COMPLETED",
      fixedMenuId: "fmenu_gala",
      fixedMenuName: "Menu Gala & Dasmë Premium",
      pricingMode: "PER_PERSON",
      menuUnitPrice: 32.0,
      menuPackageItems: fixedMenus[0].items,
      extraItems: [],
      depositAmount: 100.0,
      notes: "Faturë e plotë pas përfundimit të drekës.",
      prepDispatched: true,
      stockDeducted: true,
      menuRevenue: 480.0,
      extrasRevenue: 0,
      totalRevenue: 480.0,
      totalCost: 158.4,
      totalProfit: 321.6,
      createdByUserId: "usr_manager_1",
      createdByName: "Menaxher 1 — Erlin",
      createdAt: earlierIso,
      completedAt: oneHourAgoIso,
    },
  ];

  return {
    version: 2,
    showDefaultLoginHint: true,
    business: {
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
    },
    alertSettings: {
      enableInApp: true,
      webhookUrl: "",
      notificationEmail: "",
    },
    locations: [
      {
        id: locCenterId,
        name: "Restorant & Bar Qendër — Tiranë",
        address: "Rr. Ibrahim Rugova, Tiranë",
        type: "restaurant",
        isActive: true,
        createdAt: nowIso,
      },
      {
        id: locBllokuId,
        name: "Pika Blloku — Lounge & Verandë",
        address: "Rr. Brigada VIII, Bllok, Tiranë",
        type: "hybrid",
        isActive: true,
        createdAt: nowIso,
      },
    ],
    users,
    suppliers: [
      {
        id: supFoodId,
        name: "AgroFresco Albania",
        contactName: "Ilir Gjoka",
        phone: "+355 69 310 2200",
        email: "porosi@agrofresco.al",
        notes: "Furnizim çdo mëngjes ora 08:00 (mish, perime, bulmet).",
        createdAt: nowIso,
      },
      {
        id: supDrinkId,
        name: "Tirana Beverage & Coffee",
        contactName: "Gentiana Pasha",
        phone: "+355 68 500 7700",
        email: "shitje@tiranabev.al",
        notes: "Kafe ekspres, ujë, pije freskuese, birra dhe verëra.",
        createdAt: nowIso,
      },
    ],
    inventory,
    products,
    orders,
    ledger: [
      {
        id: "led_seed_1",
        locationId: locCenterId,
        inventoryItemId: "inv_beef",
        inventoryItemName: "Fileto Viçi e Freskët",
        baseUnit: "g",
        type: "SALE",
        qtyDelta: -588,
        balanceAfter: 7400,
        unitCostSnapshot: 0.016,
        referenceId: "ORD-1001",
        note: "Shitje POS ORD-1001 (Tavolina 2)",
        createdByName: "Kamarier 1 — Andi Hoxha",
        createdAt: earlierIso,
      },
      {
        id: "led_seed_2",
        locationId: locCenterId,
        inventoryItemId: "inv_beer",
        inventoryItemName: "Birrë Korça Bjonde 0.33L",
        baseUnit: "pcs",
        type: "SALE",
        qtyDelta: -3,
        balanceAfter: 18,
        unitCostSnapshot: 0.9,
        referenceId: "ORD-1002",
        note: "Shitje POS ORD-1002 (Tavolina 5)",
        createdByName: "Kamarier 2 — Bora Dervishi",
        createdAt: oneHourAgoIso,
      },
    ],
    purchaseOrders: [],
    alerts: [
      {
        id: "alt_seed_beer",
        locationId: locCenterId,
        inventoryItemId: "inv_beer",
        inventoryItemName: "Birrë Korça Bjonde 0.33L",
        status: "OPEN",
        severity: "LOW",
        message:
          "Birrë Korça Bjonde 0.33L ka rënë nën pragun minimal (18 copë / min 24 copë).",
        onHandSnapshot: 18,
        reorderPointSnapshot: 24,
        createdAt: oneHourAgoIso,
        resolvedAt: null,
      },
    ],
    fixedMenus,
    events,
    counters: {
      orderSeq: 1004,
      poSeq: 201,
      eventSeq: 102,
    },
  };
}

function normalizeRole(rawRole: unknown, username = ""): UserRole {
  if (rawRole === "manager") return "manager";
  if (rawRole === "waiter") return "waiter";
  if (rawRole === "cashier") return "cashier";
  const u = username.toLowerCase();
  if (u.includes("waiter") || u.includes("kamarier")) return "waiter";
  if (u === "admin" || u.includes("menaxher") || u.includes("manager")) {
    return "manager";
  }
  return "cashier";
}

function normalizeLoadedState(raw: Partial<AppDatabaseState>): AppDatabaseState {
  const seed = createInitialSeedState();

  const business = {
    ...seed.business,
    ...(raw.business || {}),
    printers: {
      ...seed.business.printers,
      ...(raw.business?.printers || {}),
    },
  };

  const shouldUpgradeDefaultDemoPin =
    (raw.version ?? 2) < 3 && raw.showDefaultLoginHint === true;

  const users: UserAccount[] = Array.isArray(raw.users) && raw.users.length > 0
    ? raw.users.map((u) => {
        const nextHash =
          shouldUpgradeDefaultDemoPin &&
          u.role === "manager" &&
          verifyPassword("admin123", u.passwordHash)
            ? hashPassword("0000")
            : u.passwordHash;
        return {
          ...u,
          passwordHash: nextHash,
          role: normalizeRole(u.role, u.username),
          assignedLocationId: u.assignedLocationId ?? null,
          isActive: u.isActive !== false,
        };
      })
    : seed.users;

  const products: Product[] = Array.isArray(raw.products)
    ? raw.products.map((p) => ({
        ...p,
        station:
          p.station === "bar" || p.station === "kitchen"
            ? p.station
            : inferStationFromCategory(p.category || "", p.name || ""),
        recipe: Array.isArray(p.recipe) ? p.recipe : [],
      }))
    : seed.products;

  const productStationMap = new Map<string, PrintStation>(
    products.map((p) => [p.id, p.station])
  );

  const orders: Order[] = Array.isArray(raw.orders)
    ? raw.orders.map((o) => ({
        ...o,
        tableName: o.tableName || "BANAK",
        guestCount:
          typeof o.guestCount === "number" && o.guestCount >= 1
            ? Math.round(o.guestCount)
            : 1,
        roundCount:
          typeof o.roundCount === "number" && o.roundCount >= 1
            ? o.roundCount
            : 1,
        stockDeducted: o.stockDeducted !== false,
        createdByRole: normalizeRole(o.createdByRole || "waiter", o.createdByName),
        items: Array.isArray(o.items)
          ? o.items.map((it, idx) => ({
              ...it,
              id: it.id || `oli_${idx}_${o.id}`,
              station:
                it.station === "bar" || it.station === "kitchen"
                  ? it.station
                  : productStationMap.get(it.productId) ||
                    inferStationFromCategory("", it.productName || ""),
              roundNumber: it.roundNumber || 1,
              addedAt: it.addedAt || o.createdAt,
              addedByName: it.addedByName || o.createdByName,
            }))
          : [],
      }))
    : seed.orders;

  return {
    version: 3,
    showDefaultLoginHint:
      typeof raw.showDefaultLoginHint === "boolean"
        ? raw.showDefaultLoginHint
        : false,
    business,
    alertSettings: {
      ...seed.alertSettings,
      ...(raw.alertSettings || {}),
    },
    locations:
      Array.isArray(raw.locations) && raw.locations.length > 0
        ? raw.locations
        : seed.locations,
    users,
    suppliers: Array.isArray(raw.suppliers) ? raw.suppliers : seed.suppliers,
    inventory: Array.isArray(raw.inventory) ? raw.inventory : seed.inventory,
    products,
    orders,
    ledger: Array.isArray(raw.ledger) ? raw.ledger : [],
    purchaseOrders: Array.isArray(raw.purchaseOrders) ? raw.purchaseOrders : [],
    alerts: Array.isArray(raw.alerts) ? raw.alerts : [],
    fixedMenus: Array.isArray(raw.fixedMenus)
      ? raw.fixedMenus
      : seed.fixedMenus,
    events: Array.isArray(raw.events) ? raw.events : [],
    counters: {
      orderSeq: raw.counters?.orderSeq ?? Math.max(1005, orders.length + 1001),
      poSeq: raw.counters?.poSeq ?? 201,
      eventSeq: raw.counters?.eventSeq ?? 102,
    },
  };
}

/**
 * Non-destructively checks if an existing Cloud Postgres database has a legacy
 * JSONB state table from the earlier Dec 20 deployment and migrates its payload
 * into `inventorypro_v2_state` without altering or dropping any existing table.
 */
async function tryImportLegacyPostgresState(
  client: PoolClient
): Promise<AppDatabaseState | null> {
  try {
    const tablesRes = await client.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name <> 'inventorypro_v2_state'`
    );
    const tableNames = tablesRes.rows.map((r) => r.table_name);
    if (tableNames.length === 0) return null;

    // Check candidate JSONB state tables first (common pattern in single-DB apps)
    for (const candidate of [
      "app_state",
      "inventory_pro_state",
      "inventorypro_state",
      "kv_store",
      "state",
    ]) {
      if (!tableNames.includes(candidate)) continue;
      const colsRes = await client.query<{ column_name: string; data_type: string }>(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1`,
        [candidate]
      );
      const jsonCol = colsRes.rows.find(
        (c) => c.data_type === "jsonb" || c.data_type === "json"
      );
      if (!jsonCol) continue;
      const rowRes = await client.query(
        `SELECT "${jsonCol.column_name}" AS payload FROM "${candidate}" LIMIT 1`
      );
      if (rowRes.rows.length > 0 && rowRes.rows[0].payload) {
        const legacyObj =
          typeof rowRes.rows[0].payload === "string"
            ? JSON.parse(rowRes.rows[0].payload)
            : rowRes.rows[0].payload;
        if (
          legacyObj &&
          typeof legacyObj === "object" &&
          (Array.isArray(legacyObj.products) ||
            Array.isArray(legacyObj.inventory) ||
            Array.isArray(legacyObj.users))
        ) {
          return normalizeLoadedState(legacyObj);
        }
      }
    }
  } catch (err) {
    console.warn("[InventoryPro] Legacy Postgres check skipped:", err);
  }
  return null;
}

async function ensurePostgresInitialized(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS inventorypro_v2_state (
      id TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const existing = await client.query(
    `SELECT id FROM inventorypro_v2_state WHERE id = 'main' LIMIT 1`
  );
  if (existing.rows.length === 0) {
    const imported = await tryImportLegacyPostgresState(client);
    const initial = imported ?? createInitialSeedState();
    await client.query(
      `INSERT INTO inventorypro_v2_state (id, payload, updated_at)
       VALUES ('main', $1::jsonb, NOW())
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(initial)]
    );
  }
}

export async function readDbState(): Promise<AppDatabaseState> {
  const pool = getPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await ensurePostgresInitialized(client);
      const res = await client.query<{ payload: AppDatabaseState }>(
        `SELECT payload FROM inventorypro_v2_state WHERE id = 'main' LIMIT 1`
      );
      return normalizeLoadedState(res.rows[0]?.payload || {});
    } finally {
      client.release();
    }
  }

  const filePath = getLocalDbFilePath();
  if (!fs.existsSync(filePath)) {
    const seed = createInitialSeedState();
    fs.writeFileSync(filePath, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return normalizeLoadedState(raw);
  } catch {
    const seed = createInitialSeedState();
    fs.writeFileSync(filePath, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
}

export async function mutateDbState<T>(
  mutator: (state: AppDatabaseState) => Promise<T> | T
): Promise<T> {
  const pool = getPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await ensurePostgresInitialized(client);
      await client.query("BEGIN");
      const res = await client.query<{ payload: AppDatabaseState }>(
        `SELECT payload FROM inventorypro_v2_state WHERE id = 'main' FOR UPDATE`
      );
      const state = normalizeLoadedState(res.rows[0]?.payload || {});
      const result = await mutator(state);
      await client.query(
        `UPDATE inventorypro_v2_state
         SET payload = $1::jsonb, updated_at = NOW()
         WHERE id = 'main'`,
        [JSON.stringify(state)]
      );
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  // Serialize local mutations with an in-process queue + atomic rename
  const prevLock = globalThis.__inventoryProLocalLock ?? Promise.resolve();
  let releaseLock!: () => void;
  const nextLock = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  globalThis.__inventoryProLocalLock = prevLock.then(() => nextLock);

  await prevLock;
  try {
    const state = await readDbState();
    const result = await mutator(state);
    const filePath = getLocalDbFilePath();
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
    fs.renameSync(tmpPath, filePath);
    return result;
  } finally {
    releaseLock();
  }
}

export function computeProductCostAndPortions(
  product: Product,
  invMap: Map<string, InventoryItem>
): Product {
  let recipeCost = 0;
  let minPortions: number | null =
    product.recipe.length > 0 ? Number.POSITIVE_INFINITY : null;

  const enrichedRecipe = product.recipe.map((r) => {
    const inv = invMap.get(r.inventoryItemId);
    const effectiveQty = r.qtyRequired * (1 + (r.wastePct || 0) / 100);
    const unitCost = inv ? inv.unitCost : 0;
    recipeCost += effectiveQty * unitCost;

    if (minPortions !== null) {
      if (!inv || effectiveQty <= 0) {
        minPortions = 0;
      } else {
        const portions = Math.floor(inv.onHand / effectiveQty);
        minPortions = Math.min(minPortions, Math.max(0, portions));
      }
    }

    return {
      ...r,
      inventoryItemName: inv?.name ?? "Artikull i fshirë",
      baseUnit: inv?.baseUnit ?? "pcs",
      unitCost,
    };
  });

  if (minPortions === Number.POSITIVE_INFINITY) {
    minPortions = null;
  }

  const profitPerUnit = product.price - recipeCost;
  const marginPct =
    product.price > 0 ? Math.round((profitPerUnit / product.price) * 100) : 0;

  return {
    ...product,
    recipe: enrichedRecipe,
    recipeCost: Number(recipeCost.toFixed(4)),
    profitPerUnit: Number(profitPerUnit.toFixed(4)),
    marginPct,
    availablePortions: minPortions,
  };
}

export function enrichLocationProducts(
  state: AppDatabaseState,
  locationId: string
): Product[] {
  const invMap = new Map(
    state.inventory
      .filter((i) => i.locationId === locationId)
      .map((i) => [i.id, i])
  );
  return state.products
    .filter((p) => p.locationId === locationId)
    .map((p) => computeProductCostAndPortions(p, invMap));
}

export function enrichLocationInventory(
  state: AppDatabaseState,
  locationId: string
): InventoryItem[] {
  const supMap = new Map(state.suppliers.map((s) => [s.id, s.name]));
  return state.inventory
    .filter((i) => i.locationId === locationId)
    .map((i) => ({
      ...i,
      supplierName: i.supplierId ? supMap.get(i.supplierId) ?? null : null,
    }));
}

export function syncInventoryAlert(
  state: AppDatabaseState,
  item: InventoryItem,
  nowIso = new Date().toISOString()
): void {
  const existingOpen = state.alerts.find(
    (a) =>
      a.locationId === item.locationId &&
      a.inventoryItemId === item.id &&
      a.status === "OPEN"
  );

  if (item.onHand <= item.reorderPoint) {
    const severity =
      item.onHand <= 0 || item.onHand <= item.reorderPoint * 0.4
        ? "CRITICAL"
        : "LOW";
    const message = `${item.name} ka rënë në ${Number(item.onHand.toFixed(2))} ${item.baseUnit} (pragu minimal: ${item.reorderPoint} ${item.baseUnit}).`;

    if (existingOpen) {
      existingOpen.severity = severity;
      existingOpen.message = message;
      existingOpen.onHandSnapshot = item.onHand;
      existingOpen.reorderPointSnapshot = item.reorderPoint;
    } else if (state.alertSettings.enableInApp) {
      state.alerts.unshift({
        id: makeId("alt"),
        locationId: item.locationId,
        inventoryItemId: item.id,
        inventoryItemName: item.name,
        status: "OPEN",
        severity,
        message,
        onHandSnapshot: item.onHand,
        reorderPointSnapshot: item.reorderPoint,
        createdAt: nowIso,
        resolvedAt: null,
      });
    }
  } else if (existingOpen) {
    existingOpen.status = "RESOLVED";
    existingOpen.resolvedAt = nowIso;
  }
}

/**
 * Applies product quantity deltas to inventory according to each product's recipe.
 * `productQtyDeltas`: positive qty means SOLD/CONSUMED (deducts stock);
 * negative qty means RESTORED/VOIDED (returns stock to inventory).
 */
export function applyRecipeStockConsumption(params: {
  state: AppDatabaseState;
  locationId: string;
  productQtyDeltas: Array<{ productId: string; qtyDelta: number }>;
  ledgerType: LedgerEntry["type"];
  referenceId: string;
  note: string;
  actorName: string;
  nowIso?: string;
}): void {
  const {
    state,
    locationId,
    productQtyDeltas,
    ledgerType,
    referenceId,
    note,
    actorName,
    nowIso = new Date().toISOString(),
  } = params;

  const prodMap = new Map(
    state.products
      .filter((p) => p.locationId === locationId)
      .map((p) => [p.id, p])
  );
  const invMap = new Map(
    state.inventory
      .filter((i) => i.locationId === locationId)
      .map((i) => [i.id, i])
  );

  // Aggregate total ingredient consumption delta per inventoryItemId
  const ingredientConsumption = new Map<string, number>();

  for (const { productId, qtyDelta } of productQtyDeltas) {
    if (!qtyDelta) continue;
    const product = prodMap.get(productId);
    if (!product || product.recipe.length === 0) continue;

    for (const r of product.recipe) {
      const perUnit = r.qtyRequired * (1 + (r.wastePct || 0) / 100);
      const consumed = perUnit * qtyDelta;
      ingredientConsumption.set(
        r.inventoryItemId,
        (ingredientConsumption.get(r.inventoryItemId) ?? 0) + consumed
      );
    }
  }

  for (const [invId, consumedQty] of ingredientConsumption.entries()) {
    if (Math.abs(consumedQty) < 0.0001) continue;
    const item = invMap.get(invId);
    if (!item) continue;

    const stockDelta = Number((-consumedQty).toFixed(4));
    item.onHand = Number(Math.max(0, item.onHand + stockDelta).toFixed(4));
    item.updatedAt = nowIso;

    state.ledger.unshift({
      id: makeId("led"),
      locationId,
      inventoryItemId: item.id,
      inventoryItemName: item.name,
      baseUnit: item.baseUnit,
      type: ledgerType,
      qtyDelta: stockDelta,
      balanceAfter: item.onHand,
      unitCostSnapshot: item.unitCost,
      referenceId,
      note,
      createdByName: actorName,
      createdAt: nowIso,
    });

    syncInventoryAlert(state, item, nowIso);
  }
}

export async function attachOrderQr(
  state: AppDatabaseState,
  order: Order
): Promise<Order> {
  const taxRate = state.business.taxRatePct || 0;
  const taxAmount =
    taxRate > 0
      ? Number(
          (order.totalRevenue - order.totalRevenue / (1 + taxRate / 100)).toFixed(2)
        )
      : 0;

  const qr = await generateReceiptQr({
    business: state.business,
    documentType: "POS_RECEIPT",
    orderNumber: order.orderNumber,
    tableOrHall: order.tableName,
    guestCount: order.guestCount,
    totalAmount: order.totalRevenue,
    taxAmount,
    timestampIso: order.completedAt || order.createdAt,
    operatorName: order.closedByName || order.createdByName,
  });

  order.qrPayload = qr.payload;
  order.qrVerificationCode = qr.verificationCode;
  order.qrSvg = qr.svg;
  return order;
}

export async function attachEventQr(
  state: AppDatabaseState,
  event: EventBooking
): Promise<EventBooking> {
  const taxRate = state.business.taxRatePct || 0;
  const taxAmount =
    taxRate > 0
      ? Number(
          (event.totalRevenue - event.totalRevenue / (1 + taxRate / 100)).toFixed(2)
        )
      : 0;

  const qr = await generateReceiptQr({
    business: state.business,
    documentType: "EVENT_RECEIPT",
    orderNumber: event.eventNumber,
    tableOrHall: `${event.hallName} — ${event.title}`,
    guestCount: event.guestCount,
    totalAmount: event.totalRevenue,
    taxAmount,
    timestampIso: event.completedAt || event.createdAt,
    operatorName: event.createdByName,
  });

  event.qrPayload = qr.payload;
  event.qrVerificationCode = qr.verificationCode;
  event.qrSvg = qr.svg;
  return event;
}

/**
 * Multi-Station Print Routing Builder:
 * - Bar Printer: receives all drink items (`station === "bar"`) from the submitted round.
 * - Kitchen Printer: receives all food items (`station === "kitchen"`) from the submitted round.
 * - Client Printer: receives the complete, consolidated table receipt (all drinks + food across all rounds) + QR code.
 */
export async function buildOrderRoutedTickets(params: {
  state: AppDatabaseState;
  order: Order;
  submittedItems: OrderLineItem[];
  roundNumber: number;
  actor: SafeUser;
}): Promise<{
  barTicket: RoutedStationTicket | null;
  kitchenTicket: RoutedStationTicket | null;
  clientReceipt: RoutedStationTicket;
}> {
  const { state, order, submittedItems, roundNumber, actor } = params;
  await attachOrderQr(state, order);

  const nowIso = new Date().toISOString();
  const taxRatePct = state.business.taxRatePct || 0;

  const toStationItems = (lines: OrderLineItem[]): StationTicketItem[] => {
    const grouped = new Map<string, StationTicketItem>();
    for (const l of lines) {
      const key = `${l.productId}__${l.unitPrice}__${l.station}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.qty = Number((existing.qty + l.qty).toFixed(2));
        existing.lineTotal = Number((existing.lineTotal + l.lineRevenue).toFixed(2));
      } else {
        grouped.set(key, {
          productId: l.productId,
          productName: l.productName,
          station: l.station,
          qty: l.qty,
          unitPrice: l.unitPrice,
          lineTotal: Number(l.lineRevenue.toFixed(2)),
          roundNumber: l.roundNumber,
        });
      }
    }
    return Array.from(grouped.values());
  };

  const barLines = submittedItems.filter((i) => i.station === "bar");
  const kitchenLines = submittedItems.filter((i) => i.station === "kitchen");

  const barTicket: RoutedStationTicket | null =
    barLines.length > 0
      ? {
          ticketId: makeId("tkt_bar"),
          station: "bar",
          printerName: state.business.printers.barPrinterName,
          orderId: order.id,
          orderNumber: order.orderNumber,
          tableName: order.tableName,
          guestCount: order.guestCount,
          roundNumber,
          staffName: actor.fullName,
          staffRole: actor.role,
          note: order.note,
          createdAt: nowIso,
          items: toStationItems(barLines),
          subtotal: Number(
            barLines.reduce((s, i) => s + i.lineRevenue, 0).toFixed(2)
          ),
          taxRatePct: 0,
          taxAmount: 0,
          total: Number(
            barLines.reduce((s, i) => s + i.lineRevenue, 0).toFixed(2)
          ),
        }
      : null;

  const kitchenTicket: RoutedStationTicket | null =
    kitchenLines.length > 0
      ? {
          ticketId: makeId("tkt_kuz"),
          station: "kitchen",
          printerName: state.business.printers.kitchenPrinterName,
          orderId: order.id,
          orderNumber: order.orderNumber,
          tableName: order.tableName,
          guestCount: order.guestCount,
          roundNumber,
          staffName: actor.fullName,
          staffRole: actor.role,
          note: order.note,
          createdAt: nowIso,
          items: toStationItems(kitchenLines),
          subtotal: Number(
            kitchenLines.reduce((s, i) => s + i.lineRevenue, 0).toFixed(2)
          ),
          taxRatePct: 0,
          taxAmount: 0,
          total: Number(
            kitchenLines.reduce((s, i) => s + i.lineRevenue, 0).toFixed(2)
          ),
        }
      : null;

  const total = Number(order.totalRevenue.toFixed(2));
  const taxAmount =
    taxRatePct > 0
      ? Number((total - total / (1 + taxRatePct / 100)).toFixed(2))
      : 0;
  const subtotal = Number((total - taxAmount).toFixed(2));

  const clientReceipt: RoutedStationTicket = {
    ticketId: makeId("tkt_cli"),
    station: "client",
    printerName: state.business.printers.clientPrinterName,
    orderId: order.id,
    orderNumber: order.orderNumber,
    tableName: order.tableName,
    guestCount: order.guestCount,
    roundNumber: order.roundCount,
    staffName: order.closedByName || order.createdByName,
    staffRole: order.createdByRole,
    note: order.note,
    createdAt: order.completedAt || nowIso,
    items: toStationItems(order.items),
    subtotal,
    taxRatePct,
    taxAmount,
    total,
    qrPayload: order.qrPayload,
    qrVerificationCode: order.qrVerificationCode,
    qrSvg: order.qrSvg,
  };

  return { barTicket, kitchenTicket, clientReceipt };
}

export function buildDashboardMetrics(
  state: AppDatabaseState,
  locationId: string,
  days: number
) {
  const now = new Date();
  const cutoffMs =
    days >= 3650
      ? 0
      : days === 1
      ? new Date(todayIsoDate(now) + "T00:00:00").getTime()
      : now.getTime() - days * 24 * 60 * 60 * 1000;

  const completedOrders = state.orders.filter((o) => {
    if (o.locationId !== locationId || o.status !== "COMPLETED") return false;
    const ts = new Date(o.completedAt || o.createdAt).getTime();
    return ts >= cutoffMs;
  });

  const completedEvents = state.events.filter((e) => {
    if (e.locationId !== locationId || e.status !== "COMPLETED") return false;
    const ts = new Date(e.completedAt || `${e.eventDate}T12:00:00`).getTime();
    return ts >= cutoffMs;
  });

  const posRevenue = completedOrders.reduce((s, o) => s + o.totalRevenue, 0);
  const posCost = completedOrders.reduce((s, o) => s + o.totalCost, 0);
  const eventsRevenue = completedEvents.reduce((s, e) => s + e.totalRevenue, 0);
  const eventsCost = completedEvents.reduce((s, e) => s + e.totalCost, 0);

  const revenue = Number((posRevenue + eventsRevenue).toFixed(2));
  const cogs = Number((posCost + eventsCost).toFixed(2));
  const grossProfit = Number((revenue - cogs).toFixed(2));
  const grossMarginPct =
    revenue > 0 ? Math.round((grossProfit / revenue) * 100) : 0;

  const posGuests = completedOrders.reduce((s, o) => s + (o.guestCount || 1), 0);
  const eventGuests = completedEvents.reduce((s, e) => s + (e.guestCount || 0), 0);
  const totalGuests = posGuests + eventGuests;

  const locInv = enrichLocationInventory(state, locationId);
  const lowStockItems = locInv.filter((i) => i.onHand <= i.reorderPoint);

  // Build daily chart points (last min(days, 14) days)
  const chartSpan = days === 1 ? 7 : Math.min(Math.max(days, 7), 14);
  const dailyMap = new Map<
    string,
    { date: string; revenue: number; profit: number; guests: number }
  >();
  for (let i = chartSpan - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = todayIsoDate(d);
    dailyMap.set(key, { date: key, revenue: 0, profit: 0, guests: 0 });
  }

  for (const o of state.orders) {
    if (o.locationId !== locationId || o.status !== "COMPLETED") continue;
    const key = toLocalDateKey(o.completedAt || o.createdAt);
    const slot = dailyMap.get(key);
    if (slot) {
      slot.revenue = Number((slot.revenue + o.totalRevenue).toFixed(2));
      slot.profit = Number((slot.profit + o.totalProfit).toFixed(2));
      slot.guests += o.guestCount || 1;
    }
  }
  for (const e of state.events) {
    if (e.locationId !== locationId || e.status !== "COMPLETED") continue;
    const key = e.completedAt ? toLocalDateKey(e.completedAt) : e.eventDate;
    const slot = dailyMap.get(key);
    if (slot) {
      slot.revenue = Number((slot.revenue + e.totalRevenue).toFixed(2));
      slot.profit = Number((slot.profit + e.totalProfit).toFixed(2));
      slot.guests += e.guestCount || 0;
    }
  }

  // Top products
  const prodAgg = new Map<
    string,
    {
      productId: string;
      productName: string;
      qtySold: number;
      revenue: number;
      profit: number;
    }
  >();
  for (const o of completedOrders) {
    for (const it of o.items) {
      const cur = prodAgg.get(it.productId) || {
        productId: it.productId,
        productName: it.productName,
        qtySold: 0,
        revenue: 0,
        profit: 0,
      };
      cur.qtySold += it.qty;
      cur.revenue = Number((cur.revenue + it.lineRevenue).toFixed(2));
      cur.profit = Number(
        (cur.profit + (it.lineRevenue - it.lineCost)).toFixed(2)
      );
      prodAgg.set(it.productId, cur);
    }
  }

  // Stock consumption from ledger
  const consAgg = new Map<
    string,
    {
      inventoryItemId: string;
      name: string;
      baseUnit: string;
      qtyConsumed: number;
      totalCost: number;
    }
  >();
  for (const l of state.ledger) {
    if (l.locationId !== locationId) continue;
    const ts = new Date(l.createdAt).getTime();
    if (ts < cutoffMs) continue;
    if (l.type !== "SALE" && l.type !== "WASTE") continue;
    const consumed = Math.abs(Math.min(0, l.qtyDelta));
    if (consumed <= 0) continue;
    const cur = consAgg.get(l.inventoryItemId) || {
      inventoryItemId: l.inventoryItemId,
      name: l.inventoryItemName,
      baseUnit: l.baseUnit,
      qtyConsumed: 0,
      totalCost: 0,
    };
    cur.qtyConsumed = Number((cur.qtyConsumed + consumed).toFixed(2));
    cur.totalCost = Number(
      (cur.totalCost + consumed * l.unitCostSnapshot).toFixed(2)
    );
    consAgg.set(l.inventoryItemId, cur);
  }

  return {
    summary: {
      revenue,
      posRevenue: Number(posRevenue.toFixed(2)),
      eventsRevenue: Number(eventsRevenue.toFixed(2)),
      cogs,
      grossProfit,
      grossMarginPct,
      orderCount: completedOrders.length,
      eventsCount: completedEvents.length,
      totalGuests,
      lowStockCount: lowStockItems.length,
      openAlertsCount: state.alerts.filter(
        (a) => a.locationId === locationId && a.status === "OPEN"
      ).length,
    },
    dailyChart: Array.from(dailyMap.values()),
    topProducts: Array.from(prodAgg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8),
    stockConsumption: Array.from(consAgg.values())
      .sort((a, b) => b.totalCost - a.totalCost)
      .slice(0, 8),
    lowStockItems,
  };
}

export function buildDailyZReport(
  state: AppDatabaseState,
  locationId: string,
  dateStr: string,
  generatedBy: string
): DailyZReport {
  const targetDate = dateStr || todayIsoDate();
  const location =
    state.locations.find((l) => l.id === locationId) ?? state.locations[0];
  const prodCatMap = new Map(state.products.map((p) => [p.id, p.category]));

  const dayOrders = state.orders.filter((o) => {
    if (o.locationId !== locationId) return false;
    const dKey = toLocalDateKey(o.completedAt || o.createdAt);
    return dKey === targetDate;
  });

  const completedOrders = dayOrders.filter((o) => o.status === "COMPLETED");
  const openOrders = dayOrders.filter((o) => o.status === "OPEN");
  const voidedOrders = dayOrders.filter((o) => o.status === "VOIDED");

  const completedEvents = state.events.filter((e) => {
    if (e.locationId !== locationId || e.status !== "COMPLETED") return false;
    const dKey = e.completedAt ? toLocalDateKey(e.completedAt) : e.eventDate;
    return dKey === targetDate;
  });

  const posGuestsCount = completedOrders.reduce(
    (s, o) => s + (o.guestCount || 1),
    0
  );
  const eventGuestsCount = completedEvents.reduce(
    (s, e) => s + (e.guestCount || 0),
    0
  );
  const totalGuestArrivals = posGuestsCount + eventGuestsCount;

  let posRevenue = 0;
  let posCost = 0;
  let barRevenue = 0;
  let kitchenRevenue = 0;

  const itemAgg = new Map<string, ReportItemBreakdown>();
  const waiterAgg = new Map<
    string,
    {
      userId: string;
      fullName: string;
      role: UserRole;
      ordersCount: number;
      guestsServed: number;
      revenue: number;
    }
  >();

  for (const o of completedOrders) {
    posRevenue += o.totalRevenue;
    posCost += o.totalCost;

    const wCur = waiterAgg.get(o.createdByUserId) || {
      userId: o.createdByUserId,
      fullName: o.createdByName,
      role: o.createdByRole || "waiter",
      ordersCount: 0,
      guestsServed: 0,
      revenue: 0,
    };
    wCur.ordersCount += 1;
    wCur.guestsServed += o.guestCount || 1;
    wCur.revenue = Number((wCur.revenue + o.totalRevenue).toFixed(2));
    waiterAgg.set(o.createdByUserId, wCur);

    for (const it of o.items) {
      if (it.station === "bar") {
        barRevenue += it.lineRevenue;
      } else {
        kitchenRevenue += it.lineRevenue;
      }
      const key = `prd_${it.productId}`;
      const cur = itemAgg.get(key) || {
        key,
        name: it.productName,
        category: prodCatMap.get(it.productId) || "POS",
        station: it.station,
        qtySold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      cur.qtySold = Number((cur.qtySold + it.qty).toFixed(2));
      cur.revenue = Number((cur.revenue + it.lineRevenue).toFixed(2));
      cur.cost = Number((cur.cost + it.lineCost).toFixed(2));
      cur.profit = Number((cur.revenue - cur.cost).toFixed(2));
      itemAgg.set(key, cur);
    }
  }

  let eventsRevenue = 0;
  let eventsCost = 0;
  for (const ev of completedEvents) {
    eventsRevenue += ev.totalRevenue;
    eventsCost += ev.totalCost;

    const menuKey = `evt_${ev.id}`;
    const menuLabel = ev.fixedMenuName
      ? `Event: ${ev.title} (${ev.fixedMenuName})`
      : `Event: ${ev.title}`;
    itemAgg.set(menuKey, {
      key: menuKey,
      name: menuLabel,
      category: "Evente & Menu Fikse",
      station: "event",
      qtySold: ev.pricingMode === "PER_PERSON" ? ev.guestCount : 1,
      revenue: Number(ev.totalRevenue.toFixed(2)),
      cost: Number(ev.totalCost.toFixed(2)),
      profit: Number(ev.totalProfit.toFixed(2)),
    });
  }

  const totalRevenue = Number((posRevenue + eventsRevenue).toFixed(2));
  const totalCost = Number((posCost + eventsCost).toFixed(2));
  const totalProfit = Number((totalRevenue - totalCost).toFixed(2));
  const taxRatePct = state.business.taxRatePct || 0;
  const taxAmount =
    taxRatePct > 0
      ? Number(
          (totalRevenue - totalRevenue / (1 + taxRatePct / 100)).toFixed(2)
        )
      : 0;
  const netBeforeTax = Number((totalRevenue - taxAmount).toFixed(2));

  return {
    date: targetDate,
    locationId,
    locationName: location?.name || "Pika Kryesore",
    generatedAt: new Date().toISOString(),
    generatedBy,
    posOrdersCount: completedOrders.length,
    openOrdersCount: openOrders.length,
    voidedOrdersCount: voidedOrders.length,
    eventsCompletedCount: completedEvents.length,
    posGuestsCount,
    eventGuestsCount,
    totalGuestArrivals,
    posRevenue: Number(posRevenue.toFixed(2)),
    eventsRevenue: Number(eventsRevenue.toFixed(2)),
    totalRevenue,
    totalCost,
    totalProfit,
    barRevenue: Number(barRevenue.toFixed(2)),
    kitchenRevenue: Number(kitchenRevenue.toFixed(2)),
    taxRatePct,
    taxAmount,
    netBeforeTax,
    itemsSold: Array.from(itemAgg.values()).sort((a, b) => b.revenue - a.revenue),
    waiterBreakdown: Array.from(waiterAgg.values()).sort(
      (a, b) => b.revenue - a.revenue
    ),
  };
}

export function buildPerWaiterDailyReport(
  state: AppDatabaseState,
  locationId: string,
  dateStr: string,
  waiterId: string
): PerWaiterDailyReport {
  const targetDate = dateStr || todayIsoDate();
  const location =
    state.locations.find((l) => l.id === locationId) ?? state.locations[0];
  const waiter =
    state.users.find((u) => u.id === waiterId) ??
    state.users.find((u) => u.role === "waiter") ??
    state.users[0];
  const prodCatMap = new Map(state.products.map((p) => [p.id, p.category]));

  const waiterOrders = state.orders.filter((o) => {
    if (o.locationId !== locationId) return false;
    if (o.createdByUserId !== waiter.id) return false;
    const dKey = toLocalDateKey(o.completedAt || o.createdAt);
    return dKey === targetDate;
  });

  const completed = waiterOrders.filter((o) => o.status === "COMPLETED");
  const open = waiterOrders.filter((o) => o.status === "OPEN");

  let totalRevenue = 0;
  let barRevenue = 0;
  let kitchenRevenue = 0;
  let guestsServed = 0;
  const itemAgg = new Map<string, ReportItemBreakdown>();

  for (const o of completed) {
    totalRevenue += o.totalRevenue;
    guestsServed += o.guestCount || 1;

    for (const it of o.items) {
      if (it.station === "bar") barRevenue += it.lineRevenue;
      else kitchenRevenue += it.lineRevenue;

      const cur = itemAgg.get(it.productId) || {
        key: it.productId,
        name: it.productName,
        category: prodCatMap.get(it.productId) || "POS",
        station: it.station,
        qtySold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      cur.qtySold = Number((cur.qtySold + it.qty).toFixed(2));
      cur.revenue = Number((cur.revenue + it.lineRevenue).toFixed(2));
      cur.cost = Number((cur.cost + it.lineCost).toFixed(2));
      cur.profit = Number((cur.revenue - cur.cost).toFixed(2));
      itemAgg.set(it.productId, cur);
    }
  }

  return {
    date: targetDate,
    locationId,
    locationName: location?.name || "Pika Kryesore",
    waiterId: waiter.id,
    waiterName: waiter.fullName,
    waiterRole: waiter.role,
    generatedAt: new Date().toISOString(),
    completedOrdersCount: completed.length,
    openOrdersCount: open.length,
    openOrdersValue: Number(
      open.reduce((s, o) => s + o.totalRevenue, 0).toFixed(2)
    ),
    guestsServed,
    totalRevenue: Number(totalRevenue.toFixed(2)),
    barRevenue: Number(barRevenue.toFixed(2)),
    kitchenRevenue: Number(kitchenRevenue.toFixed(2)),
    itemsSold: Array.from(itemAgg.values()).sort((a, b) => b.revenue - a.revenue),
    orders: waiterOrders
      .filter((o) => o.status !== "VOIDED")
      .map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        tableName: o.tableName,
        guestCount: o.guestCount,
        status: o.status,
        totalRevenue: o.totalRevenue,
        createdAt: o.createdAt,
        completedAt: o.completedAt,
      })),
  };
}

export function buildMonthlyRevenueReport(
  state: AppDatabaseState,
  locationId: string,
  monthStr: string
): MonthlyRevenueReport {
  const targetMonth =
    monthStr && /^\d{4}-\d{2}$/.test(monthStr) ? monthStr : currentIsoMonth();
  const [yearNum, monthNum] = targetMonth.split("-").map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();

  const location =
    state.locations.find((l) => l.id === locationId) ?? state.locations[0];
  const prodCatMap = new Map(state.products.map((p) => [p.id, p.category]));

  const dailyMap = new Map<
    string,
    MonthlyRevenueReport["dailyBreakdown"][number]
  >();
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${targetMonth}-${String(d).padStart(2, "0")}`;
    dailyMap.set(key, {
      date: key,
      posRevenue: 0,
      eventsRevenue: 0,
      totalRevenue: 0,
      totalProfit: 0,
      ordersCount: 0,
      eventsCount: 0,
      guestArrivals: 0,
    });
  }

  let posOrdersCount = 0;
  let eventsCompletedCount = 0;
  let posGuestsCount = 0;
  let eventGuestsCount = 0;
  let posRevenue = 0;
  let eventsRevenue = 0;
  let totalCost = 0;

  const itemAgg = new Map<string, ReportItemBreakdown>();
  const waiterAgg = new Map<
    string,
    MonthlyRevenueReport["waiterLeaderboard"][number]
  >();

  for (const o of state.orders) {
    if (o.locationId !== locationId || o.status !== "COMPLETED") continue;
    const dKey = toLocalDateKey(o.completedAt || o.createdAt);
    if (!dKey.startsWith(targetMonth)) continue;

    posOrdersCount += 1;
    posGuestsCount += o.guestCount || 1;
    posRevenue += o.totalRevenue;
    totalCost += o.totalCost;

    const slot = dailyMap.get(dKey);
    if (slot) {
      slot.posRevenue = Number((slot.posRevenue + o.totalRevenue).toFixed(2));
      slot.totalRevenue = Number(
        (slot.posRevenue + slot.eventsRevenue).toFixed(2)
      );
      slot.totalProfit = Number((slot.totalProfit + o.totalProfit).toFixed(2));
      slot.ordersCount += 1;
      slot.guestArrivals += o.guestCount || 1;
    }

    const wCur = waiterAgg.get(o.createdByUserId) || {
      userId: o.createdByUserId,
      fullName: o.createdByName,
      role: o.createdByRole || "waiter",
      ordersCount: 0,
      guestsServed: 0,
      revenue: 0,
    };
    wCur.ordersCount += 1;
    wCur.guestsServed += o.guestCount || 1;
    wCur.revenue = Number((wCur.revenue + o.totalRevenue).toFixed(2));
    waiterAgg.set(o.createdByUserId, wCur);

    for (const it of o.items) {
      const key = `prd_${it.productId}`;
      const cur = itemAgg.get(key) || {
        key,
        name: it.productName,
        category: prodCatMap.get(it.productId) || "POS",
        station: it.station,
        qtySold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      cur.qtySold = Number((cur.qtySold + it.qty).toFixed(2));
      cur.revenue = Number((cur.revenue + it.lineRevenue).toFixed(2));
      cur.cost = Number((cur.cost + it.lineCost).toFixed(2));
      cur.profit = Number((cur.revenue - cur.cost).toFixed(2));
      itemAgg.set(key, cur);
    }
  }

  for (const ev of state.events) {
    if (ev.locationId !== locationId || ev.status !== "COMPLETED") continue;
    const dKey = ev.completedAt ? toLocalDateKey(ev.completedAt) : ev.eventDate;
    if (!dKey.startsWith(targetMonth)) continue;

    eventsCompletedCount += 1;
    eventGuestsCount += ev.guestCount || 0;
    eventsRevenue += ev.totalRevenue;
    totalCost += ev.totalCost;

    const slot = dailyMap.get(dKey);
    if (slot) {
      slot.eventsRevenue = Number(
        (slot.eventsRevenue + ev.totalRevenue).toFixed(2)
      );
      slot.totalRevenue = Number(
        (slot.posRevenue + slot.eventsRevenue).toFixed(2)
      );
      slot.totalProfit = Number((slot.totalProfit + ev.totalProfit).toFixed(2));
      slot.eventsCount += 1;
      slot.guestArrivals += ev.guestCount || 0;
    }

    const menuKey = `fmenu_${ev.fixedMenuId || ev.id}`;
    const label = ev.fixedMenuName || `Event: ${ev.title}`;
    const cur = itemAgg.get(menuKey) || {
      key: menuKey,
      name: label,
      category: "Evente & Menu Fikse",
      station: "event",
      qtySold: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
    };
    cur.qtySold += ev.pricingMode === "PER_PERSON" ? ev.guestCount : 1;
    cur.revenue = Number((cur.revenue + ev.totalRevenue).toFixed(2));
    cur.cost = Number((cur.cost + ev.totalCost).toFixed(2));
    cur.profit = Number((cur.revenue - cur.cost).toFixed(2));
    itemAgg.set(menuKey, cur);
  }

  const totalRevenue = Number((posRevenue + eventsRevenue).toFixed(2));
  const cleanCost = Number(totalCost.toFixed(2));
  const totalProfit = Number((totalRevenue - cleanCost).toFixed(2));
  const grossMarginPct =
    totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

  return {
    month: targetMonth,
    locationId,
    locationName: location?.name || "Pika Kryesore",
    posOrdersCount,
    eventsCompletedCount,
    posGuestsCount,
    eventGuestsCount,
    totalGuestArrivals: posGuestsCount + eventGuestsCount,
    posRevenue: Number(posRevenue.toFixed(2)),
    eventsRevenue: Number(eventsRevenue.toFixed(2)),
    totalRevenue,
    totalCost: cleanCost,
    totalProfit,
    grossMarginPct,
    dailyBreakdown: Array.from(dailyMap.values()),
    topItems: Array.from(itemAgg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 15),
    waiterLeaderboard: Array.from(waiterAgg.values()).sort(
      (a, b) => b.revenue - a.revenue
    ),
  };
}
