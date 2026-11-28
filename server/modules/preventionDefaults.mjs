/** Fixed Fire Prevention lists for the demo. Editable lists come with the W8 module settings. Keep in step with src/api/prevention.ts. */

export const PROPERTY_TYPES = ["residential", "commercial"];

export const OCCUPANCY_TYPES = [
  "Assembly",
  "Educational",
  "Day Care",
  "Health Care",
  "Ambulatory Health Care",
  "Detention and Correctional",
  "One- and Two-Family Dwelling",
  "Lodging or Rooming House",
  "Hotel or Dormitory",
  "Apartment Building",
  "Residential Board and Care",
  "Mercantile",
  "Business",
  "Fire Department",
  "Industrial",
  "Storage",
  "Mixed Use",
  "Vacant",
  "Other",
];

export const CONTACT_ROLES = ["Owner", "Tenant", "Building Maintenance", "Manager", "Secondary Contact", "Other"];

export const INSPECTION_TYPES = [
  "Annual",
  "Business License",
  "Certificate of Occupancy",
  "Complaint",
  "Fire Alarm Acceptance",
  "Sprinkler Acceptance",
  "Hood System",
  "Plan Review",
  "Pre-Occupancy",
  "Special Event",
  "Self-Inspection",
  "Other",
];

export const INSPECTION_STATUSES = ["Scheduled", "In Progress", "Passed", "Failed", "Pending Reinspection", "Cancelled"];

export const STARTER_INSPECTION_TEMPLATE_NAME = "General Fire Inspection";

const check = (prefix, labels) => labels.map((label, index) => ({ id: `${prefix}-${index + 1}`, label, type: "check", required: true }));

/** Seeded once per department the first time inspection templates are opened. Item ids stay stable. */
export const STARTER_INSPECTION_SECTIONS = [
  {
    id: "egress",
    title: "Exits and Egress",
    items: check("egress", [
      "Exit signs illuminated",
      "Emergency lighting works",
      "Exits and aisles unobstructed",
      "Exit doors open freely (no chains or extra locks)",
    ]),
  },
  {
    id: "protection",
    title: "Fire Protection",
    items: check("protection", [
      "Extinguishers present, charged and tagged within 12 months",
      "Sprinkler system inspected within 12 months",
      "Fire alarm system tested within 12 months",
      "FDC visible and accessible",
      "Kitchen hood system serviced within 6 months",
    ]),
  },
  {
    id: "general",
    title: "General",
    items: check("general", [
      "Address numbers visible from the street",
      "Knox box present and keys current",
      "36 inches of clearance at electrical panels",
      "No extension cords used as permanent wiring",
      "Combustibles stored away from ignition sources",
      "Fire lanes marked and clear",
    ]),
  },
];
