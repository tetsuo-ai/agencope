import { PermissionPanel, type PermissionPanelProps } from "./PermissionPanel";

export function PermissionCockpit(props: PermissionPanelProps) {
  return (
    <div className="permission-cockpit">
      <PermissionPanel {...props} />
    </div>
  );
}
