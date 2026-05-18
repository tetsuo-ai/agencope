import { describe, expect, it, vi } from "vitest";
import {
  AGENTSCOPE_HTTP_SCHEMA_VERSION,
  httpError,
  jsonBodyErrorHandler,
  validateLoadSessionRequest
} from "../../server/routes/httpSchemas";

describe("HTTP schema validation", () => {
  it("validates load-session request bodies", () => {
    expect(validateLoadSessionRequest({ sessionId: "s1" })).toEqual({
      ok: true,
      value: { sessionId: "s1" }
    });
    expect(validateLoadSessionRequest({ schemaVersion: 1, sessionId: "s1" })).toEqual({
      ok: true,
      value: { schemaVersion: 1, sessionId: "s1" }
    });

    expect(validateLoadSessionRequest(null)).toEqual({
      ok: false,
      error: "Invalid HTTP request body shape."
    });
    expect(validateLoadSessionRequest({ schemaVersion: 2, sessionId: "s1" })).toEqual({
      ok: false,
      error: "Unsupported HTTP request schema version."
    });
    expect(validateLoadSessionRequest({ sessionId: "s1", extra: true })).toEqual({
      ok: false,
      error: "Load session request contains unsupported fields."
    });
    expect(validateLoadSessionRequest({ sessionId: "" })).toEqual({
      ok: false,
      error: "Session ID is required."
    });
    expect(validateLoadSessionRequest({ sessionId: 1 })).toEqual({
      ok: false,
      error: "Session ID is required."
    });
  });

  it("returns versioned HTTP error envelopes", () => {
    expect(httpError("E_TEST", "Broken")).toEqual({
      schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
      error: {
        code: "E_TEST",
        message: "Broken"
      }
    });
  });

  it("maps body parser errors to versioned JSON responses", () => {
    const parseResponse = responseStub();
    const largeResponse = responseStub();
    const next = vi.fn();
    const passThroughError = new Error("boom");

    jsonBodyErrorHandler({ type: "entity.parse.failed" }, {} as never, parseResponse as never, next);
    jsonBodyErrorHandler({ type: "entity.too.large" }, {} as never, largeResponse as never, next);
    jsonBodyErrorHandler(passThroughError, {} as never, responseStub() as never, next);

    expect(parseResponse.status).toHaveBeenCalledWith(400);
    expect(parseResponse.json).toHaveBeenCalledWith(httpError("HTTP_JSON_INVALID", "Invalid HTTP JSON body."));
    expect(largeResponse.status).toHaveBeenCalledWith(413);
    expect(largeResponse.json).toHaveBeenCalledWith(httpError("HTTP_BODY_TOO_LARGE", "HTTP request body is too large."));
    expect(next).toHaveBeenCalledWith(passThroughError);
  });
});

function responseStub() {
  const response = {
    status: vi.fn(() => response),
    json: vi.fn()
  };
  return response;
}
