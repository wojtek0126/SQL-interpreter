(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.GymDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE members (
      member_id INTEGER PRIMARY KEY,
      member_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive')),
      joined_at TEXT NOT NULL
    );
    CREATE TABLE trainers (
      trainer_id INTEGER PRIMARY KEY,
      trainer_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE membership_plans (
      plan_id INTEGER PRIMARY KEY,
      plan_name TEXT NOT NULL UNIQUE,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      duration_days INTEGER NOT NULL CHECK (typeof(duration_days) = 'integer' AND duration_days > 0),
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE memberships (
      membership_id INTEGER PRIMARY KEY,
      membership_reference TEXT NOT NULL UNIQUE,
      member_id INTEGER NOT NULL REFERENCES members(member_id),
      plan_id INTEGER NOT NULL REFERENCES membership_plans(plan_id),
      plan_name_snapshot TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      starts_on TEXT NOT NULL,
      ends_on TEXT NOT NULL CHECK (ends_on >= starts_on),
      status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'cancelled'))
    );
    CREATE TABLE classes (
      class_id INTEGER PRIMARY KEY,
      class_name TEXT NOT NULL UNIQUE,
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE class_sessions (
      session_id INTEGER PRIMARY KEY,
      session_reference TEXT NOT NULL UNIQUE,
      class_id INTEGER NOT NULL REFERENCES classes(class_id),
      trainer_id INTEGER NOT NULL REFERENCES trainers(trainer_id),
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
      capacity INTEGER NOT NULL CHECK (typeof(capacity) = 'integer' AND capacity > 0),
      status TEXT NOT NULL CHECK (status IN ('scheduled', 'completed', 'cancelled'))
    );
    CREATE TABLE bookings (
      booking_id INTEGER PRIMARY KEY,
      booking_reference TEXT NOT NULL UNIQUE,
      session_id INTEGER NOT NULL REFERENCES class_sessions(session_id),
      member_id INTEGER NOT NULL REFERENCES members(member_id),
      status TEXT NOT NULL CHECK (status IN ('booked', 'attended', 'cancelled', 'no_show')),
      booked_at TEXT NOT NULL,
      UNIQUE (session_id, member_id)
    );
    CREATE TABLE visits (
      visit_id INTEGER PRIMARY KEY,
      visit_reference TEXT NOT NULL UNIQUE,
      member_id INTEGER NOT NULL REFERENCES members(member_id),
      checked_in_at TEXT NOT NULL,
      checked_out_at TEXT,
      CHECK (checked_out_at IS NULL OR checked_out_at >= checked_in_at)
    );
    CREATE TABLE payments (
      payment_id INTEGER PRIMARY KEY,
      payment_reference TEXT NOT NULL UNIQUE,
      membership_id INTEGER NOT NULL REFERENCES memberships(membership_id),
      amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX memberships_member ON memberships(member_id, starts_on);
    CREATE INDEX memberships_plan ON memberships(plan_id);
    CREATE INDEX sessions_class ON class_sessions(class_id, starts_at);
    CREATE INDEX sessions_trainer ON class_sessions(trainer_id, starts_at);
    CREATE INDEX bookings_session ON bookings(session_id, status);
    CREATE INDEX bookings_member ON bookings(member_id);
    CREATE INDEX visits_member ON visits(member_id, checked_in_at);
    CREATE INDEX payments_membership ON payments(membership_id);
  `;
  const seedRows = {
    members: [
      [1, "MEM-001", "Demo Member A", "active", "2025-01-01T09:00:00Z"],
      [2, "MEM-002", "Demo Member B", "active", "2025-02-01T09:00:00Z"],
      [3, "MEM-003", "Demo Member C", "inactive", "2025-03-01T09:00:00Z"],
      [4, "MEM-004", "Demo Member D", "active", "2025-04-01T09:00:00Z"],
    ],
    trainers: [
      [1, "TRAIN-001", "Demo Trainer A", "active"],
      [2, "TRAIN-002", "Demo Trainer B", "active"],
      [3, "TRAIN-003", "Demo Trainer C", "inactive"],
    ],
    membership_plans: [
      [1, "Monthly", 5000, "USD", 30, 1],
      [2, "Quarterly", 13000, "USD", 90, 1],
      [3, "Archived", 3000, "USD", 30, 0],
    ],
    memberships: [
      [1, "SUB-001", 1, 1, "Monthly", 4500, "USD", "2025-06-01", "2025-06-30", "active"],
      [2, "SUB-002", 2, 2, "Quarterly", 13000, "USD", "2025-06-01", "2025-08-29", "active"],
      [3, "SUB-003", 3, 1, "Monthly", 5000, "USD", "2025-04-01", "2025-04-30", "expired"],
    ],
    classes: [[1, "Yoga", 1], [2, "Strength", 1], [3, "Archived class", 0]],
    class_sessions: [
      [1, "SESSION-001", 1, 1, "2025-06-10T09:00:00Z", "2025-06-10T10:00:00Z", 2, "scheduled"],
      [2, "SESSION-002", 2, 2, "2025-06-11T09:00:00Z", "2025-06-11T10:00:00Z", 5, "completed"],
      [3, "SESSION-003", 1, 1, "2025-06-12T09:00:00Z", "2025-06-12T10:00:00Z", 3, "cancelled"],
    ],
    bookings: [
      [1, "BOOK-001", 1, 1, "booked", "2025-06-01T10:00:00Z"],
      [2, "BOOK-002", 1, 2, "booked", "2025-06-01T11:00:00Z"],
      [3, "BOOK-003", 1, 3, "cancelled", "2025-06-01T12:00:00Z"],
      [4, "BOOK-004", 2, 1, "attended", "2025-06-01T13:00:00Z"],
    ],
    visits: [
      [1, "VISIT-001", 1, "2025-06-01T08:00:00Z", "2025-06-01T09:00:00Z"],
      [2, "VISIT-002", 1, "2025-06-02T08:00:00Z", null],
      [3, "VISIT-003", 2, "2025-06-03T08:00:00Z", "2025-06-03T09:15:00Z"],
    ],
    payments: [
      [1, "PAY-001", 1, 4500, "USD", "paid", "2025-06-01T09:00:00Z"],
      [2, "PAY-002", 2, 13000, "USD", "failed", "2025-06-01T09:00:00Z"],
      [3, "PAY-003", 2, 13000, "USD", "paid", "2025-06-01T09:05:00Z"],
      [4, "PAY-004", 3, 5000, "USD", "refunded", "2025-04-01T09:00:00Z"],
    ],
  };
  const examples = [
    ["Active memberships", `SELECT m.member_reference, m.display_name, s.plan_name_snapshot,
       s.starts_on, s.ends_on
FROM memberships s JOIN members m ON m.member_id = s.member_id
WHERE s.status = 'active' ORDER BY s.ends_on;`],
    ["Members without memberships", `SELECT m.member_reference, m.display_name
FROM members m LEFT JOIN memberships s ON s.member_id = m.member_id
WHERE s.membership_id IS NULL ORDER BY m.member_id;`],
    ["Scheduled class availability", `SELECT s.session_reference, c.class_name, t.display_name AS trainer,
       s.capacity, COUNT(b.booking_id) AS booked,
       s.capacity - COUNT(b.booking_id) AS available
FROM class_sessions s JOIN classes c ON c.class_id = s.class_id
JOIN trainers t ON t.trainer_id = s.trainer_id
LEFT JOIN bookings b ON b.session_id = s.session_id AND b.status IN ('booked', 'attended')
WHERE s.status = 'scheduled'
GROUP BY s.session_id ORDER BY s.starts_at;`],
    ["Member visits", `SELECT m.member_reference, COUNT(v.visit_id) AS visits
FROM members m LEFT JOIN visits v ON v.member_id = m.member_id
GROUP BY m.member_id ORDER BY m.member_id;`],
    ["Paid amounts by currency", `SELECT currency, SUM(amount_cents) AS paid_cents
FROM payments WHERE status = 'paid' GROUP BY currency;`],
    ["Membership prices versus current plans", `SELECT s.membership_reference, s.plan_name_snapshot,
       s.currency, s.price_cents AS purchased_cents, p.currency AS current_currency,
       p.price_cents AS current_cents
FROM memberships s JOIN membership_plans p ON p.plan_id = s.plan_id
WHERE s.price_cents <> p.price_cents OR s.currency <> p.currency;`],
  ];
  const joins = [
    ["INNER JOIN", "List memberships with their members.",
      "SELECT m.member_reference, s.membership_reference\nFROM members m INNER JOIN memberships s ON s.member_id = m.member_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep every member, including those without visits.",
      "SELECT m.member_reference, v.visit_reference\nFROM members m LEFT JOIN visits v ON v.member_id = m.member_id;"],
    ["RIGHT OUTER JOIN", "Keep all classes, even classes without sessions.",
      "SELECT c.class_name, s.session_reference\nFROM class_sessions s RIGHT OUTER JOIN classes c ON s.class_id = c.class_id;"],
    ["FULL OUTER JOIN", "Keep every member and booking. Only attended bookings match, so other bookings appear unmatched.",
      "SELECT m.member_reference, b.booking_reference, b.status\nFROM members m FULL OUTER JOIN bookings b ON b.member_id = m.member_id AND b.status = 'attended';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
