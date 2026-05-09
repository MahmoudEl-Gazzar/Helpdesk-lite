const dotenv = require('dotenv');

dotenv.config({ path: require('path').join(process.cwd(), '..', '.env') });

const path = require('path');

module.exports = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  sessionSecret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  db: {
    // SQLite database file. Default: server/data/helpdesk-lite.sqlite
    file: process.env.DB_FILE || path.join(process.cwd(), 'data', 'helpdesk-lite.sqlite')
  }
};

