import { readFileSync } from "node:fs";

export function requiredValidationCommands(todoPath = "TODO.md"): string[] {
  const content = readFileSync(todoPath, "utf8");
  const section = content.match(/## Required Validation Commands\n(?<body>[\s\S]*?)(?:\n## |\n$)/)?.groups?.body;
  if (!section) {
    throw new Error("TODO.md is missing the Required Validation Commands section.");
  }
  const commands = [...section.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  if (commands.length === 0) {
    throw new Error("Required Validation Commands section does not list any commands.");
  }
  return commands;
}

export function missingValidationScripts(
  commands: string[],
  scripts: Record<string, string | undefined>
): string[] {
  return commands
    .filter((command) => command.startsWith("npm run "))
    .map((command) => command.replace(/^npm run /, ""))
    .filter((script) => !scripts[script]);
}

export function unsupportedValidationCommands(commands: string[]): string[] {
  return commands.filter(
    (command) => !command.startsWith("npm run ") && command !== "npm audit --omit=dev"
  );
}
