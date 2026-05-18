import { Eye, HelpCircle, PencilLine, Terminal, Wifi } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ToolRisk } from "../lib/events";

const riskIcons: Record<ToolRisk, LucideIcon> = {
  unknown: HelpCircle,
  read: Eye,
  write: PencilLine,
  execute: Terminal,
  network: Wifi
};

export function RiskLabel({ risk }: { risk: ToolRisk }) {
  const Icon = riskIcons[risk];
  return (
    <span className={`risk ${risk}`} aria-label={`${risk} risk label`}>
      <Icon size={13} aria-hidden="true" data-icon-role={`risk-${risk}`} />
      <span>{risk}</span>
    </span>
  );
}
