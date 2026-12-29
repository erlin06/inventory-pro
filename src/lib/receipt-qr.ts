import crypto from "node:crypto";
import QRCode from "qrcode";
import type { BusinessSettings } from "./types";

export interface ReceiptQrInput {
  business: BusinessSettings;
  documentType: "POS_RECEIPT" | "EVENT_RECEIPT";
  orderNumber: string;
  tableOrHall: string;
  guestCount: number;
  totalAmount: number;
  taxAmount: number;
  timestampIso: string;
  operatorName: string;
}

export interface GeneratedReceiptQr {
  payload: string;
  verificationCode: string;
  svg: string;
}

/**
 * Generates a deterministic 32-hex fiscal-style digest (IIC-compatible placeholder)
 * so receipts carry a verifiable code now, while allowing a real e-Fiskalizimi /
 * tax verification URL template to be plugged into `business.fiscalQrTemplate`
 * without touching receipt templates or print views.
 */
export function computeReceiptVerificationDigest(input: ReceiptQrInput): string {
  const raw = [
    input.business.nipt || "NIPT",
    input.documentType,
    input.orderNumber,
    input.timestampIso,
    input.totalAmount.toFixed(2),
    input.business.currency,
  ].join("|");
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32).toUpperCase();
}

/**
 * Modular QR payload builder.
 *
 * Supported placeholders in `business.fiscalQrTemplate`:
 *   {NIPT}       -> Business NIPT / TIN (e.g. L91234567A)
 *   {ORDER_NO}   -> Receipt / Order / Event number
 *   {IIC}        -> 32-char verification digest (or future CIS IIC)
 *   {TOTAL}      -> Formatted 2-decimal total (e.g. 24.50)
 *   {TAX}        -> Formatted 2-decimal tax amount
 *   {CURRENCY}   -> EUR or ALL
 *   {TIMESTAMP}  -> ISO-8601 timestamp
 *   {TABLE}      -> Table or Event hall name
 *   {GUESTS}     -> Guest count
 *   {BUSINESS}   -> Business name
 *   {OPERATOR}   -> Waiter / Cashier / Manager name
 */
export function buildReceiptQrPayload(
  input: ReceiptQrInput
): { payload: string; verificationCode: string } {
  const iic = computeReceiptVerificationDigest(input);
  const shortCode = `${iic.slice(0, 4)}-${iic.slice(4, 8)}-${iic.slice(8, 12)}`;
  const template = (input.business.fiscalQrTemplate || "").trim();

  if (template.length > 0) {
    const isUrl = /^https?:\/\//i.test(template);
    const enc = (v: string) => (isUrl ? encodeURIComponent(v) : v);

    const payload = template
      .replace(/\{NIPT\}/g, enc(input.business.nipt || ""))
      .replace(/\{ORDER_NO\}/g, enc(input.orderNumber))
      .replace(/\{IIC\}/g, enc(iic))
      .replace(/\{TOTAL\}/g, enc(input.totalAmount.toFixed(2)))
      .replace(/\{TAX\}/g, enc(input.taxAmount.toFixed(2)))
      .replace(/\{CURRENCY\}/g, enc(input.business.currency))
      .replace(/\{TIMESTAMP\}/g, enc(input.timestampIso))
      .replace(/\{TABLE\}/g, enc(input.tableOrHall))
      .replace(/\{GUESTS\}/g, enc(String(input.guestCount)))
      .replace(/\{BUSINESS\}/g, enc(input.business.businessName))
      .replace(/\{OPERATOR\}/g, enc(input.operatorName));

    return { payload, verificationCode: shortCode };
  }

  // Default structured receipt verification payload (ready for QR scanners)
  const structuredPayload = [
    `INVPRO-VERIFY:v1`,
    `BIZ:${input.business.businessName}`,
    `NIPT:${input.business.nipt || "N/A"}`,
    `DOC:${input.orderNumber}`,
    `TYPE:${input.documentType}`,
    `LOC:${input.tableOrHall}`,
    `GUESTS:${input.guestCount}`,
    `TOT:${input.totalAmount.toFixed(2)} ${input.business.currency}`,
    `TAX:${input.taxAmount.toFixed(2)}`,
    `TS:${input.timestampIso}`,
    `KOD:${shortCode}`,
  ].join("|");

  return {
    payload: structuredPayload,
    verificationCode: shortCode,
  };
}

export async function generateReceiptQr(
  input: ReceiptQrInput
): Promise<GeneratedReceiptQr> {
  const { payload, verificationCode } = buildReceiptQrPayload(input);
  const svg = await QRCode.toString(payload, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    width: 136,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });

  return {
    payload,
    verificationCode,
    svg,
  };
}
