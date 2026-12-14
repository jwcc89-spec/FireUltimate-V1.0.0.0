import { useEffect, useState } from "react";
import { matchPropertiesByAddress, type PropertyContact, type PropertySummary } from "../../api/prevention";
import { errorText } from "../maintenance/maintenanceUtils";

export interface PickedPerson {
  firstName: string;
  lastName: string;
  businessName: string;
  phone: string;
  affiliation: string;
  address: { streetHighwayName: string; poBox: string; apartmentNumber: string; city: string; state: string; zipCode: string };
}

type MatchedProperty = PropertySummary & { contacts: PropertyContact[] };

function contactName(contact: PropertyContact): string {
  return [contact.firstName, contact.lastName].filter(Boolean).join(" ") || contact.businessName || "Unnamed contact";
}

/** The contact's role as a NERIS affiliation when the list has it (any case), otherwise the role as typed. */
function affiliationFor(role: string, options: string[]): string {
  const wanted = role.trim().toLowerCase();
  return options.find((option) => option.toLowerCase() === wanted) ?? role.trim();
}

function toPerson(property: MatchedProperty, contact: PropertyContact, options: string[]): PickedPerson {
  const hasMailing = Boolean(contact.addressStreet || contact.addressCity);
  return {
    firstName: contact.firstName,
    lastName: contact.lastName,
    businessName: contact.businessName,
    phone: contact.phone,
    affiliation: affiliationFor(contact.role, options),
    address: hasMailing
      ? {
          streetHighwayName: contact.addressStreet,
          poBox: "",
          apartmentNumber: contact.addressUnit,
          city: contact.addressCity,
          state: contact.addressState,
          zipCode: contact.addressZip,
        }
      : {
          streetHighwayName: property.address,
          poBox: "",
          apartmentNumber: property.unit,
          city: property.city,
          state: property.state,
          zipCode: property.postalCode,
        },
  };
}

/**
 * NERIS Person section: list the contacts saved on the Fire Prevention property at the incident address.
 * Picking one fills the normal Add Person form, which the user reviews and saves as usual.
 */
export function NerisPropertyContactPicker({
  address,
  affiliationOptions,
  onCancel,
  onPick,
}: {
  address: string;
  affiliationOptions: string[];
  onCancel: () => void;
  onPick: (person: PickedPerson) => void;
}) {
  const [matches, setMatches] = useState<MatchedProperty[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void matchPropertiesByAddress(address)
      .then((next) => {
        if (active) setMatches(next);
      })
      .catch((failure) => {
        if (active) setError(errorText(failure, "Could not look up properties."));
      });
    return () => {
      active = false;
    };
  }, [address]);

  return (
    <div
      className="neris-resource-personnel-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add from Properties"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section className="panel neris-resource-personnel-modal neris-property-picker" onWheel={(event) => event.stopPropagation()}>
        <div className="neris-resource-personnel-modal-header">
          <h3>Add from Properties</h3>
          <button type="button" className="secondary-button compact-button" onClick={onCancel}>
            Close
          </button>
        </div>
        <p className="field-hint">Incident address: {address.trim() || "none entered yet"}</p>
        {error ? <p className="field-error">{error}</p> : null}
        {matches === null && !error ? <p className="field-hint">Looking up properties...</p> : null}
        {matches && matches.length === 0 ? (
          <p className="field-hint">No property in Fire Prevention matches this address. Use Add Person instead.</p>
        ) : null}
        {(matches ?? []).map((property) => (
          <div key={property.id} className="neris-property-picker-group">
            <strong>
              {[property.address, property.unit].filter(Boolean).join(" ")}
              {property.name ? ` (${property.name})` : ""}
            </strong>
            {property.contacts.length === 0 ? <p className="field-hint">This property has no contacts yet.</p> : null}
            <ul>
              {property.contacts.map((contact) => (
                <li key={contact.id}>
                  <button
                    type="button"
                    className="secondary-button compact-button neris-property-picker-contact"
                    onClick={() => onPick(toPerson(property, contact, affiliationOptions))}
                  >
                    <span>
                      {contactName(contact)} - {contact.role || "Contact"}
                    </span>
                    {contact.phone ? <span className="field-hint">{contact.phone}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
