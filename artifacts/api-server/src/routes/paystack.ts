import { Router } from "express";

const router = Router();

const PAYSTACK_BASE = "https://api.paystack.co";

const COUNTRY_CONFIG: Record<string, { type: string; currency: string }> = {
  NG: { type: "nuban",  currency: "NGN" },
  GH: { type: "ghipss", currency: "GHS" },
};

function getSecret(): string {
  const s = process.env["PAYSTACK_SECRET_KEY"];
  if (!s) throw new Error("PAYSTACK_SECRET_KEY is not configured");
  return s;
}

// POST /api/paystack/verify-account
// Resolves account name from Paystack without side-effects (Nigeria).
// For Ghana it creates a transfer recipient (required by Paystack to get name).
router.post("/verify-account", async (req, res) => {
  try {
    const secret = getSecret();
    const { account_number, bank_code, country = "NG" } = req.body as {
      account_number?: string;
      bank_code?: string;
      country?: string;
    };

    if (!account_number || !bank_code) {
      res.status(400).json({ error: "account_number and bank_code are required" });
      return;
    }

    const cfg = COUNTRY_CONFIG[country] ?? COUNTRY_CONFIG["NG"]!;
    const headers = {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    };

    if (cfg.type === "nuban") {
      // Nigeria: fast resolve, no side-effects
      const r = await fetch(
        `${PAYSTACK_BASE}/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`,
        { headers }
      );
      const data = await r.json() as { status: boolean; data?: { account_name: string; account_number: string }; message?: string };
      if (!data.status || !data.data) {
        res.status(422).json({ error: data.message ?? "Account not found. Check the account number." });
        return;
      }
      res.json({
        account_name: data.data.account_name,
        account_number: data.data.account_number,
      });
      return;
    }

    // Non-NUBAN: create recipient to get account name
    const r = await fetch(`${PAYSTACK_BASE}/transferrecipient`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        type: cfg.type,
        name: "Account Holder",
        account_number,
        bank_code,
        currency: cfg.currency,
      }),
    });
    const data = await r.json() as { status: boolean; data?: { recipient_code: string; details?: { account_name?: string; account_number?: string }; name?: string }; message?: string };
    if (!data.status || !data.data) {
      res.status(422).json({ error: data.message ?? "Could not verify account." });
      return;
    }
    const details = data.data.details ?? {};
    res.json({
      account_name: details.account_name ?? data.data.name ?? "Account Holder",
      account_number: details.account_number ?? account_number,
      recipient_code: data.data.recipient_code,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    res.status(500).json({ error: msg });
  }
});

// POST /api/paystack/create-recipient
// Creates a Paystack transfer recipient and returns the recipient_code.
router.post("/create-recipient", async (req, res) => {
  try {
    const secret = getSecret();
    const {
      account_number,
      bank_code,
      account_name,
      country = "NG",
      recipient_code: existingCode,
    } = req.body as {
      account_number?: string;
      bank_code?: string;
      account_name?: string;
      country?: string;
      recipient_code?: string;
    };

    if (!account_number || !bank_code) {
      res.status(400).json({ error: "account_number and bank_code are required" });
      return;
    }

    // Re-use code from verify step if already created (Ghana path)
    if (existingCode) {
      res.json({ recipient_code: existingCode, account_name: account_name ?? "Account Holder" });
      return;
    }

    const cfg = COUNTRY_CONFIG[country] ?? COUNTRY_CONFIG["NG"]!;
    const headers = {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    };

    let resolvedName = account_name?.trim() ?? "";

    // For Nigeria, resolve name first if not provided
    if (cfg.type === "nuban" && !resolvedName) {
      const r = await fetch(
        `${PAYSTACK_BASE}/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`,
        { headers }
      );
      const d = await r.json() as { status: boolean; data?: { account_name: string } };
      if (d.status && d.data?.account_name) resolvedName = d.data.account_name;
    }

    const r = await fetch(`${PAYSTACK_BASE}/transferrecipient`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        type: cfg.type,
        name: resolvedName || "Account Holder",
        account_number,
        bank_code,
        currency: cfg.currency,
      }),
    });
    const data = await r.json() as { status: boolean; data?: { recipient_code: string; details?: { account_name?: string }; name?: string }; message?: string };

    if (!data.status || !data.data) {
      res.status(502).json({ error: data.message ?? "Failed to create transfer recipient" });
      return;
    }

    const finalName =
      data.data.details?.account_name ?? resolvedName || data.data.name ?? "Account Holder";

    res.json({
      recipient_code: data.data.recipient_code,
      account_name: finalName,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    res.status(500).json({ error: msg });
  }
});

export default router;
