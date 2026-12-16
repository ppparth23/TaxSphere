/**
 * TaxSphere Gig Autopilot Partner SDK (Node.js / Payout Platforms - Module C1)
 * Automatically signs payout webhook payloads with HMAC-SHA256 + replay timestamp.
 */
import crypto from "node:crypto";

export class TaxSphereGigClient {
  constructor({ baseUrl = "http://localhost:8080", webhookSecret }) {
    if (!webhookSecret) throw new Error("webhookSecret is required");
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.webhookSecret = webhookSecret;
  }

  signPayload(rawJsonBody) {
    return crypto
      .createHmac("sha256", this.webhookSecret)
      .update(rawJsonBody, "utf8")
      .digest("hex");
  }

  async sendPayoutEvent({ transactionId, userId, platformName, grossAmount, financialYear = "2026-27" }) {
    const rawBody = JSON.stringify({ transactionId, userId, platformName, grossAmount, financialYear });
    const signature = this.signPayload(rawBody);
    const timestamp = Math.floor(Date.now() / 1000).toString();

    const response = await fetch(`${this.baseUrl}/api/v1/gig/webhooks/payout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TaxSphere-Signature": signature,
        "X-TaxSphere-Timestamp": timestamp,
      },
      body: rawBody,
    });

    if (!response.ok) {
      throw new Error(`TaxSphere webhook failed (${response.status}): ${await response.text()}`);
    }
    return response.json();
  }
}
