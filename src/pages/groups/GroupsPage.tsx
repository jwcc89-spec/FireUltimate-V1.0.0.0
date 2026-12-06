import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, UserPlus } from "lucide-react";
import {
  createGroup,
  deleteGroup,
  getGroupPermissions,
  getGroups,
  getMyGroups,
  removeGroupMember,
  saveGroupMember,
  saveGroupPermission,
  updateGroup,
  type GroupPermissionsCatalogRow,
  type GroupPerson,
  type GroupRecord,
} from "../../api/groups";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import type { UserRole } from "../../appData";
import { isAdminOrHigher } from "../../roleHierarchy";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";

type TabId = "members" | "permissions" | "notifications";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "members", label: "Members" },
  { id: "permissions", label: "Permissions" },
  { id: "notifications", label: "Notifications" },
];

const EMPTY_GROUP = { id: null as string | null, name: "", description: "" };
const EFFECT_OPTIONS = [
  { value: "", label: "Inherited" },
  { value: "allow", label: "Allow" },
  { value: "deny", label: "Deny" },
];

function sectionedPermissions(rows: GroupPermissionsCatalogRow[]): Array<[string, GroupPermissionsCatalogRow[]]> {
  const map = new Map<string, GroupPermissionsCatalogRow[]>();
  for (const row of rows) {
    const bucket = map.get(row.section) ?? [];
    bucket.push(row);
    map.set(row.section, bucket);
  }
  return [...map.entries()].map(([section, list]) => [
    section,
    [...list].sort((left, right) => left.label.localeCompare(right.label, undefined, { sensitivity: "base" })),
  ]);
}

