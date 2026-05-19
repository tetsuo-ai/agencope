import { describe, expect, it } from "vitest";
import {
  SURFACE_STATE_KINDS,
  USER_VISIBLE_SURFACE_STATES,
  surfaceStateContractsByComponent,
  validateSurfaceStateContracts
} from "../../src/lib/surfaceStates";

describe("surface state contract", () => {
  it("defines every required state for each user-visible component surface", () => {
    expect(validateSurfaceStateContracts()).toEqual([]);
    expect(USER_VISIBLE_SURFACE_STATES.length).toBeGreaterThan(30);
    expect(surfaceStateContractsByComponent().get("McpExplorer")?.states.rawDebugOff.behavior).toContain(
      "hides raw ACP payloads"
    );

    for (const contract of USER_VISIBLE_SURFACE_STATES) {
      expect(Object.keys(contract.states).sort()).toEqual([...SURFACE_STATE_KINDS].sort());
      expect(contract.tests).toContain("tests/frontend/components.test.tsx");
      expect(contract.docs).toContain("docs/surface-states.md");
    }
  });

  it("rejects missing states, duplicate components, and weak evidence", () => {
    const [base] = USER_VISIBLE_SURFACE_STATES;
    const weak = {
      ...base,
      states: {
        ...base.states,
        loading: {
          label: "short",
          behavior: "short",
          evidence: "short"
        }
      }
    };
    delete (weak.states as Partial<typeof weak.states>).unsupported;
    const blank = {
      ...base,
      surface: " ",
      component: " ",
      componentPath: " ",
      tests: [],
      docs: []
    };

    expect(validateSurfaceStateContracts([blank, weak, { ...weak }])).toEqual(
      expect.arrayContaining([
        "Surface state contract has an empty surface name.",
        " : component is required.",
        " : componentPath is required.",
        " : at least one test path is required.",
        " : at least one docs path is required.",
        `${base.component}: duplicate surface state contract.`,
        `${base.surface}.loading.label needs concrete state evidence.`,
        `${base.surface}.loading.behavior needs concrete state evidence.`,
        `${base.surface}.loading.evidence needs concrete state evidence.`,
        `${base.surface}: missing unsupported state definition.`
      ])
    );
  });
});
