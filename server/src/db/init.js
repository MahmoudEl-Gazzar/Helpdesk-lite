const fs = require('fs');
const path = require('path');
const { exec } = require('../config/db');

function initDb() {
  const schemaPath = path.join(__dirname, 'schema.sqlite.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  exec(sql);
}

module.exports = { initDb };

