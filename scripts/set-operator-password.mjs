// Makes the FLUXION_OPERATOR_PASSWORD_HASH line for .env (FLX-153). Prints only the hash.
// Setting it again, even with the same password, signs every browser out.
// Usage: node scripts/set-operator-password.mjs

import { randomBytes, scryptSync } from 'node:crypto';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

const MIN_LENGTH = 12;
const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const rl = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
const ask = async (label) => {
  process.stderr.write(label);
  const { value = '' } = await lines.next();
  process.stderr.write('\n');
  return value;
};

const password = await ask(`New password (at least ${MIN_LENGTH} characters, not shown): `);
const again = await ask('Again: ');
rl.close();
if (password.length < MIN_LENGTH || password !== again) {
  console.error(password !== again ? 'The passwords differ.' : `Use at least ${MIN_LENGTH} characters.`);
  process.exit(1);
}
const salt = randomBytes(16);
console.log(`FLUXION_OPERATOR_PASSWORD_HASH=scrypt:${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`);