export function GroupsPage({ role }: { role: UserRole }) {
  const admin = isAdminOrHigher(role);
  const dialog = useDialogSave();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [people, setPeople] = useState<GroupPerson[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [mode, setMode] = useState<"all" | "mine">("all");
  const [tab, setTab] = useState<TabId>("members");
  const [groupDraft, setGroupDraft] = useState<typeof EMPTY_GROUP | null>(null);
  const [memberUserId, setMemberUserId] = useState("");
  const [memberIsLeader, setMemberIsLeader] = useState(false);
  const [permissionRows, setPermissionRows] = useState<GroupPermissionsCatalogRow[] | null>(null);
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [permissionsError, setPermissionsError] = useState("");
  const [permissionSavingKey, setPermissionSavingKey] = useState("");

  const selectedGroup = useMemo(
    () => groups.find((group) => group.id === selectedGroupId) ?? null,
    [groups, selectedGroupId],
  );

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const payload = admin ? await getGroups() : await getMyGroups();
      const nextGroups = payload.groups;
      setMode(payload.mode);
      setGroups(nextGroups);
      setPeople(payload.people);
      setSelectedGroupId((current) =>
        nextGroups.some((group) => group.id === current) ? current : nextGroups[0]?.id ?? "",
      );
      setError("");
    } catch (loadError) {
      setError(errorText(loadError, "Could not load groups."));
    } finally {
      setLoading(false);
    }
  }, [admin]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (tab !== "permissions" || !admin || !selectedGroup) {
      setPermissionRows(null);
      setPermissionsError("");
      return;
    }
    let active = true;
    setPermissionsLoading(true);
    setPermissionsError("");
    getGroupPermissions(selectedGroup.id)
      .then((payload) => {
        if (!active) return;
        setPermissionRows(payload.catalog);
      })
      .catch((loadError) => {
        if (!active) return;
        setPermissionsError(errorText(loadError, "Could not load group permissions."));
      })
      .finally(() => {
        if (active) setPermissionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [admin, selectedGroup, tab]);

  const optionsForNewMember = useMemo(() => {
    const taken = new Set(selectedGroup?.members.map((member) => member.userId) ?? []);
    return people
      .filter((person) => !taken.has(person.userId))
      .map((person) => ({ value: person.userId, label: `${person.fullName} (${person.username})` }));
  }, [people, selectedGroup]);

  const canManageMembers = admin || selectedGroup?.mine.isLeader === true;

  const groupColumns: ModuleTableColumn<GroupRecord>[] = [
    { id: "name", label: "Group", width: 240, value: (row) => row.name, render: (row) => <strong>{row.name}</strong> },
    {
      id: "leaders",
      label: "Leaders",
      width: 110,
      value: (row) => row.members.filter((member) => member.isLeader).length,
      render: (row) => row.members.filter((member) => member.isLeader).length,
    },
    {
      id: "members",
      label: "Members",
      width: 110,
      value: (row) => row.members.length,
      render: (row) => row.members.length,
    },
    {
      id: "grants",
      label: "Permissions",
      width: 130,
      value: (row) => row.grants.length,
      render: (row) => row.grants.length,
    },
  ];

  const saveGroupDialog = () => {
    if (!groupDraft) return;
    void dialog.run(async () => {
      const name = groupDraft.name.trim();
      const description = groupDraft.description.trim();
      if (!name) throw new Error("Enter a group name.");
      if (groupDraft.id) {
        await updateGroup(groupDraft.id, { name, description });
      } else {
        await createGroup({ name, description });
      }
      setGroupDraft(null);
      await reload();
    }, "Could not save this group.");
  };

  const removeGroup = () => {
    if (!groupDraft?.id) return;
    void dialog.run(async () => {
      await deleteGroup(groupDraft.id!);
      setGroupDraft(null);
      await reload();
    }, "Could not delete this group.");
  };

  const addMember = () => {
    if (!selectedGroup || !memberUserId) return;
    void dialog.run(async () => {
      await saveGroupMember(selectedGroup.id, { userId: memberUserId, isLeader: memberIsLeader });
      setMemberUserId("");
      setMemberIsLeader(false);
      await reload();
    }, "Could not add this member.");
  };

  const setMemberLeader = (userId: string, isLeader: boolean) => {
    if (!selectedGroup) return;
    void dialog.run(async () => {
      await saveGroupMember(selectedGroup.id, { userId, isLeader });
      await reload();
    }, "Could not change leader status.");
  };

  const removeMember = (userId: string) => {
    if (!selectedGroup) return;
    void dialog.run(async () => {
      await removeGroupMember(selectedGroup.id, userId);
      await reload();
    }, "Could not remove this member.");
  };

  const updatePermission = (row: GroupPermissionsCatalogRow, effect: string) => {
    if (!selectedGroup) return;
    const nextEffect = effect === "allow" || effect === "deny" ? effect : "";
    setPermissionSavingKey(row.key);
    void saveGroupPermission(selectedGroup.id, row.key, nextEffect)
      .then(() =>
        setPermissionRows((previous) =>
          (previous ?? []).map((entry) => (entry.key === row.key ? { ...entry, effect: nextEffect } : entry)),
        ),
      )
      .catch((saveError) => setPermissionsError(errorText(saveError, "Could not save this permission.")))
      .finally(() => setPermissionSavingKey(""));
  };

  const canEditPermissions = admin && tab === "permissions";
  const sections = useMemo(() => sectionedPermissions(permissionRows ?? []), [permissionRows]);

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Manage Groups</h1>
          <p>
            {mode === "mine"
              ? "My groups only. Group leaders can add or remove members for allowed groups."
              : "Create groups, add members, and set group-level access grants."}
          </p>
        </div>
        <div className="header-actions">
          {admin ? (
            <button
              type="button"
              className="primary-button compact-button maintenance-icon-button"
              onClick={() => {
                dialog.setError("");
                setGroupDraft({ ...EMPTY_GROUP });
              }}
            >
              <Plus size={15} aria-hidden="true" /> Add group
            </button>
          ) : null}
          <button type="button" className="secondary-button compact-button" onClick={() => void reload()}>
            Refresh
          </button>
        </div>
      </header>

      {error ? <p className="field-error">{error}</p> : null}
      {loading ? <p className="field-hint">Loading groups...</p> : null}

      <div className="panel-grid">
        <article className="panel">
          <div className="panel-header">
            <h3>{mode === "mine" ? "My groups" : "Groups"}</h3>
          </div>
          <ModuleTable
            tableId="groups-list"
            columns={groupColumns}
            rows={groups}
            rowKey={(row) => row.id}
            emptyText={mode === "mine" ? "You do not lead any groups yet." : "No groups yet."}
            defaultSort={{ id: "name", direction: "asc" }}
            onRowClick={(row) => {
              setSelectedGroupId(row.id);
              setTab("members");
            }}
          />
        </article>

        <article className="panel">
          {!selectedGroup ? (
            <p className="field-hint">Choose a group to edit members and permissions.</p>
          ) : (
            <>
              <div className="panel-header">
                <h3>{selectedGroup.name}</h3>
                {admin ? (
                  <button
                    type="button"
                    className="secondary-button compact-button maintenance-icon-button"
                    onClick={() => {
                      dialog.setError("");
                      setGroupDraft({
                        id: selectedGroup.id,
                        name: selectedGroup.name,
                        description: selectedGroup.description,
                      });
                    }}
                  >
                    <Pencil size={15} aria-hidden="true" /> Edit group
                  </button>
                ) : null}
              </div>
              {selectedGroup.description ? <p className="field-hint">{selectedGroup.description}</p> : null}

              <div className="department-toggle-row" style={{ marginBottom: "0.75rem" }}>
                {TABS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`secondary-button compact-button ${tab === entry.id ? "department-toggle-active" : ""}`}
                    onClick={() => setTab(entry.id)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>

              {tab === "members" ? (
                <div className="settings-form">
                  <p className="field-hint">
                    {canManageMembers
                      ? "Add people with the picker below. Leader marks who can manage members for this group."
                      : "You can view members here. Ask an admin or a group leader to make member changes."}
                  </p>

                  {canManageMembers ? (
                    <div className="department-edit-grid">
                      <label>
                        Person
                        <NerisFlatSingleOptionSelect
                          inputId="group-member-person"
                          value={memberUserId}
                          options={optionsForNewMember}
                          placeholder={optionsForNewMember.length ? "Select a person" : "Everyone is already in this group"}
                          usePortal
                          onChange={(nextValue) => setMemberUserId(nextValue)}
                        />
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "1.7rem" }}>
                        <input
                          type="checkbox"
                          checked={memberIsLeader}
                          onChange={(event) => setMemberIsLeader(event.target.checked)}
                        />
                        Leader
                      </label>
                      <div style={{ marginTop: "1.5rem" }}>
                        <button
                          type="button"
                          className="primary-button compact-button maintenance-icon-button"
                          disabled={!memberUserId || dialog.saving}
                          onClick={addMember}
                        >
                          <UserPlus size={15} aria-hidden="true" /> Add member
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Member</th>
                          <th>Username</th>
                          <th>Leader</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedGroup.members.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="module-table-empty">
                              No members yet.
                            </td>
                          </tr>
                        ) : (
                          selectedGroup.members.map((member) => (
                            <tr key={`${selectedGroup.id}-${member.userId}`}>
                              <td>{member.fullName}</td>
                              <td>{member.username}</td>
                              <td>
                                {canManageMembers ? (
                                  <input
                                    type="checkbox"
                                    checked={member.isLeader}
                                    onChange={(event) => setMemberLeader(member.userId, event.target.checked)}
                                    disabled={dialog.saving}
                                  />
                                ) : member.isLeader ? (
                                  "Yes"
                                ) : (
                                  "No"
                                )}
                              </td>
                              <td>
                                {canManageMembers ? (
                                  <button
                                    type="button"
                                    className="secondary-button compact-button"
                                    onClick={() => removeMember(member.userId)}
                                    disabled={dialog.saving}
                                  >
                                    Remove
                                  </button>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {tab === "permissions" ? (
                <div className="settings-form">
                  {!admin ? (
                    <p className="field-hint">Only admins can set group permission grants.</p>
                  ) : (
                    <>
                      <p className="field-hint">
                        Set an override per permission for this group. Inherited keeps the department role minimum.
                      </p>
                      {permissionsError ? <p className="field-error">{permissionsError}</p> : null}
                      {permissionsLoading ? <p className="field-hint">Loading permissions...</p> : null}
                      {sections.map(([section, rows]) => (
                        <div key={section} className="panel" style={{ marginBottom: "0.75rem" }}>
                          <div className="panel-header">
                            <h4>{section}</h4>
                          </div>
                          <div className="settings-form">
                            {rows.map((row) => (
                              <label key={row.key}>
                                {row.label}
                                <NerisFlatSingleOptionSelect
                                  inputId={`group-permission-${row.key}`}
                                  value={row.effect}
                                  options={EFFECT_OPTIONS}
                                  usePortal
                                  disabled={!canEditPermissions || !row.canGrant || permissionSavingKey === row.key}
                                  onChange={(nextValue) => updatePermission(row, nextValue)}
                                />
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              ) : null}

              {tab === "notifications" ? (
                <p className="field-hint">
                  Notifications are read-only in Stage 3. Stage 7 adds per-group alert rules and channel settings.
                </p>
              ) : null}
            </>
          )}
        </article>
      </div>

      {dialog.error ? <p className="field-error">{dialog.error}</p> : null}

      {groupDraft ? (
        <EditDialog
          title={groupDraft.id ? "Edit group" : "Add group"}
          error={dialog.error}
          saving={dialog.saving}
          onSave={saveGroupDialog}
          onCancel={() => setGroupDraft(null)}
          onDelete={groupDraft.id ? removeGroup : undefined}
          readOnly={!admin}
        >
          <label>
            Group name
            <input
              type="text"
              value={groupDraft.name}
              onChange={(event) => setGroupDraft({ ...groupDraft, name: event.target.value })}
              maxLength={120}
            />
          </label>
          <label>
            Description (optional)
            <textarea
              value={groupDraft.description}
              onChange={(event) => setGroupDraft({ ...groupDraft, description: event.target.value })}
              rows={3}
              maxLength={500}
            />
          </label>
        </EditDialog>
      ) : null}
    </section>
  );
}
