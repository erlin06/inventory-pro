import type { BaseUnit, CurrencyCode, PrintStation, UserRole } from "./types";

export function formatMoney(
  amount: number,
  currency: CurrencyCode = "EUR",
  decimals = 2
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("sq-AL", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
  return currency === "ALL" ? `${formatted} Lekë` : `${formatted} €`;
}

export function unitLabel(unit: BaseUnit | string): string {
  if (unit === "pcs") return "copë";
  return unit;
}

export function formatQty(qty: number, unit: BaseUnit | string): string {
  const safe = Number.isFinite(qty) ? qty : 0;
  const formatted = new Intl.NumberFormat("sq-AL", {
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} ${unitLabel(unit)}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("sq-AL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDateOnly(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return "—";
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00`) : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat("sq-AL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatTimeOnly(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("sq-AL", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function roleLabel(role: UserRole | string): string {
  switch (role) {
    case "manager":
      return "Menaxher";
    case "waiter":
      return "Kamarier";
    case "cashier":
      return "Arkëtar";
    default:
      return "Staf";
  }
}

export function stationLabel(station: PrintStation | "client" | "event"): string {
  switch (station) {
    case "bar":
      return "Bari (Pije)";
    case "kitchen":
      return "Kuzhina (Ushqim)";
    case "client":
      return "Klienti (Faturë)";
    case "event":
      return "Event / Menu Fikse";
  }
}

const DRINK_KEYWORDS = [
  "pije",
  "kafe",
  "bar",
  "birr",
  "verë",
  "vere",
  "koktej",
  "cocktail",
  "ujë",
  "uje",
  "lëng",
  "leng",
  "espresso",
  "makiato",
  "macchiato",
  "cappuccino",
  "kapuçino",
  "kola",
  "cola",
  "fanta",
  "sprite",
  "red bull",
  "çaj",
  "caj",
  "raki",
  "whisky",
  "gin",
  "vodka",
  "prosecco",
  "alkool",
  "freskuese",
];

export function inferStationFromCategory(
  category: string,
  productName = ""
): PrintStation {
  const haystack = `${category} ${productName}`.toLowerCase();
  for (const kw of DRINK_KEYWORDS) {
    if (haystack.includes(kw)) {
      return "bar";
    }
  }
  return "kitchen";
}

export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function currentIsoMonth(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function toLocalDateKey(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp.slice(0, 10);
  return todayIsoDate(d);
}
