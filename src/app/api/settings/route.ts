import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/errors";
import type { CurrencyCode } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const manager = await requireManager();
    const body = await req.json();

    if (body?.action === "CLEAR_DEMO_DATA") {
      if (String(body?.confirmText || "").trim() !== "PASTRO") {
        throw new ApiError(
          400,
          'Shkruani fjalën "PASTRO" për të konfirmuar fshirjen e të dhënave.'
        );
      }

      await mutateDbState((state) => {
        state.inventory = [];
        state.products = [];
        state.orders = [];
        state.ledger = [];
        state.purchaseOrders = [];
        state.alerts = [];
        state.suppliers = [];
        state.fixedMenus = [];
        state.events = [];
        state.counters = { orderSeq: 1001, poSeq: 201, eventSeq: 101 };
      });

      return NextResponse.json({
        ok: true,
        message: `Të dhënat demo u pastruan me sukses nga ${manager.fullName}. Llogaritë e stafit dhe profili i biznesit u ruajtën.`,
      });
    }

    const business = await mutateDbState((state) => {
      if (typeof body?.businessName === "string" && body.businessName.trim()) {
        state.business.businessName = body.businessName.trim();
      }
      if (typeof body?.nipt === "string") {
        state.business.nipt = body.nipt.trim();
      }
      if (body?.currency === "EUR" || body?.currency === "ALL") {
        state.business.currency = body.currency as CurrencyCode;
      }
      if (typeof body?.phone === "string") {
        state.business.phone = body.phone.trim();
      }
      if (typeof body?.address === "string") {
        state.business.address = body.address.trim();
      }
      if (typeof body?.receiptFooter === "string") {
        state.business.receiptFooter = body.receiptFooter.trim();
      }
      if (body?.taxRatePct !== undefined) {
        const rate = Number(body.taxRatePct);
        if (Number.isFinite(rate) && rate >= 0 && rate <= 50) {
          state.business.taxRatePct = rate;
        }
      }
      if (typeof body?.fiscalQrTemplate === "string") {
        state.business.fiscalQrTemplate = body.fiscalQrTemplate.trim();
      }
      if (body?.printers && typeof body.printers === "object") {
        if (typeof body.printers.barPrinterName === "string") {
          state.business.printers.barPrinterName =
            body.printers.barPrinterName.trim() || "Printeri i Barit (80mm)";
        }
        if (typeof body.printers.kitchenPrinterName === "string") {
          state.business.printers.kitchenPrinterName =
            body.printers.kitchenPrinterName.trim() ||
            "Printeri i Kuzhinës (80mm)";
        }
        if (typeof body.printers.clientPrinterName === "string") {
          state.business.printers.clientPrinterName =
            body.printers.clientPrinterName.trim() ||
            "Printeri i Klientit — Arkë (80mm)";
        }
        if (typeof body.printers.autoOpenPrintModal === "boolean") {
          state.business.printers.autoOpenPrintModal =
            body.printers.autoOpenPrintModal;
        }
      }
      return state.business;
    });

    return NextResponse.json({
      ok: true,
      business,
      message: "Konfigurimet e biznesit, printerëve dhe QR u ruajtën.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
