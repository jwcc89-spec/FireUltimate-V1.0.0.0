import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { NerisFlatSingleOptionSelect } from "../NerisFlatSelects";
import { saveGroupPermission, type GroupPerson, type GroupRecord } from "../api/groups";
import {
  getWhoHasAccess,
  savePersonGrant,
  type AccessCatalogRow,
  type PersonGrant,
  type WhoHasAccessRow,
} from "../api/access";
import { errorText } from "../pages/maintenance/maintenanceUtils";
import { getRoleLevel } from "../roleHierarchy";
import { ROLE_LABELS, accessDescription, asEffect, groupEffectFor, type Effect } from "./accessDescriptions";

const EFFECT_OPTIONS = [
  { value: "", label: "Inherited" },
  { value: "allow", label: "Allow" },
  { value: "deny", label: "Deny" },
];
const ADD_EFFECT_OPTIONS = EFFECT_OPTIONS.slice(1);
function roleMinimumOptions(actorRole: string) {
  const actorLevel = getRoleLevel(actorRole);
  return ["user", "subadmin", "admin", "superadmin"]
    .filter((value) => getRoleLevel(value) <= actorLevel)
    .map((value) => ({ value, label: ROLE_LABELS[value] ?? value }));
}

function whoReason(row: WhoHasAccessRow, minimumRole: string): string {
  if (row.reason === "Role") return `${ROLE_LABELS[row.role] ?? row.role} role`;
  if (row.reason === "Role too low") return `Below ${ROLE_LABELS[minimumRole] ?? minimumRole}`;
  return row.reason;
}

