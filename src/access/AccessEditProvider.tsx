import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { PERMISSIONS_CHANGED, notifyPermissionsChanged } from "../useMyPermissions";
import { getGroups, type GroupPerson, type GroupRecord } from "../api/groups";
import {
  getAccessCatalog,
  getAccessGrants,
  getMyAccess,
  saveRoleMinimum,
  type AccessCatalogRow,
  type MyAccess,
  type PersonGrant,
} from "../api/access";
import { errorText } from "../pages/maintenance/maintenanceUtils";
import { isSuperadmin } from "../roleHierarchy";
import { AccessEditContext } from "./accessEditContext";
import { AccessGrantDrawer } from "./AccessGrantDrawer";

interface DrawerData {
  row: AccessCatalogRow;
  groups: GroupRecord[] | null;
  people: GroupPerson[];
  personGrants: PersonGrant[] | null;
}

async function loadDrawerData(permission: string): Promise<DrawerData> {
  const [catalog, groupsResult, grants] = await Promise.all([
    getAccessCatalog(),
    getGroups().catch(() => null),
    getAccessGrants(),
  ]);
  const row = catalog.rows.find((entry) => entry.key === permission);
  if (!row) throw new Error(`Unknown permission "${permission}".`);
  return {
    row,
    groups: groupsResult?.groups ?? null,
    people: groupsResult?.people ?? [],
    personGrants: grants,
  };
}

function EditModeDrawer({ permission, me, onClose }: { permission: string; me: MyAccess; onClose: () => void }) {
  const [data, setData] = useState<DrawerData | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(
    () =>
      loadDrawerData(permission).then((next) => {
        setData(next);
        setError("");
      }),
    [permission],
  );

  useEffect(() => {
    let active = true;
    loadDrawerData(permission)
      .then((next) => {
        if (active) setData(next);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorText(loadError, "Could not load this permission."));
      });
    return () => {
      active = false;
    };
  }, [permission]);

  if (!data || data.row.key !== permission) {
    return (
      <div className="ems-drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <aside className="ems-drawer" role="dialog" aria-label="Edit access">
          <div className="ems-drawer-body">
            <p className={error ? "field-error" : "field-hint"}>{error || "Loading..."}</p>
          </div>
          <footer className="ems-drawer-footer">
            <span />
            <button type="button" className="secondary-button compact-button" onClick={onClose}>
              Close
            </button>
          </footer>
        </aside>
      </div>
    );
  }

  const afterChange = async () => {
    await reload();
    notifyPermissionsChanged();
  };

  return (
    <AccessGrantDrawer
      row={data.row}
      groups={data.groups}
      people={data.people}
      personGrants={data.personGrants}
      canGrantGroups={isSuperadmin(me.role) || me.grants[permission] === true}
      actorRole={me.role}
      onClose={onClose}
      onChanged={afterChange}
      onSaveRoleMinimum={async (minimumRole) => {
        await saveRoleMinimum(permission, minimumRole);
      }}
    />
  );
}

/** Holds the signed-in person's access and the Edit Access mode for everything inside the app shell. */
export function AccessEditProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MyAccess | null>(null);
  const [editModeOn, setEditModeOn] = useState(false);
  const [drawerKey, setDrawerKey] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => {
      getMyAccess()
        .then((next) => {
          if (active) setMe(next);
        })
        .catch(() => {
          if (active) setMe(null);
        });
    };
    load();
    window.addEventListener(PERMISSIONS_CHANGED, load);
    return () => {
      active = false;
      window.removeEventListener(PERMISSIONS_CHANGED, load);
    };
  }, []);

  const editMode = editModeOn && me?.canEditAccess === true;
  const value = useMemo(
    () => ({
      me,
      editMode,
      setEditMode: (next: boolean) => {
        setEditModeOn(next);
        if (!next) setDrawerKey("");
      },
      openAccessDrawer: setDrawerKey,
    }),
    [editMode, me],
  );

  return (
    <AccessEditContext.Provider value={value}>
      {children}
      {editMode && drawerKey && me ? <EditModeDrawer permission={drawerKey} me={me} onClose={() => setDrawerKey("")} /> : null}
    </AccessEditContext.Provider>
  );
}
