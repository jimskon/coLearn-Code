'use strict';

// Creates an admin account, or resets an existing account's password and
// makes it an admin. Prompts for name, email, and password.
//   node server/scripts/create-admin.js
const readline = require('readline');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { validateUserInput } = require('../users/service');

function ask(rl, question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    if (!hidden) return rl.question(question, resolve);
    const output = rl.output;
    rl.output = { write: () => {} }; // do not echo the password
    output.write(question);
    rl.question('', (answer) => {
      rl.output = output;
      output.write('\n');
      resolve(answer);
    });
    return undefined;
  });
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  try {
    const name = await ask(rl, 'Admin name: ');
    const email = await ask(rl, 'Admin email: ');
    const password = await ask(rl, 'Password (10+ characters): ', { hidden: true });
    const { value, errors } = validateUserInput({ name, email, password, role: 'admin' }, { requirePassword: true });
    if (errors.length) throw new Error(errors.join('. '));
    const hash = await bcrypt.hash(value.password, 12);
    await db.query(
      `INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, 'admin', 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash), role = 'admin', active = 1`,
      [value.name, value.email, hash]
    );
    console.log(`Admin account ready: ${value.email}`);
  } finally {
    rl.close();
    await db.pool.end();
  }
}

main().catch((err) => {
  console.error(`Could not create the admin: ${err.message}`);
  process.exit(1);
});
