import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Search, Users } from "lucide-react";
import { NerisFlatSingleOptionSelect } from "../NerisFlatSelects";
import { getRoleLevel, isSuperadmin } from "../roleHierarchy";
import { notifyPermissionsChanged } from "../useMyPermissions";
import { getGroups, type GroupPerson, type GroupRecord } from "../api/groups";
import {
  AccessForbiddenError,
  getAccessCatalog,
  getAccessGrants,
  getAccountAudit,
  getMyAccess,
  saveRoleMinimum,
  type AccessCatalogRow,
  type AccountAuditEntry,
  type MyAccess,
  type PersonGrant,
} from "../api/access";
import { errorText } from "../pages/maintenance/maintenanceUtils";
import { ACCESS_KIND_LABELS, accessDescription, ROLE_LABELS, groupEffectFor } from "./accessDescriptions";
import { AccessGrantDrawer } from "./AccessGrantDrawer";

const ROLE_ORDER = ["user", "subadmin", "admin", "superadmin"];

function formatAuditTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    hourCycle: "h23",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sectionId(section: string): string {
  return `access-section-${section.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function matchesSearch(row: AccessCatalogRow, term: string): boolean {
  if (!term) return true;
  const haystack = [row.label, row.key, row.section, accessDescription(row.key)].join(" ").toLowerCase();
  return term
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

export function AccessSettingsPage() {
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [rows, setRows] = useState<AccessCatalogRow[] | null>(null);
  const [me, setMe] = useState<MyAccess | null>(null);
  const [groups, setGroups] = useState<GroupRecord[] | null>(null);
  const [people, setPeople] = useState<GroupPerson[]>([]);
  const [personGrants, setPersonGrants] = useState<PersonGrant[] | null>(null);
  const [audit, setAudit] = useState<AccountAuditEntry[] | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set());
  const [drawerKey, setDrawerKey] = useState("");
  const [savingKey, setSavingKey] = useState("");
  const cardsRef = useRef<HTMLDivElement | null>(null);

  const loadOverrides = useCallback(async (canEditAccess: boolean) => {
    const [groupsResult, grantsResult] = await Promise.allSettled([
      getGroups(),
      canEditAccess ? getAccessGrants() : Promise.resolve(null),
    ]);
    if (groupsResult.status === "fulfilled") {
      setGroups(groupsResult.value.groups);
      setPeople(groupsResult.value.people);
    } else {
      setGroups(null);
    }
    setPersonGrants(grantsResult.status === "fulfilled" ? grantsResult.value : null);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getAccessCatalog(), getMyAccess()])
      .then(async ([catalog, mine]) => {
        if (!active) return;
        setRows(catalog.rows);
        setMe({ ...mine, canEditAccess: catalog.canEditAccess });
        await loadOverrides(catalog.canEditAccess);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        if (loadError instanceof AccessForbiddenError) {
          setHidden(true);
          return;
        }
        setError(errorText(loadError, "Could not load who can do what."));
      });
    getAccountAudit()
      .then((entries) => {
        if (active) setAudit(entries);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [loadOverrides]);

  const term = search.trim().toLowerCase();
  const sections = useMemo(() => {
    const map = new Map<string, AccessCatalogRow[]>();
    for (const row of rows ?? []) {
      const bucket = map.get(row.section) ?? [];
      bucket.push(row);
      map.set(row.section, bucket);
    }
    return [...map.entries()].map(([name, list]) => ({
      name,
      rows: list,
      visibleRows: list.filter((row) => matchesSearch(row, term)),
    }));
  }, [rows, term]);
  const visibleSections = sections.filter((section) => section.visibleRows.length > 0);

  const overrideCount = useCallback(
    (key: string) =>
      (groups ?? []).filter((group) => groupEffectFor(group, key) !== "").length +
      (personGrants ?? []).filter((grant) => grant.permission === key && grant.userId).length,
    [groups, personGrants],
  );

  if (hidden) return null;
  if (!rows || !me) {
    return error ? <p className="auth-error">{error}</p> : <p className="field-hint">Loading who can do what...</p>;
  }

  const actorLevel = getRoleLevel(me.role);
  const roleChoices = ROLE_ORDER.filter((role) => getRoleLevel(role) <= actorLevel).map((role) => ({
    value: role,
    label: ROLE_LABELS[role],
  }));

  const toggleSection = (name: string) =>
    setOpenSections((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const jumpToSection = (name: string) => {
    setOpenSections((previous) => new Set(previous).add(name));
    window.requestAnimationFrame(() => {
      cardsRef.current?.querySelector(`#${sectionId(name)}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const saveMinimum = (permission: string, minimumRole: string) => {
    setError("");
    setSaved("");
    setSavingKey(permission);
    saveRoleMinimum(permission, minimumRole)
      .then((minimums) => {
        setRows((previous) =>
          (previous ?? []).map((row) => ({ ...row, minimumRole: minimums[row.key] ?? row.minimumRole })),
        );
        setSaved("Saved.");
        notifyPermissionsChanged();
      })
      .catch((saveError: unknown) => setError(errorText(saveError, "That permission was not saved.")))
      .finally(() => setSavingKey(""));
  };

  const drawerRow = rows.find((row) => row.key === drawerKey) ?? null;

  return (
    <div className="access-settings">
      <p className="field-hint">
        Pick the lowest role allowed for each action. A higher role can still do it. You can set an action to your
        role or a lower role. Use <strong>Groups / People</strong> to allow or deny a group or a single person.
      </p>
      {error ? <p className="auth-error">{error}</p> : null}
      {saved ? <p className="save-message">{saved}</p> : null}

      <div className="access-layout">
        <nav className="access-nav" aria-label="Access sections">
          <label className="access-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={search}
              placeholder="Search permissions"
              aria-label="Search permissions"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <ul>
            {sections.map((section) => {
              const count = section.visibleRows.length;
              return (
                <li key={section.name}>
                  <button
                    type="button"
                    className={`access-nav-item${openSections.has(section.name) ? " active" : ""}`}
                    disabled={count === 0}
                    onClick={() => jumpToSection(section.name)}
                  >
                    <span>{section.name}</span>
                    <span className="access-nav-count">{term ? `${count}/${section.rows.length}` : count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="access-cards" ref={cardsRef}>
          {visibleSections.length === 0 ? <p className="field-hint">No permissions match "{search}".</p> : null}
          {visibleSections.map((section) => {
            const open = term !== "" || openSections.has(section.name);
            return (
              <section key={section.name} id={sectionId(section.name)} className="access-section-card">
                <button
                  type="button"
                  className="access-section-header"
                  aria-expanded={open}
                  onClick={() => toggleSection(section.name)}
                >
                  {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                  <span>{section.name}</span>
                  <span className="access-nav-count">{section.visibleRows.length}</span>
                </button>
                {open ? (
                  <div className="access-section-rows">
                    {section.visibleRows.map((row) => {
                      const canEdit = actorLevel >= getRoleLevel(row.minimumRole);
                      const count = overrideCount(row.key);
                      const buildsOn = row.inherits ? rows.find((entry) => entry.key === row.inherits) : undefined;
                      return (
                        <div key={row.key} className="access-row">
                          <div className="access-row-text">
                            <div className="access-row-title">
                              <strong>{row.label}</strong>
                              <span className="access-kind-chip">{ACCESS_KIND_LABELS[row.kind] ?? row.kind}</span>
                            </div>
                            {accessDescription(row.key) ? (
                              <span className="field-hint">{accessDescription(row.key)}</span>
                            ) : null}
                            {buildsOn || row.minimumRole !== row.defaultMinimumRole ? (
                              <span className="access-row-meta">
                                {buildsOn ? `Builds on: ${buildsOn.label}. ` : ""}
                                {row.minimumRole !== row.defaultMinimumRole
                                  ? `Default: ${ROLE_LABELS[row.defaultMinimumRole] ?? row.defaultMinimumRole}.`
                                  : ""}
                              </span>
                            ) : null}
                          </div>
                          <div className="access-row-controls">
                            <NerisFlatSingleOptionSelect
                              inputId={`access-minimum-${row.key}`}
                              value={row.minimumRole}
                              options={
                                canEdit
                                  ? roleChoices
                                  : [{ value: row.minimumRole, label: ROLE_LABELS[row.minimumRole] ?? row.minimumRole }]
                              }
                              usePortal
                              disabled={!canEdit || savingKey === row.key}
                              onChange={(next) => {
                                if (next && next !== row.minimumRole) saveMinimum(row.key, next);
                              }}
                            />
                            <button
                              type="button"
                              className="rl-box-button access-grants-link"
                              onClick={() => setDrawerKey(row.key)}
                            >
                              <Users size={14} aria-hidden="true" /> {personGrants ? "Groups / People" : "Groups"} ({count})
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}

          {audit ? (
            <section className="access-section-card">
              <button
                type="button"
                className="access-section-header"
                aria-expanded={auditOpen}
                onClick={() => setAuditOpen((previous) => !previous)}
              >
                {auditOpen ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                <span>Recent account changes</span>
                <span className="access-nav-count">{audit.length}</span>
              </button>
              {auditOpen ? (
                <div className="access-section-rows">
                  {audit.length === 0 ? (
                    <p className="field-hint">No account changes have been recorded yet.</p>
                  ) : (
                    <ul className="settings-list">
                      {audit.map((entry) => (
                        <li key={entry.id}>
                          {formatAuditTime(entry.createdAt)} CT — {entry.actorUsername} {entry.action}{" "}
                          {entry.targetUsername}. {entry.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>

      {drawerRow ? (
        <AccessGrantDrawer
          row={drawerRow}
          groups={groups}
          people={people}
          personGrants={personGrants}
          canGrantGroups={isSuperadmin(me.role) || me.grants[drawerRow.key] === true}
          actorRole={me.role}
          onClose={() => setDrawerKey("")}
          onChanged={async () => {
            await loadOverrides(me.canEditAccess);
            notifyPermissionsChanged();
          }}
        />
      ) : null}
    </div>
  );
}
