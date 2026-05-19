import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface EvidenceFile {
  path: string;
  snippets: string[];
}

interface QualityRequirement {
  requirement: string;
  implementation: EvidenceFile[];
  tests: EvidenceFile[];
  docs: EvidenceFile[];
}

const qualityRequirements: QualityRequirement[] = [
  {
    requirement: "performance",
    implementation: [
      { path: "src/lib/performance.ts", snippets: ["PERFORMANCE_BUDGETS", "PERFORMANCE_LIMITS", "createPerformanceSnapshot"] },
      { path: "src/components/PerformanceDiagnosticsPanel.tsx", snippets: ["Performance", "Estimated event memory", "Reset browser state"] }
    ],
    tests: [
      { path: "tests/frontend/performance.test.ts", snippets: ["performance"] },
      { path: "package.json", snippets: ["test:performance"] }
    ],
    docs: [{ path: "README.md", snippets: ["Performance and reliability"] }]
  },
  {
    requirement: "reliability",
    implementation: [
      { path: "server/runtime.ts", snippets: ["reconnectAttempts", "recordDroppedMessage", "diagnostics"] },
      { path: "server/routes/websocket.ts", snippets: ["bufferedAmount", "recordDroppedMessage", "recordRejectedClientMessage"] },
      { path: "src/lib/performance.ts", snippets: ["reliability", "droppedMessages"] }
    ],
    tests: [
      { path: "tests/integration/backend.test.ts", snippets: ["restores in-flight prompt state across reconnect"] },
      { path: "tests/server/routes.test.ts", snippets: ["diagnostics"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["Performance And Local Data", "WebSocket clients over the buffered-send limit"] }]
  },
  {
    requirement: "privacy",
    implementation: [
      { path: "src/lib/redaction.ts", snippets: ["redactSecretText", "SECRET_TEXT_PATTERN"] },
      { path: "server/config.ts", snippets: ["redactSecrets", "sanitizeForDisplay"] },
      { path: "src/lib/observability.ts", snippets: ["redactEventForExport", "rawPayloads"] }
    ],
    tests: [
      { path: "tests/contract/redaction-surfaces.test.ts", snippets: ["redaction"] },
      { path: "tests/frontend/observability.test.ts", snippets: ["redacted"] }
    ],
    docs: [{ path: "docs/threat-model.md", snippets: ["Secrets", "redaction"] }]
  },
  {
    requirement: "security",
    implementation: [
      { path: "src/lib/security.ts", snippets: ["Content-Security-Policy", "AGENTSCOPE_HTTP_JSON_LIMIT_BYTES", "safetyAuditRisk"] },
      { path: "server/app.ts", snippets: ["localSecurityHeaders", "localHttpCors", "HTTP_ORIGIN_FORBIDDEN"] }
    ],
    tests: [
      { path: "tests/frontend/security.test.ts", snippets: ["security contract"] },
      { path: "tests/integration/backend.test.ts", snippets: ["rejects non-local WebSocket origins"] },
      { path: "tests/server/routes.test.ts", snippets: ["rejects remote browser origins"] }
    ],
    docs: [
      { path: "docs/security-review.md", snippets: ["Security Review"] },
      { path: "SECURITY.md", snippets: ["Security Policy"] }
    ]
  },
  {
    requirement: "data retention",
    implementation: [
      { path: "src/lib/performance.ts", snippets: ["dashboardEvents", "auditEvents", "eventLogRows"] },
      { path: "server/localState.ts", snippets: ["retention", "maxRecentSessions", "maxReplayEvents"] },
      { path: "src/components/LocalStateManager.tsx", snippets: ["retention", "Clear history"] }
    ],
    tests: [
      { path: "tests/server/localState.test.ts", snippets: ["retention"] },
      { path: "tests/frontend/localState.test.ts", snippets: ["retention"] }
    ],
    docs: [{ path: "docs/safety.md", snippets: ["retention limits", "Clear history removes recent sessions"] }]
  },
  {
    requirement: "release",
    implementation: [
      { path: "server/release.ts", snippets: ["createReleaseMetadata", "agentScopePackageVersion"] },
      { path: "src/components/SessionHeader.tsx", snippets: ["AgentScope v", "build", "Grok"] },
      { path: "docs/release.md", snippets: ["Release", "v0.1.0"] }
    ],
    tests: [
      { path: "tests/server/release.test.ts", snippets: ["release metadata"] },
      { path: "tests/server/routes.test.ts", snippets: ["release"] }
    ],
    docs: [{ path: "CHANGELOG.md", snippets: ["Unreleased"] }]
  },
  {
    requirement: "dependency",
    implementation: [
      { path: "package.json", snippets: ["dependencies", "devDependencies", "test:all"] },
      { path: "package-lock.json", snippets: ["lockfileVersion"] },
      { path: "scripts/validation-commands.ts", snippets: ["npm audit --omit=dev"] },
      { path: ".github/workflows/ci.yml", snippets: ["Install dependencies", "npm ci"] }
    ],
    tests: [
      { path: "tests/contract/checkers.test.ts", snippets: ["npm audit --omit=dev"] },
      { path: "README.md", snippets: ["npm audit --omit=dev"] }
    ],
    docs: [{ path: "docs/release.md", snippets: ["dependency update", "npm audit"] }]
  },
  {
    requirement: "compatibility",
    implementation: [
      { path: "server/setupDoctor.ts", snippets: ["acp-compatibility", "protocol", "capabilities"] },
      { path: "src/lib/setupDoctor.ts", snippets: ["acp-compatibility", "DoctorCheckId"] },
      { path: "server/release.ts", snippets: ["acpProtocolVersion", "grokVersion"] }
    ],
    tests: [
      { path: "tests/server/setupDoctor.test.ts", snippets: ["compatibility"] },
      { path: "tests/server/release.test.ts", snippets: ["acpProtocolVersion", "grokVersion"] }
    ],
    docs: [{ path: "docs/release.md", snippets: ["Compatibility", "Grok"] }]
  }
];

describe("quality requirement completion contract", () => {
  it("maps every quality requirement to implementation, tests, and docs", () => {
    expect(qualityRequirements.map((entry) => entry.requirement)).toEqual([
      "performance",
      "reliability",
      "privacy",
      "security",
      "data retention",
      "release",
      "dependency",
      "compatibility"
    ]);

    for (const requirement of qualityRequirements) {
      assertEvidence(requirement.requirement, "implementation", requirement.implementation);
      assertEvidence(requirement.requirement, "tests", requirement.tests);
      assertEvidence(requirement.requirement, "docs", requirement.docs);
    }
  });

  it("keeps quality requirement coverage represented in completion matrices and CI", () => {
    const todoMatrix = normalizedFile("docs/todo-contract-matrix.json");
    const e2eMatrix = normalizedFile("docs/e2e-coverage-matrix.json");
    const ci = normalizedFile(".github/workflows/ci.yml");

    for (const requirement of qualityRequirements) {
      expect(todoMatrix, `TODO matrix should mention ${requirement.requirement}`).toContain(requirement.requirement);
      expect(e2eMatrix, `E2E matrix should mention ${requirement.requirement}`).toContain(requirement.requirement);
    }

    for (const command of [
      "npm run test:performance",
      "npm run test:security",
      "npm run check:schemas",
      "npm run check:docs",
      "npm run build"
    ]) {
      expect(ci, `CI should run ${command}`).toContain(command);
    }
  });
});

function assertEvidence(requirement: string, kind: string, files: EvidenceFile[]): void {
  for (const file of files) {
    const contents = normalizedFile(file.path);
    const missing = file.snippets.filter((snippet) => !contents.includes(normalize(snippet)));
    expect(missing, `${requirement} ${kind}: ${file.path}`).toEqual([]);
  }
}

function normalizedFile(path: string): string {
  return normalize(readFileSync(path, "utf8"));
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ");
}
