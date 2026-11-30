import { describe, expect, it } from "vitest";
import {
  correlateRelease,
  parseReleaseLedger,
  type ReleaseEntry,
} from "../src/agents/incident-triager.js";

const SAMPLE_LEDGER = [
  "## v2.42.0 (a4f91c2)",
  "- Author: sreecharan",
  "- Deployed: 2026-10-27T14:05:00Z",
  "- Paths: src/checkout/authorize.ts, src/checkout/retry-policy.ts",
  "- Summary: Tighten acquirer socket timeout from 2500ms to 350ms",
  "",
  "## v2.41.3 (88c10e4)",
  "- Author: priya",
  "- Deployed: 2026-10-26T18:20:00Z",
  "- Paths: src/webhooks/stripe.ts",
  "- Summary: Idempotency key deduplication on webhook retries",
  "",
  "## v2.41.0 (b1e7d09)",
  "- Author: jordan",
  "- Deployed: 2026-10-25T09:00:00Z",
  "- Paths: src/billing/invoice.ts, src/billing/tax.ts",
  "- Summary: Invoice tax rounding fix",
].join("\n");

describe("release correlation", () => {
  const releases = parseReleaseLedger(SAMPLE_LEDGER);

  it("parses multiple release-ledger deploys", () => {
    expect(releases).toHaveLength(3);
    expect(releases.map((r) => r.sha)).toEqual(["a4f91c2", "88c10e4", "b1e7d09"]);
  });

  it("matches a failing endpoint against the deploy that touched that path", () => {
    const match = correlateRelease(releases, "/v1/checkout/authorize");
    expect(match?.version).toBe("v2.42.0");
    expect(match?.sha).toBe("a4f91c2");
    expect(match?.touchedPaths).toContain("src/checkout/authorize.ts");
  });

  it("matches webhook service failures to the stripe webhook deploy", () => {
    const match = correlateRelease(releases, "/v1/webhooks/stripe");
    expect(match?.version).toBe("v2.41.3");
    expect(match?.sha).toBe("88c10e4");
  });

  it("matches billing endpoint segments case-insensitively", () => {
    const match = correlateRelease(releases, "/v1/Billing/Invoice");
    expect(match?.version).toBe("v2.41.0");
    expect(match?.sha).toBe("b1e7d09");
  });

  it("falls back to the latest ledger entry when no path matches", () => {
    const match = correlateRelease(releases, "/v1/auth/login");
    expect(match?.version).toBe("v2.42.0");
    expect(match?.sha).toBe("a4f91c2");
  });

  it("returns undefined for an empty release ledger", () => {
    expect(correlateRelease([], "/v1/checkout/authorize")).toBeUndefined();
  });

  it("prefers a path match over a newer unrelated deploy", () => {
    const ledger: ReleaseEntry[] = [
      {
        version: "v3.0.0",
        sha: "deadbee",
        author: "ops",
        deployedAt: "2026-10-28T10:00:00Z",
        touchedPaths: ["src/metrics/exporter.ts"],
        summary: "Metrics scrape interval",
      },
      {
        version: "v2.42.0",
        sha: "a4f91c2",
        author: "sreecharan",
        deployedAt: "2026-10-27T14:05:00Z",
        touchedPaths: ["src/checkout/authorize.ts"],
        summary: "Checkout timeout change",
      },
    ];

    const match = correlateRelease(ledger, "/v1/checkout/authorize");
    expect(match?.sha).toBe("a4f91c2");
    expect(match?.version).toBe("v2.42.0");
  });
});
