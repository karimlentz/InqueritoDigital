const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'inquerito.db'));
db.pragma('foreign_keys = ON');
const schemaSql = fs.readFileSync(path.join(__dirname, '..', '..', 'config', 'schema.sql'), 'utf8');
db.exec(schemaSql);

module.exports = db;
