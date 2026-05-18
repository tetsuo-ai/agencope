import { describe, expect, it } from "vitest";
import { app, runtime } from "../../server/index";

describe("routes", () => {
  it("returns health without starting Grok in tests", async () => {
    const response = await fetchFromApp("/health");
    const body = await response.json();

    expect(body.name).toBe("AgentScope");
    expect(body.localOnly).toBe(true);
    expect(runtime.state().session.workspace).toBe(process.cwd());
  });
});

async function fetchFromApp(path: string): Promise<Response> {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", async () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("missing server address");
      }
      const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
      server.close();
      resolve(response);
    });
  });
}
