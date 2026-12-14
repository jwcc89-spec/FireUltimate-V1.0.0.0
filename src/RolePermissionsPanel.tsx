import { AccessSettingsPage } from "./access/AccessSettingsPage";

export function RolePermissionsPanel() {
  return (
    <div className="panel" style={{ marginBottom: "0.75rem" }}>
      <div className="panel-header">
        <h3>Who can do what</h3>
      </div>
      <div className="settings-form">
        <AccessSettingsPage />
      </div>
    </div>
  );
}
