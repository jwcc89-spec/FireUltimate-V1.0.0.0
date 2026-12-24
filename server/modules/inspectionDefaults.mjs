/**
 * Default apparatus inspection seeded for each department. Item ids are stable: saved inspections
 * point at them, and an open deficiency on an item is shown on the next inspection of that unit.
 */
export const DEFAULT_INSPECTION_TEMPLATE_NAME = "Default Engine Inspection";
/** Name used before Logistics 3.1; the default template is renamed from it on first use. */
export const LEGACY_INSPECTION_TEMPLATE_NAME = "Engine / Truck Apparatus Inspection";

const section = (id, title, labels, { defaultNa = false } = {}) => ({
  id,
  title,
  defaultNa,
  items: labels.map((label, index) => ({ id: `${id}-${index + 1}`, label })),
});

export const DEFAULT_INSPECTION_SECTIONS = [
  section("engine", "1. Engine", [
    "Engine oil level",
    "Coolant level",
    "Belts and hoses",
    "Air filter / restriction indicator",
    "Fuel level",
    "DEF level",
    "Leaks (oil, coolant, fuel)",
    "Exhaust system",
  ]),
  section("electrical", "2. Electrical", [
    "Batteries and connections",
    "Charging system / voltmeter",
    "Headlights and marker lights",
    "Brake, turn and backup lights",
    "Emergency warning lights",
    "Siren and air horn",
    "Scene and compartment lights",
    "Radios and mobile data terminal",
  ]),
  section("drivetrain", "3. Drive Train / Chassis", [
    "Transmission fluid level",
    "Service brakes",
    "Parking brake",
    "Air system pressure and drain",
    "Steering",
    "Tires (pressure and tread)",
    "Wheels and lug nuts",
    "Suspension",
  ]),
  section("body", "4. Body", [
    "Windshield and wipers",
    "Mirrors",
    "Doors, latches and compartments",
    "Steps and handrails",
    "Seat belts",
    "Body damage",
    "Ladder rack",
  ]),
  section("pump", "5. Pump Operation", [
    "Pump engages",
    "Primer",
    "Pump pressure and gauges",
    "Discharge and intake valves",
    "Relief valve / pressure governor",
    "Tank level gauge",
    "Water tank full",
    "Foam system",
  ]),
  section(
    "aerials",
    "6. Aerials",
    [
      "Hydraulic fluid level",
      "Outriggers / stabilizers",
      "Aerial raise, rotate and extend",
      "Aerial controls and interlocks",
      "Waterway",
      "Platform / tip controls",
    ],
    { defaultNa: true },
  ),
  section("special", "7. Special Equipment", [
    "Generator",
    "Hydraulic rescue tools",
    "Thermal imaging camera",
    "SCBA and spare cylinders",
    "Saws and power tools",
    "Portable lighting",
  ]),
  section("operation", "8. Operation and Performance", [
    "Starts normally",
    "Gauges and warning lights normal",
    "Shifts properly",
    "Brakes stop straight",
    "No unusual noises or vibration",
    "Road test complete",
  ]),
];

/** Choices for a "level" item, fullest first. */
export const LEVEL_OPTIONS = ["Full", "3/4", "1/2", "1/4", "Empty"];

/** Default daily rig check seeded for each department (Logistics 3.3). Kept short; departments edit it. */
export const DEFAULT_RIG_CHECK_TEMPLATE_NAME = "Default Daily Rig Check";

const level = (id, label, failOptions) => ({ id, label, type: "level", options: LEVEL_OPTIONS, failOptions });

export const DEFAULT_RIG_CHECK_SECTIONS = [
  {
    id: "rig-fluids",
    title: "Fuel and Fluids",
    defaultNa: false,
    items: [
      level("rig-fuel", "Fuel level", ["1/4", "Empty"]),
      level("rig-def", "DEF level", ["1/4", "Empty"]),
      level("rig-tank", "Water tank level", ["1/2", "1/4", "Empty"]),
      { id: "rig-oil", label: "Engine oil level" },
      { id: "rig-coolant", label: "Coolant level" },
    ],
  },
  section("rig-lights", "Lights and Warning Devices", ["Headlights and marker lights", "Emergency lights", "Siren and air horn", "Backup alarm"]),
  section("rig-cab", "Cab and Radios", ["Portable radios charged", "Mobile radio", "Seat belts", "Mirrors and windows"]),
  section("rig-exterior", "Tires and Exterior", ["Tires and wheels", "Compartment doors latched", "Body damage"]),
];
