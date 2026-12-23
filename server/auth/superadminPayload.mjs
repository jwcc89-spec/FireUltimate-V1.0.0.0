/**
 * Admins and below never receive superadmin accounts, so a Department Details save from them
 * leaves those people out. Put their saved entries back so the save does not drop them.
 */

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function lower(value) {
  return String(value ?? "").trim().toLowerCase();
}

/**
 * @param {Record<string, unknown>} payloadToStore payload about to be saved (changed in place)
 * @param {Record<string, unknown>} existingPayload payload saved before this request
 * @param {string[]} superadminUsernames usernames of this department's superadmin accounts
 */
export function keepHiddenSuperadminEntries(payloadToStore, existingPayload, superadminUsernames) {
  const usernames = new Set(superadminUsernames.map(lower).filter(Boolean));
  if (usernames.size === 0) return payloadToStore;

  const hiddenNames = new Set(usernames);
  if (isPlainObject(existingPayload.userFullNames)) {
    for (const [key, value] of Object.entries(existingPayload.userFullNames)) {
      if (usernames.has(lower(key)) && lower(value)) hiddenNames.add(lower(value));
    }
  }

  for (const mapKey of ["userFullNames", "userTypeLabels"]) {
    const next = payloadToStore[mapKey];
    const previous = existingPayload[mapKey];
    if (!isPlainObject(next) || !isPlainObject(previous)) continue;
    const present = new Set(Object.keys(next).map(lower));
    for (const [key, value] of Object.entries(previous)) {
      if (usernames.has(lower(key)) && !present.has(lower(key))) next[key] = value;
    }
  }

  const nextRecords = payloadToStore.schedulerPersonnelRecords;
  const previousRecords = existingPayload.schedulerPersonnelRecords;
  if (Array.isArray(nextRecords) && Array.isArray(previousRecords)) {
    const present = new Set(nextRecords.map((record) => lower(record?.name)));
    for (const record of previousRecords) {
      const name = lower(record?.name);
      if (name && hiddenNames.has(name) && !present.has(name)) nextRecords.push(record);
    }
  }
  return payloadToStore;
}
