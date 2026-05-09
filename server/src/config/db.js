const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { db } = require('./env');

let sqlite;

function getDb() {
  if (!sqlite) {
    const filePath = db.file;
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    sqlite = new Database(filePath);
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('journal_mode = WAL');
  }
  return sqlite;
}

function exec(sql) {
  getDb().exec(sql);
}

function all(sql, params = []) {
  return getDb().prepare(sql).all(params);
}

function get(sql, params = []) {
  return getDb().prepare(sql).get(params);
}

function run(sql, params = []) {
  return getDb().prepare(sql).run(params);
}

function transaction(fn) {
  return getDb().transaction(fn)();
}

module.exports = {
  getDb,
  exec,
  all,
  get,
  run,
  transaction
};

