import { describe, expect, it } from "vitest";
import { websocketUrl } from "../../src/lib/client";

describe("client websocketUrl", () => {
  it("connects directly to the backend port during local Vite development", () => {
    const location = new URL("http://127.0.0.1:5173/");

    expect(websocketUrl(location)).toBe("ws://127.0.0.1:5179/ws");
  });
});
