import { existsSync, readFileSync } from "node:fs";
import { loadConfig } from "../server/config";
import { isMainModule, packageJson } from "./contract-utils";

interface DoctorCheck {
  id: string;
  ok: boolean;
  message: string;
}

export function runDoctor(env: NodeJS.ProcessEnv = process.env): DoctorCheck[] {
  const pkg = packageJson();
  const config = loadConfig(env, process.cwd());
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  const packageLock = existsSync("package-lock.json");
  const todo = readFileSync("TODO.md", "utf8");

  return [
    {
      id: "node-version",
      ok: nodeMajor >= 20,
      message: `Node ${process.versions.node}; AgentScope requires Node 20 or newer.`
    },
    {
      id: "package-manager",
      ok: packageLock,
      message: packageLock ? "npm lockfile present." : "package-lock.json is missing."
    },
    {
      id: "local-bind",
      ok: config.host === "127.0.0.1",
      message: `Bridge bind host is ${config.host}.`
    },
    {
      id: "grok-command",
      ok: config.grokBin.length > 0 && config.grokArgs.join(" ") === "agent stdio",
      message: `Grok command: ${config.grokBin} ${config.grokArgs.join(" ")}`
    },
    {
      id: "raw-debug",
      ok: !config.debugRaw,
      message: config.debugRaw
        ? "Raw ACP payload debug mode is enabled."
        : "Raw ACP payload debug mode is disabled."
    },
    {
      id: "yolo",
      ok: !config.yoloWarning,
      message: config.yoloWarning ? "`--yolo` is configured." : "`--yolo` is not configured."
    },
    {
      id: "workspace",
      ok: config.workspaceExists,
      message: config.workspaceExists
        ? `Workspace exists: ${config.workspace}`
        : `Workspace does not exist: ${config.workspace}`
    },
    {
      id: "todo-source",
      ok: todo.includes("AgentScope TODO: Complete Product Build"),
      message: "TODO.md source-of-truth header is present."
    },
    {
      id: "node-engine",
      ok: pkg.engines?.node === ">=20",
      message: `package.json Node engine is ${pkg.engines?.node ?? "unset"}.`
    }
  ];
}

if (isMainModule(import.meta.url)) {
  const checks = runDoctor();
  const failed = checks.filter((check) => !check.ok);
  console.log(JSON.stringify({ ok: failed.length === 0, checks }, null, 2));
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}
