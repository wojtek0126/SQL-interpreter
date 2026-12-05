(function (root, factory) {
  const builder = factory();
  if (typeof module === "object" && module.exports) module.exports = builder;
  else root.SelectBuilder = builder;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  function quoteIdent(name) {
    return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : '"' + name.replace(/"/g, '""') + '"';
  }

  function buildSelect({ table, columns, join, where, order, limit }) {
    if (join && (!join.leftColumn || !join.rightColumn)) {
      throw new Error("Choose a matching column from each table for the join.");
    }
    const selected = columns.map(({ table: columnTable, column }) =>
      (join ? quoteIdent(columnTable) + "." : "") + quoteIdent(column)
    );
    let sql = "SELECT " + (selected.length ? selected.join(", ") : "*") +
      "\nFROM " + quoteIdent(table);
    if (join) {
      sql += "\n" + join.type + " JOIN " + quoteIdent(join.table) +
        " ON " + quoteIdent(table) + "." + quoteIdent(join.leftColumn) +
        " = " + quoteIdent(join.table) + "." + quoteIdent(join.rightColumn);
    }
    if (where) sql += "\nWHERE " + where;
    if (order) sql += "\nORDER BY " + order;
    if (limit) sql += "\nLIMIT " + parseInt(limit, 10);
    return sql + ";";
  }

  return { buildSelect, quoteIdent };
});
