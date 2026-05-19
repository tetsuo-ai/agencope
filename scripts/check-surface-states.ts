import { readdirSync } from "node:fs";
import { assertFileExists, isMainModule } from "./contract-utils";
import {
  SURFACE_STATE_KINDS,
  USER_VISIBLE_SURFACE_STATES,
  validateSurfaceStateContracts
} from "../src/lib/surfaceStates";

export function checkSurfaceStates(): string[] {
  const errors = validateSurfaceStateContracts();
  const componentPaths = readdirSync("src/components")
    .filter((entry) => entry.endsWith(".tsx"))
    .map((entry) => `src/components/${entry}`)
    .sort();
  const contractedPaths = new Set(
    USER_VISIBLE_SURFACE_STATES.map((contract) => contract.componentPath)
  );

  for (const path of componentPaths) {
    if (!contractedPaths.has(path)) {
      errors.push(`${path}: missing user-visible surface state contract.`);
    }
  }
  for (const contract of USER_VISIBLE_SURFACE_STATES) {
    if (!componentPaths.includes(contract.componentPath)) {
      errors.push(`${contract.componentPath}: stale user-visible surface state contract.`);
    }
    assertFileExists(contract.componentPath, `${contract.surface}.componentPath`);
    for (const path of [...contract.tests, ...contract.docs]) {
      assertFileExists(path, `${contract.surface}.evidence`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Surface state contract check failed:\n${errors.join("\n")}`);
  }
  return USER_VISIBLE_SURFACE_STATES.map((contract) => contract.surface);
}

if (isMainModule(import.meta.url)) {
  const checked = checkSurfaceStates();
  console.log(
    `Surface state contract checks passed for ${checked.length} surfaces and ${SURFACE_STATE_KINDS.length} required states.`
  );
}
