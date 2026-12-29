import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth";
import { mutateDbState, readDbState } from "@/lib/db";
import { handleApiError } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    await requireManager();
    const body = await req.json();

    if (body?.action === "TEST_ALERT") {
      const state = await readDbState();
      const webhookUrl = state.alertSettings.webhookUrl;
      let webhookStatus = "Sinjalizimi brenda aplikacionit është aktiv.";

      if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
        try {
          const resp = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              app: "InventoryPro",
              business: state.business.businessName,
              event: "TEST_STOCK_ALERT",
              message: "Test sinjalizimi stoku nga InventoryPro!",
              timestamp: new Date().toISOString(),
            }),
          });
          webhookStatus = resp.ok
            ? "Sinjalizimi testues u dërgua me sukses në Webhook!"
            : `Webhook u përgjigj me status ${resp.status}.`;
        } catch {
          webhookStatus =
            "Nuk u arrit lidhja me URL-në e Webhook-ut, kontrolloni adresën.";
        }
      }

      return NextResponse.json({
        ok: true,
        message: webhookStatus,
      });
    }

    const alertSettings = await mutateDbState((state) => {
      if (typeof body?.enableInApp === "boolean") {
        state.alertSettings.enableInApp = body.enableInApp;
      }
      if (typeof body?.webhookUrl === "string") {
        state.alertSettings.webhookUrl = body.webhookUrl.trim();
      }
      if (typeof body?.notificationEmail === "string") {
        state.alertSettings.notificationEmail = body.notificationEmail.trim();
      }
      return state.alertSettings;
    });

    return NextResponse.json({
      ok: true,
      alertSettings,
      message: "Cilësimet e sinjalizimeve u ruajtën.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
