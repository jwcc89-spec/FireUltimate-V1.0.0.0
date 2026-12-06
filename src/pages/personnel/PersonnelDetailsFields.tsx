import { useEmsLevelOptions, type PersonnelDetailsDraft } from "./personnelForm";

/** First/last name, IDs, contact and EMS fields for Admin Functions > Personnel Management > Users. */
export function PersonnelDetailsFields({
  draft,
  onChange,
  part,
}: {
  draft: PersonnelDetailsDraft;
  onChange: (changes: Partial<PersonnelDetailsDraft>) => void;
  /** "names" = first and last name; "details" = everything else. */
  part: "names" | "details";
}) {
  const levels = useEmsLevelOptions();
  if (part === "names") {
    return (
      <>
        <label>
          First Name
          <input type="text" value={draft.firstName} maxLength={100} onChange={(event) => onChange({ firstName: event.target.value })} />
        </label>
        <label>
          Last Name
          <input type="text" value={draft.lastName} maxLength={100} onChange={(event) => onChange({ lastName: event.target.value })} />
        </label>
      </>
    );
  }
  return (
    <>
      <label>
        Personnel ID
        <input type="text" value={draft.personnelId} maxLength={50} placeholder="Optional" onChange={(event) => onChange({ personnelId: event.target.value })} />
      </label>
      <label>
        Email
        <input type="email" value={draft.email} maxLength={200} onChange={(event) => onChange({ email: event.target.value })} />
      </label>
      <label>
        Mobile Phone
        <input type="tel" value={draft.phone} maxLength={30} placeholder="(815) 555-0142" onChange={(event) => onChange({ phone: event.target.value })} />
      </label>
      <label>
        EMS Certification Level
        <select value={draft.emsLevel} onChange={(event) => onChange({ emsLevel: event.target.value })}>
          <option value="">None</option>
          {levels.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        State EMS License Number
        <input type="text" value={draft.emsLicenseNumber} maxLength={50} onChange={(event) => onChange({ emsLicenseNumber: event.target.value })} />
      </label>
      <label>
        License Expiration
        <input type="date" value={draft.emsLicenseExpiresOn} onChange={(event) => onChange({ emsLicenseExpiresOn: event.target.value })} />
      </label>
    </>
  );
}
