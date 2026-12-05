(function (root, factory) {
  const policy = factory();
  if (typeof module === "object" && module.exports) module.exports = policy;
  else root.QueryPolicy = policy;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const WRITE_COMMANDS = new Set(["INSERT", "UPDATE", "DELETE", "REPLACE"]);
  const USER_COMMANDS = new Set(["SELECT", "WITH"]);
  const ADMIN_COMMANDS = new Set(["SELECT", "WITH", "INSERT", "UPDATE", "DELETE"]);

  function tokenize(sql) {
    const tokens = [];
    for (let i = 0; i < sql.length;) {
      const ch = sql[i];
      if (/\s/.test(ch)) {
        i += 1;
      } else if (ch === "-" && sql[i + 1] === "-") {
        i += 2;
        while (i < sql.length && sql[i] !== "\n") i += 1;
      } else if (ch === "/" && sql[i + 1] === "*") {
        const end = sql.indexOf("*/", i + 2);
        if (end < 0) throw new Error("Unterminated SQL comment.");
        i = end + 2;
      } else if (ch === "'" || ch === '"' || ch === "`" || ch === "[") {
        const close = ch === "[" ? "]" : ch;
        i += 1;
        let closed = false;
        while (i < sql.length) {
          if (sql[i] === close) {
            if (sql[i + 1] === close && close !== "]") {
              i += 2;
            } else {
              i += 1;
              closed = true;
              break;
            }
          } else {
            i += 1;
          }
        }
        if (!closed) throw new Error("Unterminated quoted value or identifier.");
        tokens.push({ type: ch === "'" ? "literal" : "identifier" });
      } else if (/[A-Za-z_]/.test(ch)) {
        const start = i++;
        while (i < sql.length && /[A-Za-z0-9_$]/.test(sql[i])) i += 1;
        tokens.push({ type: "word", value: sql.slice(start, i).toUpperCase() });
      } else if (ch === ";") {
        tokens.push({ type: "semicolon" });
        i += 1;
      } else {
        tokens.push({ type: "symbol", value: ch });
        i += 1;
      }
    }
    return tokens;
  }

  function commandFor(sql) {
    const tokens = tokenize(sql);
    const significant = tokens.filter((token) => token.type !== "semicolon");
    if (!significant.length) throw new Error("Please enter a SQL command.");
    const semicolons = tokens.reduce(
      (count, token) => count + (token.type === "semicolon" ? 1 : 0),
      0
    );
    if (semicolons > 1 || (semicolons === 1 && tokens[tokens.length - 1].type !== "semicolon")) {
      throw new Error("Please run one SQL statement at a time.");
    }
    const first = significant[0];
    if (first.type !== "word") {
      throw new Error("Only SELECT, INSERT, UPDATE and DELETE commands are allowed.");
    }
    if (first.value !== "WITH") return first.value;
    const writes = significant
      .filter((token) => token.type === "word" && WRITE_COMMANDS.has(token.value))
      .map((token) => token.value);
    if (writes.length > 1) throw new Error("Please run one SQL statement at a time.");
    return writes[0] || "SELECT";
  }

  function validate(sql, role) {
    const command = commandFor(sql);
    const allowed = role === "admin" ? ADMIN_COMMANDS : USER_COMMANDS;
    if (!allowed.has(command)) {
      if (role === "user") {
        throw new Error("Permission denied: regular users can only run SELECT queries. Switch to the admin demo role to edit data.");
      }
      throw new Error("Only SELECT, INSERT, UPDATE and DELETE commands are allowed.");
    }
    return command;
  }

  return { commandFor, tokenize, validate };
});
