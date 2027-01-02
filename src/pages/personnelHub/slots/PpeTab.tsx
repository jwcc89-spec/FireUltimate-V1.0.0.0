import { useEffect, useState, type FC } from "react";
import { getMemberPpe, type PpeItem } from "../../../api/ppe";
import { errorText, formatDateKey } from "../../maintenance/maintenanceUtils";
import type { PersonTabSlotProps } from "./slotTypes";

/** Person page slot, Lane C: this member's gear and due checks. */
export const PpeTab: FC<PersonTabSlotProps> = ({ userId }) => {
  const [items, setItems] = useState<PpeItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getMemberPpe(userId)
      .then(setItems)
      .catch((loadError) => setError(errorText(loadError, "Could not load PPE.")));
  }, [userId]);
  if (error) return <p className="field-error">{error}</p>;
  if (!items) return <p className="field-hint">Loading PPE...</p>;
  if (items.length === 0) return <p className="field-hint">No gear assigned.</p>;
  return (
    <ul className="ppe-person-list">
      {items.map((item) => (
        <li key={item.id}>
          <strong>{item.typeName}</strong>
          {item.retirementDate ? ` · retires ${formatDateKey(item.retirementDate)}` : ""}
          {item.routineOverdue ? " · routine check due" : item.routineDue ? ` · routine due ${formatDateKey(item.routineDue)}` : ""}
        </li>
      ))}
    </ul>
  );
};
