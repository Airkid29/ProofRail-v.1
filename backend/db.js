const Database = require("better-sqlite3");
const path     = require("path");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "proofrail.db");
let db;

function getDb() {
  if (!db) db = new Database(DB_PATH);
  return db;
}

async function initDb() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      email           TEXT    UNIQUE,
      wallet_address  TEXT,
      password_hash   TEXT,
      user_type       TEXT    NOT NULL DEFAULT 'contributor',
      auth_provider   TEXT    DEFAULT 'email',
      google_id       TEXT    UNIQUE,
      first_name      TEXT,
      last_name       TEXT,
      avatar_url      TEXT,
      is_verified     BOOLEAN DEFAULT 0,
      created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at      INTEGER NOT NULL DEFAULT (unixepoch()),
      last_login      INTEGER
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      chain_task_id   INTEGER,
      sponsor_address TEXT    NOT NULL,
      title           TEXT    NOT NULL,
      description     TEXT    NOT NULL,
      criteria        TEXT    NOT NULL,
      reward_wei      TEXT    NOT NULL,
      deadline        INTEGER NOT NULL,
      status          TEXT    NOT NULL DEFAULT 'open',
      category        TEXT    DEFAULT 'general',
      created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at      INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id             INTEGER NOT NULL,
      contributor_address TEXT    NOT NULL,
      content             TEXT    NOT NULL,
      submission_hash     TEXT,
      ai_score            INTEGER,
      ai_decision         TEXT,
      ai_explanation      TEXT,
      ai_suggestions      TEXT,
      status              TEXT    NOT NULL DEFAULT 'pending',
      submitted_at        INTEGER NOT NULL DEFAULT (unixepoch()),
      verified_at         INTEGER,
      FOREIGN KEY (task_id) REFERENCES tasks(id)
    );

    CREATE TABLE IF NOT EXISTS reputation (
      address           TEXT    PRIMARY KEY,
      tasks_completed   INTEGER NOT NULL DEFAULT 0,
      tasks_rejected    INTEGER NOT NULL DEFAULT 0,
      total_earned_wei  TEXT    NOT NULL DEFAULT '0',
      reputation_score  INTEGER NOT NULL DEFAULT 0,
      last_updated      INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_sponsor    ON tasks(sponsor_address);
    CREATE INDEX IF NOT EXISTS idx_tasks_status     ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_subs_task        ON submissions(task_id);
    CREATE INDEX IF NOT EXISTS idx_subs_contributor ON submissions(contributor_address);
    CREATE INDEX IF NOT EXISTS idx_users_email      ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_wallet     ON users(wallet_address);
    CREATE INDEX IF NOT EXISTS idx_users_google     ON users(google_id);
  `);

  const colsTasks = db.prepare("PRAGMA table_info(tasks)").all().map((c) => c.name);
  if (!colsTasks.includes("contributor_address")) {
    db.exec("ALTER TABLE tasks ADD COLUMN contributor_address TEXT");
  }
  const colsSubs = db.prepare("PRAGMA table_info(submissions)").all().map((c) => c.name);
  if (!colsSubs.includes("ai_criteria_check")) {
    db.exec("ALTER TABLE submissions ADD COLUMN ai_criteria_check TEXT");
  }

  console.log("✅ Database ready:", DB_PATH);
}

function query(sql, params = [])    { return getDb().prepare(sql).all(...params); }
function queryOne(sql, params = []) { return getDb().prepare(sql).get(...params); }
function run(sql, params = [])      { return getDb().prepare(sql).run(...params); }

module.exports = { initDb, getDb, query, queryOne, run };