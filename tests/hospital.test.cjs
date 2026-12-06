const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/hospital.js");
const { validate } = require("../site/query-policy.js");

async function createDatabase() {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(dataset.schemaSql);
  for (const [table, rows] of Object.entries(dataset.seedRows)) {
    const placeholders = rows[0].map(() => "?").join(", ");
    for (const row of rows) db.run(`INSERT INTO ${table} VALUES (${placeholders})`, row);
  }
  return db;
}

test("hospital queries and joins work with fictional data", async () => {
  const db = await createDatabase();
  try {
    for (const [, sql] of dataset.examples) {
      assert.equal(validate(sql, "user"), "SELECT");
      assert.doesNotThrow(() => db.exec(sql));
    }
    for (const [, , sql] of dataset.joins) assert.doesNotThrow(() => db.exec(sql));
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [
      ["PAT-002", "Demo Patient B"], ["PAT-004", "Demo Patient D"],
    ]);
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [
      ["ENC-002", "PAT-003", "Demo Provider A", "2025-06-04T09:00:00Z"],
    ]);
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, [
      ["DEMO-DX-001", "Fictional diagnosis A", 2],
      ["DEMO-DX-002", "Fictional diagnosis B", 1],
      ["DEMO-DX-003", "Fictional diagnosis C", 0],
    ]);
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, [
      ["MED-002", "DEMO-MED-B", "ENC-002", "PAT-003", "2025-06-04T09:15:00Z"],
    ]);
    assert.deepEqual(db.exec(dataset.examples[5][1])[0].values, [
      ["General clinic", 2], ["Imaging", 1], ["Laboratory", 0],
    ]);
  } finally {
    db.close();
  }
});

test("hospital constraints reject invalid relationships, identifiers and statuses", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE appointments SET patient_id = 999 WHERE appointment_id = 1",
      "UPDATE appointments SET scheduled_end = scheduled_start WHERE appointment_id = 1",
      "UPDATE encounters SET ended_at = '2020-01-01T00:00:00Z' WHERE encounter_id = 1",
      "UPDATE encounters SET appointment_id = 1 WHERE encounter_id = 2",
      "UPDATE encounters SET status = 'unknown' WHERE encounter_id = 1",
      "UPDATE medication_orders SET provider_id = 999 WHERE medication_order_id = 1",
      "UPDATE medication_orders SET status = 'unknown' WHERE medication_order_id = 1",
      "INSERT INTO encounter_diagnoses VALUES (1, 1, '2025-06-01T09:15:00Z')",
      "DELETE FROM patients WHERE patient_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
