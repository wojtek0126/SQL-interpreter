const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const { clear, load, save } = require("../site/database-storage.js");

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("saved database bytes are restored from browser storage", () => {
  const storage = createStorage();
  const bytes = Uint8Array.from([0, 1, 2, 128, 255]);
  save({ export: () => bytes }, storage);

  const restored = load({ Database: class { constructor(value) { this.bytes = value; } } }, storage, () => {
    assert.fail("should restore the saved database");
  });
  assert.deepEqual(restored.bytes, bytes);
});

test("missing saved data creates the seeded database", () => {
  const seededDatabase = {};
  assert.equal(load({}, createStorage(), () => seededDatabase), seededDatabase);
});

test("clearing saved data makes the next load start from the seed", () => {
  const storage = createStorage();
  save({ export: () => Uint8Array.from([1, 2, 3]) }, storage);
  clear(storage);

  const seededDatabase = {};
  assert.equal(load({}, storage, () => seededDatabase), seededDatabase);
});

test("SQLite data survives a save and reload", async () => {
  const SQL = await initSqlJs();
  const storage = createStorage();
  const original = new SQL.Database();
  original.run("CREATE TABLE notes (note TEXT); INSERT INTO notes VALUES ('saved');");
  save(original, storage);

  const restored = load(SQL, storage, () => assert.fail("should restore the saved database"));
  assert.deepEqual(restored.exec("SELECT note FROM notes")[0].values, [["saved"]]);
  original.close();
  restored.close();
});

test("workbench databases save, restore and reset independently", () => {
  const storage = createStorage();
  const bankBytes = Uint8Array.from([1, 2]);
  const commerceBytes = Uint8Array.from([3, 4]);
  const gamblingBytes = Uint8Array.from([5, 6]);
  const hospitalBytes = Uint8Array.from([7, 8]);
  const gymBytes = Uint8Array.from([9, 10]);
  const holidaysBytes = Uint8Array.from([11, 12]);
  const dropshipBytes = Uint8Array.from([13, 14]);
  const hotelWarehouseBytes = Uint8Array.from([15, 16]);
  const funeralBytes = Uint8Array.from([17, 18]);
  const bookingBytes = Uint8Array.from([19, 20]);
  const restaurantBytes = Uint8Array.from([21, 22]);
  save({ export: () => bankBytes }, storage);
  save({ export: () => commerceBytes }, storage, "ecommerce-sql-workbench-db-v1");
  save({ export: () => gamblingBytes }, storage, "gambling-sql-workbench-db-v1");
  save({ export: () => hospitalBytes }, storage, "hospital-sql-workbench-db-v1");
  save({ export: () => gymBytes }, storage, "gym-sql-workbench-db-v1");
  save({ export: () => holidaysBytes }, storage, "holidays-sql-workbench-db-v1");
  save({ export: () => dropshipBytes }, storage, "dropship-sql-workbench-db-v1");
  save({ export: () => hotelWarehouseBytes }, storage, "hotel-warehouse-sql-workbench-db-v1");
  save({ export: () => funeralBytes }, storage, "funeral-sql-workbench-db-v1");
  save({ export: () => bookingBytes }, storage, "booking-sql-workbench-db-v1");
  save({ export: () => restaurantBytes }, storage, "restaurant-sql-workbench-db-v1");
  const SQL = { Database: class { constructor(bytes) { this.bytes = bytes; } } };
  const noSeed = () => assert.fail("must restore saved data");
  assert.deepEqual(load(SQL, storage, noSeed).bytes, bankBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "ecommerce-sql-workbench-db-v1").bytes, commerceBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "gambling-sql-workbench-db-v1").bytes, gamblingBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "hospital-sql-workbench-db-v1").bytes, hospitalBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "gym-sql-workbench-db-v1").bytes, gymBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "holidays-sql-workbench-db-v1").bytes, holidaysBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "dropship-sql-workbench-db-v1").bytes, dropshipBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "hotel-warehouse-sql-workbench-db-v1").bytes, hotelWarehouseBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "funeral-sql-workbench-db-v1").bytes, funeralBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "booking-sql-workbench-db-v1").bytes, bookingBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "restaurant-sql-workbench-db-v1").bytes, restaurantBytes);
  clear(storage, "booking-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed, "restaurant-sql-workbench-db-v1").bytes, restaurantBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "funeral-sql-workbench-db-v1").bytes, funeralBytes);
  assert.equal(load(SQL, storage, () => "fresh booking", "booking-sql-workbench-db-v1"), "fresh booking");
  clear(storage, "restaurant-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed, "funeral-sql-workbench-db-v1").bytes, funeralBytes);
  assert.equal(load(SQL, storage, () => "fresh restaurant", "restaurant-sql-workbench-db-v1"), "fresh restaurant");
  clear(storage, "funeral-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed, "hotel-warehouse-sql-workbench-db-v1").bytes, hotelWarehouseBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "dropship-sql-workbench-db-v1").bytes, dropshipBytes);
  assert.equal(load(SQL, storage, () => "fresh funeral", "funeral-sql-workbench-db-v1"), "fresh funeral");
  clear(storage, "hotel-warehouse-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed, "dropship-sql-workbench-db-v1").bytes, dropshipBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "holidays-sql-workbench-db-v1").bytes, holidaysBytes);
  assert.equal(load(SQL, storage, () => "fresh hotel warehouse", "hotel-warehouse-sql-workbench-db-v1"), "fresh hotel warehouse");
  clear(storage, "dropship-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed, "holidays-sql-workbench-db-v1").bytes, holidaysBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "gym-sql-workbench-db-v1").bytes, gymBytes);
  assert.equal(load(SQL, storage, () => "fresh dropship", "dropship-sql-workbench-db-v1"), "fresh dropship");
  clear(storage, "holidays-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed, "gym-sql-workbench-db-v1").bytes, gymBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "hospital-sql-workbench-db-v1").bytes, hospitalBytes);
  assert.equal(load(SQL, storage, () => "fresh holidays", "holidays-sql-workbench-db-v1"), "fresh holidays");
  clear(storage, "ecommerce-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed).bytes, bankBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "gambling-sql-workbench-db-v1").bytes, gamblingBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "gym-sql-workbench-db-v1").bytes, gymBytes);
  clear(storage, "hospital-sql-workbench-db-v1");
  clear(storage, "gym-sql-workbench-db-v1");
  assert.deepEqual(load(SQL, storage, noSeed).bytes, bankBytes);
  assert.deepEqual(load(SQL, storage, noSeed, "gambling-sql-workbench-db-v1").bytes, gamblingBytes);
  const seed = {};
  assert.equal(load(SQL, storage, () => seed, "ecommerce-sql-workbench-db-v1"), seed);
  assert.equal(load(SQL, storage, () => seed, "hospital-sql-workbench-db-v1"), seed);
  assert.equal(load(SQL, storage, () => seed, "gym-sql-workbench-db-v1"), seed);
});