export function AccessGrantDrawer({
  row,
  groups,
  people,
  personGrants,
  canGrantGroups,
  actorRole,
  onClose,
  onChanged,
  onSaveRoleMinimum,
}: {
  row: AccessCatalogRow;
  /** null when this account cannot open Manage Groups. */
  groups: GroupRecord[] | null;
  people: GroupPerson[];
  /** null when this account cannot edit access (admin and above can). */
  personGrants: PersonGrant[] | null;
  /** False when the signed-in person does not hold this permission; group and person overrides are then read only. */
  canGrantGroups: boolean;
  actorRole: string;
  onClose: () => void;
  onChanged: () => Promise<void>;
  /** When set, the role minimum can be changed from the drawer. */
  onSaveRoleMinimum?: (minimumRole: string) => Promise<void>;
}) {
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");
  const [newPersonId, setNewPersonId] = useState("");
  const [newPersonEffect, setNewPersonEffect] = useState<Effect>("allow");
  const [whoVersion, setWhoVersion] = useState(0);
  const [who, setWho] = useState<{ key: string; rows: WhoHasAccessRow[] | null; error: string }>({
    key: "",
    rows: null,
    error: "",
  });
  const showWho = personGrants !== null;

  useEffect(() => {
    if (!showWho) return;
    let active = true;
    getWhoHasAccess(row.key)
      .then((rows) => {
        if (active) setWho({ key: row.key, rows, error: "" });
      })
      .catch((loadError: unknown) => {
        if (active) {
          setWho({ key: row.key, rows: null, error: errorText(loadError, "Could not load who has access.") });
        }
      });
    return () => {
      active = false;
    };
  }, [row.key, showWho, whoVersion]);
  const whoCurrent = who.key === row.key ? who : null;
  const whoAllowed = whoCurrent?.rows?.filter((entry) => entry.hasAccess).length ?? 0;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const peopleById = useMemo(() => new Map(people.map((person) => [person.userId, person])), [people]);
  const personRows = useMemo(
    () =>
      (personGrants ?? [])
        .filter((grant) => grant.permission === row.key && grant.userId)
        .map((grant) => ({ grant, person: peopleById.get(grant.userId) }))
        .sort((left, right) =>
          (left.person?.fullName ?? "").localeCompare(right.person?.fullName ?? "", undefined, { sensitivity: "base" }),
        ),
    [peopleById, personGrants, row.key],
  );
  const personOptions = useMemo(() => {
    const taken = new Set(personRows.map((entry) => entry.grant.userId));
    return people
      .filter((person) => !taken.has(person.userId))
      .map((person) => ({ value: person.userId, label: `${person.fullName} (${person.username})` }));
  }, [people, personRows]);

  const run = (key: string, action: () => Promise<void>, fallback: string) => {
    setSavingKey(key);
    setError("");
    void action()
      .then(onChanged)
      .then(() => setWhoVersion((version) => version + 1))
      .catch((saveError) => setError(errorText(saveError, fallback)))
      .finally(() => setSavingKey(""));
  };

  const setGroupEffect = (group: GroupRecord, effect: string) =>
    run(`group-${group.id}`, () => saveGroupPermission(group.id, row.key, asEffect(effect)), "Could not save this group override.");

  const setPersonEffect = (userId: string, effect: Effect) =>
    run(`person-${userId}`, () => savePersonGrant(row.key, userId, effect), "Could not save this person override.");

  const addPerson = () => {
    if (!newPersonId) return;
    const userId = newPersonId;
    run(
      "person-new",
      async () => {
        await savePersonGrant(row.key, userId, newPersonEffect);
        setNewPersonId("");
      },
      "Could not add this person override.",
    );
  };

  return (
    <div className="ems-drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="ems-drawer" role="dialog" aria-label={`Groups and people for ${row.label}`}>
        <header className="ems-drawer-header">
          <div>
            <h2>{row.label}</h2>
            <p>{accessDescription(row.key) || row.section}</p>
          </div>
          <button type="button" className="ems-icon-button" aria-label="Close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="ems-drawer-body">
          <section className="ems-drawer-section">
            <h3>Role minimum</h3>
            {onSaveRoleMinimum ? (
              <NerisFlatSingleOptionSelect
                inputId={`access-drawer-role-${row.key}`}
                value={row.minimumRole}
                options={roleMinimumOptions(actorRole)}
                usePortal
                disabled={savingKey !== ""}
                onChange={(next) =>
                  next && next !== row.minimumRole
                    ? run("role", () => onSaveRoleMinimum(next), "Could not save the role minimum.")
                    : undefined
                }
              />
            ) : null}
            <p className="field-hint">
              {ROLE_LABELS[row.minimumRole] ?? row.minimumRole} and above, unless a group or person override below
              says otherwise. Person overrides win over group overrides; a group Deny wins over a group Allow.
            </p>
          </section>

          <section className="ems-drawer-section">
            <h3>Group overrides</h3>
            {groups === null ? (
              <p className="field-hint">You do not have access to Manage Groups.</p>
            ) : groups.length === 0 ? (
              <p className="field-hint">No groups yet. Create groups in Admin Functions &gt; Manage Groups.</p>
            ) : (
              <>
                {!canGrantGroups ? (
                  <p className="field-hint">You can only set group overrides for permissions you hold yourself.</p>
                ) : null}
                <div className="access-grant-list">
                  {groups.map((group) => (
                    <div key={group.id} className="access-grant-row">
                      <div>
                        <strong>{group.name}</strong>
                        <span className="field-hint">
                          {group.members.length} {group.members.length === 1 ? "member" : "members"}
                        </span>
                      </div>
                      <NerisFlatSingleOptionSelect
                        inputId={`access-group-${row.key}-${group.id}`}
                        value={groupEffectFor(group, row.key)}
                        options={EFFECT_OPTIONS}
                        usePortal
                        disabled={!canGrantGroups || savingKey !== ""}
                        onChange={(next) => setGroupEffect(group, next)}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="ems-drawer-section">
            <h3>Person overrides</h3>
            {personGrants === null ? (
              <p className="field-hint">Only an admin can set overrides for a single person.</p>
            ) : (
              <>
                {!canGrantGroups ? (
                  <p className="field-hint">You can only set person overrides for permissions you hold yourself.</p>
                ) : null}
                {personRows.length === 0 ? <p className="field-hint">No person overrides.</p> : null}
                <div className="access-grant-list">
                  {personRows.map(({ grant, person }) => (
                    <div key={grant.id} className="access-grant-row">
                      <div>
                        <strong>{person?.fullName ?? "Unknown account"}</strong>
                        <span className="field-hint">{person?.username ?? grant.userId}</span>
                      </div>
                      <div className="access-grant-row-actions">
                        <NerisFlatSingleOptionSelect
                          inputId={`access-person-${row.key}-${grant.userId}`}
                          value={grant.effect}
                          options={ADD_EFFECT_OPTIONS}
                          usePortal
                          disabled={!canGrantGroups || savingKey !== ""}
                          onChange={(next) => setPersonEffect(grant.userId, asEffect(next))}
                        />
                        <button
                          type="button"
                          className="secondary-button compact-button"
                          disabled={!canGrantGroups || savingKey !== ""}
                          onClick={() => setPersonEffect(grant.userId, "")}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="access-grant-add">
                  <NerisFlatSingleOptionSelect
                    inputId={`access-person-new-${row.key}`}
                    value={newPersonId}
                    options={personOptions}
                    placeholder={personOptions.length ? "Select a person" : "Everyone already has an override"}
                    usePortal
                    disabled={!canGrantGroups || savingKey !== ""}
                    onChange={setNewPersonId}
                  />
                  <NerisFlatSingleOptionSelect
                    inputId={`access-person-new-effect-${row.key}`}
                    value={newPersonEffect}
                    options={ADD_EFFECT_OPTIONS}
                    usePortal
                    disabled={!canGrantGroups || savingKey !== ""}
                    onChange={(next) => setNewPersonEffect(asEffect(next) || "allow")}
                  />
                  <button
                    type="button"
                    className="primary-button compact-button"
                    disabled={!canGrantGroups || !newPersonId || savingKey !== ""}
                    onClick={addPerson}
                  >
                    Add
                  </button>
                </div>
              </>
            )}
          </section>
          {showWho ? (
            <section className="ems-drawer-section">
              <h3>Who has access now</h3>
              {!whoCurrent ? (
                <p className="field-hint">Loading...</p>
              ) : whoCurrent.error ? (
                <p className="field-error">{whoCurrent.error}</p>
              ) : (
                <>
                  <p className="field-hint">
                    {whoAllowed} of {whoCurrent.rows?.length ?? 0} people have access.
                  </p>
                  <div className="access-who-list">
                    {(whoCurrent.rows ?? []).map((entry) => (
                      <div key={entry.userId} className="access-who-row">
                        <div>
                          <strong>{entry.fullName}</strong>
                          <span className="field-hint">{whoReason(entry, row.minimumRole)}</span>
                        </div>
                        <span className={`access-who-chip ${entry.hasAccess ? "is-allowed" : "is-blocked"}`}>
                          {entry.hasAccess ? "Has access" : "No access"}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          ) : null}
          {error ? <p className="field-error">{error}</p> : null}
        </div>
        <footer className="ems-drawer-footer">
          <span className="field-hint">{savingKey ? "Saving..." : "Changes save right away."}</span>
          <button type="button" className="secondary-button compact-button" onClick={onClose}>
            Close
          </button>
        </footer>
      </aside>
    </div>
  );
}
