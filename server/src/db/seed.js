const bcrypt = require('bcryptjs');
const { run } = require('../config/db');
const { initDb } = require('./init');

async function upsertCategory(name) {
  run(
    `
    INSERT INTO Categories (Name)
    VALUES (?)
    ON CONFLICT(Name) DO NOTHING;
    `,
    [name]
  );
}

async function upsertUser({ fullName, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 12);
  run(
    `
    INSERT INTO Users (FullName, Email, PasswordHash, Role, IsActive)
    VALUES (?, ?, ?, ?, 1)
    ON CONFLICT(Email) DO UPDATE SET
      FullName = excluded.FullName,
      PasswordHash = excluded.PasswordHash,
      Role = excluded.Role,
      IsActive = 1;
    `,
    [fullName, email, passwordHash, role]
  );
}

async function main() {
  initDb();

  const categories = ['IT', 'HR', 'Facilities', 'Finance', 'Other'];
  for (const c of categories) await upsertCategory(c);

  await upsertUser({
    fullName: 'Demo Employee',
    email: 'employee@company.com',
    password: 'Employee123!',
    role: 'employee'
  });
  await upsertUser({
    fullName: 'Demo Agent',
    email: 'agent@company.com',
    password: 'Agent123!',
    role: 'agent'
  });
  await upsertUser({
    fullName: 'Demo Manager',
    email: 'manager@company.com',
    password: 'Manager123!',
    role: 'manager'
  });

  // eslint-disable-next-line no-console
  console.log('Seed complete.');
  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

