import { describe, expect, it } from "vitest";

import {
  connectionLabel,
  formatTimestamp,
  isPage,
  sanitiseErrorMessage,
} from "../lib/types";

describe("desktop presentation helpers", () => {
  it("accepts only known desktop pages from native events", () => {
    expect(isPage("overview")).toBe(true);
    expect(isPage("settings")).toBe(true);
    expect(isPage("superadmin")).toBe(false);
    expect(isPage(null)).toBe(false);
  });

  it("maps connection states to plain language", () => {
    expect(connectionLabel("online")).toBe("Connected");
    expect(connectionLabel("degraded")).toBe("Service issue");
    expect(connectionLabel("offline")).toBe("Offline");
    expect(connectionLabel("checking")).toBe("Checking…");
  });

  it("bounds and normalises native error messages", () => {
    expect(sanitiseErrorMessage("  blocked  ")).toBe("blocked");
    expect(sanitiseErrorMessage(new Error("x".repeat(400)))).toHaveLength(280);
    expect(sanitiseErrorMessage({})).toMatch(/unexpected error/i);
  });

  it("renders invalid timestamps as unknown", () => {
    expect(formatTimestamp("not-a-date")).toBe("Unknown");
    expect(formatTimestamp("2026-12-20T10:00:00.000Z")).not.toBe("Unknown");
  });
});
