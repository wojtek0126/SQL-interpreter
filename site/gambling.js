(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.GamblingDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE players (
      player_id INTEGER PRIMARY KEY,
      display_name TEXT NOT NULL UNIQUE,
      account_status TEXT NOT NULL CHECK (account_status IN ('active', 'suspended', 'closed')),
      verification_status TEXT NOT NULL CHECK (verification_status IN ('pending', 'verified', 'rejected')),
      registered_at TEXT NOT NULL
    );
    CREATE TABLE wallets (
      wallet_id INTEGER PRIMARY KEY,
      player_id INTEGER NOT NULL REFERENCES players(player_id),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      UNIQUE (player_id, currency)
    );
    CREATE TABLE games (
      game_id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      game_type TEXT NOT NULL CHECK (game_type IN ('casino', 'sports')),
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE rounds (
      round_id INTEGER PRIMARY KEY,
      game_id INTEGER NOT NULL REFERENCES games(game_id),
      round_reference TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'settled', 'void')),
      opened_at TEXT NOT NULL,
      closed_at TEXT
    );
    CREATE TABLE bets (
      bet_id INTEGER PRIMARY KEY,
      wallet_id INTEGER NOT NULL REFERENCES wallets(wallet_id),
      round_id INTEGER NOT NULL REFERENCES rounds(round_id),
      bet_reference TEXT NOT NULL UNIQUE,
      stake_cents INTEGER NOT NULL CHECK (typeof(stake_cents) = 'integer' AND stake_cents > 0),
      placed_at TEXT NOT NULL
    );
    CREATE TABLE settlements (
      settlement_id INTEGER PRIMARY KEY,
      bet_id INTEGER NOT NULL UNIQUE REFERENCES bets(bet_id),
      outcome TEXT NOT NULL CHECK (outcome IN ('won', 'lost', 'void')),
      payout_cents INTEGER NOT NULL CHECK (typeof(payout_cents) = 'integer' AND payout_cents >= 0),
      settled_at TEXT NOT NULL,
      CHECK (outcome <> 'lost' OR payout_cents = 0)
    );
    CREATE TABLE wallet_entries (
      entry_id INTEGER PRIMARY KEY,
      wallet_id INTEGER NOT NULL REFERENCES wallets(wallet_id),
      bet_id INTEGER REFERENCES bets(bet_id),
      entry_type TEXT NOT NULL CHECK (entry_type IN ('deposit', 'withdrawal', 'stake', 'payout', 'refund')),
      direction TEXT NOT NULL CHECK (direction IN ('credit', 'debit')),
      amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
      external_reference TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      CHECK ((entry_type IN ('deposit', 'payout', 'refund') AND direction = 'credit')
          OR (entry_type IN ('withdrawal', 'stake') AND direction = 'debit')),
      CHECK ((entry_type IN ('stake', 'payout', 'refund') AND bet_id IS NOT NULL)
          OR (entry_type IN ('deposit', 'withdrawal') AND bet_id IS NULL))
    );
    CREATE TABLE player_controls (
      player_id INTEGER PRIMARY KEY REFERENCES players(player_id),
      daily_deposit_limit_cents INTEGER NOT NULL
        CHECK (typeof(daily_deposit_limit_cents) = 'integer' AND daily_deposit_limit_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      self_excluded_until TEXT
    );
    CREATE INDEX bets_wallet ON bets(wallet_id, placed_at);
    CREATE INDEX bets_round ON bets(round_id);
    CREATE INDEX rounds_game ON rounds(game_id);
    CREATE INDEX wallet_entries_wallet ON wallet_entries(wallet_id, created_at);
    CREATE INDEX wallet_entries_bet ON wallet_entries(bet_id);
  `;
  const seedRows = {
    players: [
      [1, "Demo Player A", "active", "verified", "2025-01-01T10:00:00Z"],
      [2, "Demo Player B", "active", "verified", "2025-01-02T10:00:00Z"],
      [3, "Demo Player C", "suspended", "pending", "2025-01-03T10:00:00Z"],
      [4, "Demo Player D", "active", "verified", "2025-01-04T10:00:00Z"],
    ],
    wallets: [[1, 1, "USD"], [2, 2, "USD"], [3, 3, "USD"], [4, 4, "EUR"]],
    games: [[1, "Demo casino game", "casino", 1], [2, "Demo sports event", "sports", 1], [3, "Archived demo game", "casino", 0]],
    rounds: [
      [1, 1, "ROUND-001", "settled", "2025-06-01T09:00:00Z", "2025-06-01T09:05:00Z"],
      [2, 2, "ROUND-002", "open", "2025-06-02T09:00:00Z", null],
      [3, 1, "ROUND-003", "settled", "2025-06-03T09:00:00Z", "2025-06-03T09:05:00Z"],
    ],
    bets: [
      [1, 1, 1, "BET-001", 1000, "2025-06-01T09:01:00Z"],
      [2, 1, 2, "BET-002", 2000, "2025-06-02T09:01:00Z"],
      [3, 2, 3, "BET-003", 1000, "2025-06-03T09:01:00Z"],
    ],
    settlements: [
      [1, 1, "won", 2500, "2025-06-01T09:05:00Z"],
      [2, 3, "lost", 0, "2025-06-03T09:05:00Z"],
    ],
    wallet_entries: [
      [1, 1, null, "deposit", "credit", 10000, "DEMO-DEP-001", "2025-06-01T08:00:00Z"],
      [2, 1, 1, "stake", "debit", 1000, "DEMO-STAKE-001", "2025-06-01T09:01:00Z"],
      [3, 1, 1, "payout", "credit", 2500, "DEMO-PAYOUT-001", "2025-06-01T09:05:00Z"],
      [4, 1, null, "withdrawal", "debit", 2000, "DEMO-WITHDRAW-001", "2025-06-01T10:00:00Z"],
      [5, 1, 2, "stake", "debit", 2000, "DEMO-STAKE-002", "2025-06-02T09:01:00Z"],
      [6, 2, null, "deposit", "credit", 5000, "DEMO-DEP-002", "2025-06-02T08:00:00Z"],
      [7, 2, 3, "stake", "debit", 1000, "DEMO-STAKE-003", "2025-06-03T09:01:00Z"],
      [8, 3, null, "deposit", "credit", 3000, "DEMO-DEP-003", "2025-06-03T08:00:00Z"],
    ],
    player_controls: [
      [1, 20000, "USD", null], [2, 5000, "USD", null],
      [3, 0, "USD", "2026-12-31T23:59:59Z"], [4, 10000, "EUR", null],
    ],
  };
  const examples = [
    ["Wallet balances by currency", `SELECT p.display_name, w.currency,
       COALESCE(SUM(CASE e.direction WHEN 'credit' THEN e.amount_cents
                                    WHEN 'debit' THEN -e.amount_cents END), 0) AS balance_cents
FROM players p JOIN wallets w ON w.player_id = p.player_id
LEFT JOIN wallet_entries e ON e.wallet_id = w.wallet_id
GROUP BY w.wallet_id ORDER BY w.wallet_id;`],
    ["Unsettled bets", `SELECT b.bet_reference, b.stake_cents, w.currency, r.round_reference, r.status
FROM bets b JOIN wallets w ON w.wallet_id = b.wallet_id
JOIN rounds r ON r.round_id = b.round_id
LEFT JOIN settlements s ON s.bet_id = b.bet_id
WHERE s.bet_id IS NULL;`],
    ["Settlements by outcome", `SELECT w.currency, s.outcome, COUNT(*) AS bets,
       SUM(b.stake_cents) AS stake_cents, SUM(s.payout_cents) AS payout_cents
FROM settlements s JOIN bets b ON b.bet_id = s.bet_id
JOIN wallets w ON w.wallet_id = b.wallet_id
GROUP BY w.currency, s.outcome ORDER BY w.currency, s.outcome;`],
    ["Player controls and verification", `SELECT p.display_name, p.account_status, p.verification_status,
       c.daily_deposit_limit_cents, c.currency, c.self_excluded_until
FROM players p JOIN player_controls c ON c.player_id = p.player_id
ORDER BY p.player_id;`],
    ["Games with no bets", `SELECT g.name
FROM games g LEFT JOIN rounds r ON r.game_id = g.game_id
LEFT JOIN bets b ON b.round_id = r.round_id
GROUP BY g.game_id HAVING COUNT(b.bet_id) = 0;`],
    ["Reconcile settled payouts", `WITH payouts AS (
  SELECT bet_id, SUM(amount_cents) AS paid_cents
  FROM wallet_entries WHERE entry_type = 'payout' GROUP BY bet_id
)
SELECT b.bet_reference, w.currency, s.payout_cents, COALESCE(p.paid_cents, 0) AS paid_cents
FROM settlements s JOIN bets b ON b.bet_id = s.bet_id
JOIN wallets w ON w.wallet_id = b.wallet_id
LEFT JOIN payouts p ON p.bet_id = b.bet_id
WHERE s.outcome IN ('won', 'lost') AND s.payout_cents <> COALESCE(p.paid_cents, 0);`],
  ];
  const joins = [
    ["INNER JOIN", "List wagers with their rounds.",
      "SELECT b.bet_reference, r.round_reference\nFROM bets b INNER JOIN rounds r ON r.round_id = b.round_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep every bet, including those awaiting settlement.",
      "SELECT b.bet_reference, s.outcome\nFROM bets b LEFT JOIN settlements s ON s.bet_id = b.bet_id;"],
    ["RIGHT OUTER JOIN", "Keep every game, including games without rounds.",
      "SELECT g.name, r.round_reference\nFROM rounds r RIGHT OUTER JOIN games g ON r.game_id = g.game_id;"],
    ["FULL OUTER JOIN", "Keep all bets and settlement records; the ON filter makes non-winning settlements unmatched.",
      "SELECT b.bet_reference, s.outcome\nFROM bets b FULL OUTER JOIN settlements s ON s.bet_id = b.bet_id AND s.outcome = 'won';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
