(function (root, factory) {
  const storage = factory();
  if (typeof module === "object" && module.exports) module.exports = storage;
  else root.DatabaseStorage = storage;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const STORAGE_KEY = "bank-sql-workbench-db-v1";

  function encode(bytes) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
  }

  function decode(value) {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }

  function load(SQL, browserStorage, createDatabase, key = STORAGE_KEY) {
    const saved = browserStorage.getItem(key);
    return saved === null ? createDatabase() : new SQL.Database(decode(saved));
  }

  function save(database, browserStorage, key = STORAGE_KEY) {
    browserStorage.setItem(key, encode(database.export()));
  }

  function clear(browserStorage, key = STORAGE_KEY) {
    browserStorage.removeItem(key);
  }

  return { clear, load, save };
});
