(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.HospitalDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE departments (
      department_id INTEGER PRIMARY KEY,
      department_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE providers (
      provider_id INTEGER PRIMARY KEY,
      provider_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      department_id INTEGER NOT NULL REFERENCES departments(department_id),
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE patients (
      patient_id INTEGER PRIMARY KEY,
      patient_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE appointments (
      appointment_id INTEGER PRIMARY KEY,
      appointment_reference TEXT NOT NULL UNIQUE,
      patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
      provider_id INTEGER NOT NULL REFERENCES providers(provider_id),
      scheduled_start TEXT NOT NULL,
      scheduled_end TEXT NOT NULL CHECK (scheduled_end > scheduled_start),
      status TEXT NOT NULL CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show'))
    );
    CREATE TABLE encounters (
      encounter_id INTEGER PRIMARY KEY,
      encounter_reference TEXT NOT NULL UNIQUE,
      patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
      provider_id INTEGER NOT NULL REFERENCES providers(provider_id),
      appointment_id INTEGER UNIQUE REFERENCES appointments(appointment_id),
      started_at TEXT NOT NULL,
      ended_at TEXT,
      status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'cancelled')),
      CHECK (ended_at IS NULL OR ended_at >= started_at)
    );
    CREATE TABLE diagnosis_codes (
      diagnosis_id INTEGER PRIMARY KEY,
      code_system TEXT NOT NULL,
      code TEXT NOT NULL,
      description TEXT NOT NULL,
      UNIQUE (code_system, code)
    );
    CREATE TABLE encounter_diagnoses (
      encounter_id INTEGER NOT NULL REFERENCES encounters(encounter_id),
      diagnosis_id INTEGER NOT NULL REFERENCES diagnosis_codes(diagnosis_id),
      recorded_at TEXT NOT NULL,
      PRIMARY KEY (encounter_id, diagnosis_id)
    );
    CREATE TABLE medication_orders (
      medication_order_id INTEGER PRIMARY KEY,
      order_reference TEXT NOT NULL UNIQUE,
      encounter_id INTEGER NOT NULL REFERENCES encounters(encounter_id),
      provider_id INTEGER NOT NULL REFERENCES providers(provider_id),
      medication_code TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('ordered', 'completed', 'cancelled')),
      ordered_at TEXT NOT NULL
    );
    CREATE INDEX providers_department ON providers(department_id);
    CREATE INDEX appointments_patient ON appointments(patient_id, scheduled_start);
    CREATE INDEX appointments_provider ON appointments(provider_id, scheduled_start);
    CREATE INDEX encounters_patient ON encounters(patient_id, started_at);
    CREATE INDEX encounters_provider ON encounters(provider_id);
    CREATE INDEX encounter_diagnoses_code ON encounter_diagnoses(diagnosis_id);
    CREATE INDEX medication_orders_encounter ON medication_orders(encounter_id);
    CREATE INDEX medication_orders_provider ON medication_orders(provider_id);
  `;
  const seedRows = {
    departments: [
      [1, "GEN", "General clinic"], [2, "IMG", "Imaging"], [3, "LAB", "Laboratory"],
    ],
    providers: [
      [1, "PROV-001", "Demo Provider A", 1, "active"],
      [2, "PROV-002", "Demo Provider B", 2, "active"],
      [3, "PROV-003", "Demo Provider C", 3, "inactive"],
    ],
    patients: [
      [1, "PAT-001", "Demo Patient A", "active"],
      [2, "PAT-002", "Demo Patient B", "active"],
      [3, "PAT-003", "Demo Patient C", "active"],
      [4, "PAT-004", "Demo Patient D", "inactive"],
    ],
    appointments: [
      [1, "APPT-001", 1, 1, "2025-06-01T09:00:00Z", "2025-06-01T09:30:00Z", "completed"],
      [2, "APPT-002", 2, 2, "2025-06-02T10:00:00Z", "2025-06-02T10:30:00Z", "scheduled"],
      [3, "APPT-003", 1, 1, "2025-06-03T11:00:00Z", "2025-06-03T11:30:00Z", "cancelled"],
      [4, "APPT-004", 3, 1, "2025-06-04T09:00:00Z", "2025-06-04T09:30:00Z", "completed"],
    ],
    encounters: [
      [1, "ENC-001", 1, 1, 1, "2025-06-01T09:00:00Z", "2025-06-01T09:30:00Z", "completed"],
      [2, "ENC-002", 3, 1, 4, "2025-06-04T09:00:00Z", null, "in_progress"],
      [3, "ENC-003", 1, 2, null, "2025-06-05T10:00:00Z", "2025-06-05T10:20:00Z", "completed"],
    ],
    diagnosis_codes: [
      [1, "DEMO", "DEMO-DX-001", "Fictional diagnosis A"],
      [2, "DEMO", "DEMO-DX-002", "Fictional diagnosis B"],
      [3, "DEMO", "DEMO-DX-003", "Fictional diagnosis C"],
    ],
    encounter_diagnoses: [
      [1, 1, "2025-06-01T09:15:00Z"],
      [1, 2, "2025-06-01T09:20:00Z"],
      [2, 1, "2025-06-04T09:10:00Z"],
    ],
    medication_orders: [
      [1, "MED-001", 1, 1, "DEMO-MED-A", "completed", "2025-06-01T09:20:00Z"],
      [2, "MED-002", 2, 1, "DEMO-MED-B", "ordered", "2025-06-04T09:15:00Z"],
      [3, "MED-003", 1, 1, "DEMO-MED-C", "cancelled", "2025-06-01T09:25:00Z"],
    ],
  };
  const examples = [
    ["Provider appointment schedule", `SELECT p.display_name AS provider, a.appointment_reference,
       a.scheduled_start, a.status
FROM appointments a JOIN providers p ON p.provider_id = a.provider_id
ORDER BY a.scheduled_start;`],
    ["Patients without encounters", `SELECT p.patient_reference, p.display_name
FROM patients p LEFT JOIN encounters e ON e.patient_id = p.patient_id
WHERE e.encounter_id IS NULL ORDER BY p.patient_id;`],
    ["Encounters in progress", `SELECT e.encounter_reference, p.patient_reference,
       v.display_name AS provider, e.started_at
FROM encounters e JOIN patients p ON p.patient_id = e.patient_id
JOIN providers v ON v.provider_id = e.provider_id
WHERE e.status = 'in_progress';`],
    ["Diagnosis counts", `SELECT d.code, d.description, COUNT(ed.encounter_id) AS encounter_count
FROM diagnosis_codes d LEFT JOIN encounter_diagnoses ed ON ed.diagnosis_id = d.diagnosis_id
GROUP BY d.diagnosis_id ORDER BY d.code;`],
    ["Open medication orders", `SELECT m.order_reference, m.medication_code, e.encounter_reference,
       p.patient_reference, m.ordered_at
FROM medication_orders m JOIN encounters e ON e.encounter_id = m.encounter_id
JOIN patients p ON p.patient_id = e.patient_id
WHERE m.status = 'ordered' ORDER BY m.ordered_at;`],
    ["Encounters per department", `SELECT d.name, COUNT(e.encounter_id) AS encounter_count
FROM departments d LEFT JOIN providers p ON p.department_id = d.department_id
LEFT JOIN encounters e ON e.provider_id = p.provider_id
GROUP BY d.department_id ORDER BY d.department_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List encounters with their patients.",
      "SELECT e.encounter_reference, p.patient_reference\nFROM encounters e INNER JOIN patients p ON p.patient_id = e.patient_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep every patient, including those without an encounter.",
      "SELECT p.patient_reference, e.encounter_reference\nFROM patients p LEFT JOIN encounters e ON e.patient_id = p.patient_id;"],
    ["RIGHT OUTER JOIN", "Keep every department, including departments with no active providers.",
      "SELECT d.name, p.provider_reference\nFROM providers p RIGHT OUTER JOIN departments d ON p.department_id = d.department_id AND p.status = 'active';"],
    ["FULL OUTER JOIN", "Keep all appointments and encounters; unmatched rows may represent an appointment without an encounter or an unplanned encounter.",
      "SELECT a.appointment_reference, e.encounter_reference\nFROM appointments a FULL OUTER JOIN encounters e ON e.appointment_id = a.appointment_id;"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
