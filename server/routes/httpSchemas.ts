import type { ErrorRequestHandler, NextFunction, Request, Response } from "express";

export const AGENTSCOPE_HTTP_SCHEMA_VERSION = 1;

export interface LoadSessionRequest {
  schemaVersion?: number;
  sessionId: string;
}

export interface HttpErrorResponse {
  schemaVersion: number;
  error: {
    code: string;
    message: string;
  };
}

export type HttpValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export function validateLoadSessionRequest(value: unknown): HttpValidationResult<LoadSessionRequest> {
  if (!isRecord(value)) {
    return { ok: false, error: "Invalid HTTP request body shape." };
  }
  if (!isSupportedHttpSchemaVersion(value.schemaVersion)) {
    return { ok: false, error: "Unsupported HTTP request schema version." };
  }
  if (!hasOnlyKeys(value, ["schemaVersion", "sessionId"])) {
    return { ok: false, error: "Load session request contains unsupported fields." };
  }
  if (typeof value.sessionId !== "string" || value.sessionId.trim().length === 0) {
    return { ok: false, error: "Session ID is required." };
  }
  return {
    ok: true,
    value: {
      schemaVersion: schemaVersion(value),
      sessionId: value.sessionId
    }
  };
}

export function httpError(code: string, message: string): HttpErrorResponse {
  return {
    schemaVersion: AGENTSCOPE_HTTP_SCHEMA_VERSION,
    error: { code, message }
  };
}

export const jsonBodyErrorHandler: ErrorRequestHandler = (
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction
) => {
  if (!isBodyParserError(error)) {
    next(error);
    return;
  }

  if (error.type === "entity.too.large") {
    response.status(413).json(httpError("HTTP_BODY_TOO_LARGE", "HTTP request body is too large."));
    return;
  }

  response.status(400).json(httpError("HTTP_JSON_INVALID", "Invalid HTTP JSON body."));
};

function schemaVersion(value: Record<string, unknown>): number | undefined {
  return typeof value.schemaVersion === "number" ? value.schemaVersion : undefined;
}

function isSupportedHttpSchemaVersion(value: unknown): boolean {
  return value === undefined || value === AGENTSCOPE_HTTP_SCHEMA_VERSION;
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isBodyParserError(error: unknown): error is { type: string } {
  return isRecord(error) &&
    (error.type === "entity.parse.failed" || error.type === "entity.too.large");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
