export const REDACTED_VALUE = "[redacted]";

export const SECRET_KEY_PATTERN =
  /api[_-]?key|authorization|credential|password|secret|token|cookie/i;

export const SECRET_TEXT_PATTERN =
  /Bearer\s+[A-Za-z0-9._~+/=-]+|(?:sk|xai|xox[baprs])-[A-Za-z0-9._-]+|(?:api[_-]?key|authorization|password|token|secret|cookie)\s*[:=]\s*[^,\s;"'`]+/i;

export function isSecretLikeKey(key: string): boolean {
  return SECRET_KEY_PATTERN.test(key);
}

export function isSecretLikeText(text: string): boolean {
  return SECRET_TEXT_PATTERN.test(text);
}

export function redactSecretText(text: string): string {
  return text.replace(new RegExp(SECRET_TEXT_PATTERN.source, "gi"), REDACTED_VALUE);
}

export function redactSecretValue(value: unknown, key = "value"): unknown {
  if (isSecretLikeKey(key)) {
    return REDACTED_VALUE;
  }
  if (typeof value === "string") {
    return redactSecretText(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactSecretValue(entry, key));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [
        entryKey,
        redactSecretValue(entryValue, entryKey)
      ])
    );
  }
  return value;
}
