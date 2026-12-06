(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.FuneralDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const additionalServices = [
    ["SERVICE-005", "Demo casket", 80000, "USD", 1],
    ["SERVICE-006", "Demo grave stone", 60000, "USD", 1],
    ["SERVICE-007", "Demo grave digging", 45000, "USD", 1],
  ];
  const schemaSql = `
    PRAGMA foreign_keys = ON;
    PRAGMA user_version = 1;
    CREATE TABLE funeral_homes (
      home_id INTEGER PRIMARY KEY,
      home_reference TEXT NOT NULL UNIQUE,
      home_name TEXT NOT NULL
    );
    CREATE TABLE clients (
      client_id INTEGER PRIMARY KEY,
      client_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL
    );
    CREATE TABLE deceased (
      deceased_id INTEGER PRIMARY KEY,
      deceased_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL
    );
    CREATE TABLE cases (
      case_id INTEGER PRIMARY KEY,
      case_reference TEXT NOT NULL UNIQUE,
      home_id INTEGER NOT NULL REFERENCES funeral_homes(home_id),
      client_id INTEGER NOT NULL REFERENCES clients(client_id),
      deceased_id INTEGER NOT NULL UNIQUE REFERENCES deceased(deceased_id),
      status TEXT NOT NULL CHECK (status IN ('arranging', 'scheduled', 'completed', 'cancelled')),
      opened_at TEXT NOT NULL
    );
    CREATE TABLE services (
      service_id INTEGER PRIMARY KEY,
      service_reference TEXT NOT NULL UNIQUE,
      service_name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE case_services (
      case_service_id INTEGER PRIMARY KEY,
      case_id INTEGER NOT NULL REFERENCES cases(case_id),
      service_id INTEGER NOT NULL REFERENCES services(service_id),
      service_name_snapshot TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      unit_price_cents INTEGER NOT NULL CHECK (typeof(unit_price_cents) = 'integer' AND unit_price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('planned', 'completed', 'cancelled')),
      scheduled_at TEXT
    );
    CREATE TABLE payments (
      payment_id INTEGER PRIMARY KEY,
      payment_reference TEXT NOT NULL UNIQUE,
      case_id INTEGER NOT NULL REFERENCES cases(case_id),
      amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX cases_home ON cases(home_id, status);
    CREATE INDEX cases_client ON cases(client_id);
    CREATE INDEX case_services_case ON case_services(case_id, status);
    CREATE INDEX case_services_service ON case_services(service_id);
    CREATE INDEX payments_case ON payments(case_id, status);
  `;
  const seedRows = {
    funeral_homes: [[1, "HOME-001", "Demo Home A"], [2, "HOME-002", "Demo Home B"]],
    clients: [
      [1, "CLIENT-001", "Demo Client A"], [2, "CLIENT-002", "Demo Client B"],
      [3, "CLIENT-003", "Demo Client C"], [4, "CLIENT-004", "Demo Client D"],
    ],
    deceased: [
      [1, "PERSON-001", "Demo Person A"], [2, "PERSON-002", "Demo Person B"],
      [3, "PERSON-003", "Demo Person C"],
    ],
    cases: [
      [1, "CASE-001", 1, 1, 1, "scheduled", "2025-06-01T09:00:00Z"],
      [2, "CASE-002", 1, 2, 2, "arranging", "2025-06-02T09:00:00Z"],
      [3, "CASE-003", 2, 3, 3, "completed", "2025-05-01T09:00:00Z"],
    ],
    services: [
      [1, "SERVICE-001", "Demo arrangements", 120000, "USD", 1],
      [2, "SERVICE-002", "Demo ceremony", 50000, "USD", 1],
      [3, "SERVICE-003", "Demo optional service", 20000, "USD", 1],
      [4, "SERVICE-004", "Demo retired service", 10000, "USD", 0],
      ...additionalServices.map((row, index) => [index + 5, ...row]),
    ],
    case_services: [
      [1, 1, 1, "Demo arrangements", 1, 100000, "USD", "planned", "2025-06-10T10:00:00Z"],
      [2, 1, 2, "Demo ceremony", 1, 50000, "USD", "planned", "2025-06-11T10:00:00Z"],
      [3, 1, 3, "Demo optional service", 1, 20000, "USD", "cancelled", null],
      [4, 3, 1, "Demo arrangements", 1, 120000, "USD", "completed", "2025-05-10T10:00:00Z"],
      [5, 1, 5, "Demo casket", 1, 70000, "USD", "planned", null],
      [6, 1, 6, "Demo grave stone", 1, 60000, "USD", "planned", null],
      [7, 3, 7, "Demo grave digging", 1, 45000, "USD", "completed", null],
    ],
    payments: [
      [1, "PAY-001", 1, 50000, "USD", "paid", "2025-06-01T10:00:00Z"],
      [2, "PAY-002", 1, 100000, "USD", "failed", "2025-06-02T10:00:00Z"],
      [3, "PAY-003", 1, 100000, "USD", "paid", "2025-06-03T10:00:00Z"],
      [4, "PAY-004", 3, 120000, "USD", "refunded", "2025-05-11T10:00:00Z"],
    ],
  };
  function migrate(database) {
    if (database.exec("PRAGMA user_version")[0].values[0][0] !== 0) return false;
    database.run("BEGIN");
    try {
      const statement = database.prepare(`INSERT INTO services
        (service_reference, service_name, price_cents, currency, active)
        SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS
          (SELECT 1 FROM services WHERE service_reference = ?)`);
      try {
        additionalServices.forEach((row) => statement.run([...row, row[0]]));
      } finally {
        statement.free();
      }
      database.run("PRAGMA user_version = 1");
      database.run("COMMIT");
      return true;
    } catch (error) {
      database.run("ROLLBACK");
      throw error;
    }
  }
  const examples = [
    ["Open cases", `SELECT c.case_reference, h.home_name, cl.display_name AS client,
       d.display_name AS deceased_person, c.status
FROM cases c JOIN funeral_homes h ON h.home_id = c.home_id
JOIN clients cl ON cl.client_id = c.client_id
JOIN deceased d ON d.deceased_id = c.deceased_id
WHERE c.status IN ('arranging', 'scheduled') ORDER BY c.case_id;`],
    ["Clients without cases", `SELECT cl.client_reference, cl.display_name
FROM clients cl LEFT JOIN cases c ON c.client_id = cl.client_id
WHERE c.case_id IS NULL ORDER BY cl.client_id;`],
    ["Cases without active services", `SELECT c.case_reference
FROM cases c LEFT JOIN case_services cs ON cs.case_id = c.case_id AND cs.status <> 'cancelled'
WHERE cs.case_service_id IS NULL ORDER BY c.case_id;`],
    ["Planned services with a scheduled time", `SELECT c.case_reference, cs.service_name_snapshot, cs.scheduled_at
FROM case_services cs JOIN cases c ON c.case_id = cs.case_id
WHERE cs.status = 'planned' AND cs.scheduled_at IS NOT NULL AND c.status <> 'cancelled'
ORDER BY cs.scheduled_at, cs.case_service_id;`],
    ["Agreed service totals", `SELECT c.case_reference, cs.currency,
       SUM(cs.quantity * cs.unit_price_cents) AS service_cents
FROM cases c JOIN case_services cs ON cs.case_id = c.case_id
WHERE c.status <> 'cancelled' AND cs.status <> 'cancelled'
GROUP BY c.case_id, cs.currency ORDER BY c.case_id, cs.currency;`],
    ["Paid amounts by currency", `SELECT currency, SUM(amount_cents) AS paid_cents
FROM payments WHERE status = 'paid' GROUP BY currency ORDER BY currency;`],
    ["Historical versus current service prices", `SELECT c.case_reference, cs.service_name_snapshot,
       cs.currency, cs.unit_price_cents AS agreed_cents, s.currency AS current_currency,
       s.price_cents AS current_cents
FROM case_services cs JOIN cases c ON c.case_id = cs.case_id
JOIN services s ON s.service_id = cs.service_id
WHERE cs.unit_price_cents <> s.price_cents OR cs.currency <> s.currency
ORDER BY cs.case_service_id;`],
    ["Caskets, grave stones and grave digging", `SELECT service_reference, service_name, price_cents, currency, active
FROM services WHERE service_reference IN ('SERVICE-005', 'SERVICE-006', 'SERVICE-007')
ORDER BY service_reference;`],
    ["Selected burial items and services", `SELECT c.case_reference, cs.service_name_snapshot,
       cs.quantity, cs.unit_price_cents, cs.currency, cs.status
FROM case_services cs JOIN cases c ON c.case_id = cs.case_id
JOIN services s ON s.service_id = cs.service_id
WHERE s.service_reference IN ('SERVICE-005', 'SERVICE-006', 'SERVICE-007')
ORDER BY cs.case_service_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List cases with their arranging clients.",
      "SELECT c.case_reference, cl.display_name\nFROM cases c INNER JOIN clients cl ON cl.client_id = c.client_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep every client, including those without cases.",
      "SELECT cl.client_reference, c.case_reference\nFROM clients cl LEFT JOIN cases c ON c.client_id = cl.client_id;"],
    ["RIGHT OUTER JOIN", "Keep all services, including those not selected for a case.",
      "SELECT s.service_name, cs.case_id\nFROM case_services cs RIGHT OUTER JOIN services s ON cs.service_id = s.service_id;"],
    ["FULL OUTER JOIN", "Keep cases and service selections; only planned selections match.",
      "SELECT c.case_reference, cs.service_name_snapshot, cs.status\nFROM cases c FULL OUTER JOIN case_services cs ON cs.case_id = c.case_id AND cs.status = 'planned';"],
  ];
  return { schemaSql, seedRows, examples, joins, migrate };
});
