import { isMainModule } from "./contract-utils";
export { runDoctor } from "../server/setupDoctor";
export type { DoctorOptions } from "../server/setupDoctor";

if (isMainModule(import.meta.url)) {
  const { runDoctor } = await import("../server/setupDoctor");
  const report = await runDoctor(process.env, { checkProcess: true, checkServerPort: true });
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) {
    process.exitCode = 1;
  }
}
