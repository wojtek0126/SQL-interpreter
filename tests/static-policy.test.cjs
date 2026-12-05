const test = require("node:test");
const assert = require("node:assert/strict");
const { commandFor, validate } = require("../site/query-policy.js");

test("regular role permits selects and select CTEs", () => {
  assert.equal(validate("SELECT * FROM accounts", "user"), "SELECT");
  assert.equal(
    validate("WITH totals AS (SELECT SUM(balance) AS total FROM accounts) SELECT * FROM totals", "user"),
    "SELECT"
  );
});

test("regular role rejects writes, schema changes and pragmas", () => {
  for (const sql of [
    "INSERT INTO accounts(account_id) VALUES (9)",
    "UPDATE accounts SET balance = 0",
    "DELETE FROM accounts",
    "REPLACE INTO accounts(account_id) VALUES (9)",
    "DROP TABLE accounts",
    "PRAGMA foreign_keys = OFF",
    "WITH target AS (SELECT 1) DELETE FROM accounts",
  ]) {
    assert.throws(() => validate(sql, "user"), /Permission denied/);
  }
});

test("admin role allows data writes but not schema changes", () => {
  for (const sql of [
    "INSERT INTO accounts(account_id) VALUES (9)",
    "UPDATE accounts SET balance = 0",
    "DELETE FROM accounts",
    "WITH target AS (SELECT 1) DELETE FROM accounts",
  ]) {
    assert.match(validate(sql, "admin"), /^(INSERT|UPDATE|DELETE)$/);
  }
  assert.throws(() => validate("DROP TABLE accounts", "admin"), /Only SELECT/);
});

test("comments and quoted strings do not fake a command", () => {
  assert.equal(commandFor("-- delete this later\nSELECT 'update; delete' AS note;"), "SELECT");
  assert.equal(commandFor("SELECT \"delete\" FROM accounts;"), "SELECT");
});

test("multiple statements and incomplete SQL are rejected", () => {
  assert.throws(() => validate("SELECT 1; DELETE FROM accounts", "admin"), /one SQL statement/);
  assert.throws(() => validate("SELECT 1;;", "user"), /one SQL statement/);
  assert.throws(() => validate("/* unfinished", "user"), /Unterminated SQL comment/);
  assert.throws(() => validate(" ; ", "user"), /Please enter/);
});
