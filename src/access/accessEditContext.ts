import { createContext, useContext } from "react";
import type { MyAccess } from "../api/access";

export interface AccessEditState {
  /** null until /api/permissions answers. */
  me: MyAccess | null;
  /** True only for a department superadmin who turned on Edit Access. */
  editMode: boolean;
  setEditMode: (next: boolean) => void;
  openAccessDrawer: (permission: string) => void;
}

export const AccessEditContext = createContext<AccessEditState>({
  me: null,
  editMode: false,
  setEditMode: () => {},
  openAccessDrawer: () => {},
});

export const useAccessEdit = () => useContext(AccessEditContext);
