import { randomUUID } from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { connectDb, disconnectDb } from '../config/db.js';
import { hashPassword } from '../services/auth.service.js';
import { User } from '../models/User.js';
import { email, password, phone } from '../validators/common.js';

const LOCK_ID = 'first-system-admin';
const LOCK_MAX_AGE_MS = 30 * 60_000;

async function askSecret(label) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Run this command in an interactive terminal so the password can be entered without echo.');
  }

  stdout.write(label);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };
    const onData = (chunk) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Bootstrap cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (character === '\u0008' || character === '\u007f') {
          value = value.slice(0, -1);
          continue;
        }
        if (character >= ' ' && character !== '\u007f') value += character;
      }
    };
    stdin.on('data', onData);
  });
}

async function collectCredentials() {
  const prompt = readline.createInterface({ input: stdin, output: stdout });
  try {
    const adminName = (await prompt.question('Admin full name: ')).trim();
    if (adminName.length < 2 || adminName.length > 120) {
      throw new Error('Admin name must be between 2 and 120 characters.');
    }
    const adminEmail = email.parse(await prompt.question('Admin email: '));
    const rawPhone = (await prompt.question('Phone (optional, press Enter to skip): ')).trim();
    prompt.close();

    const adminPassword = await askSecret('Admin password (10+ characters, upper/lowercase and number): ');
    password.parse(adminPassword);
    const confirmation = await askSecret('Confirm admin password: ');
    if (adminPassword !== confirmation) throw new Error('Passwords do not match.');

    return {
      name: adminName,
      email: adminEmail,
      ...(rawPhone ? { phone: phone.parse(rawPhone) } : {}),
      passwordHash: await hashPassword(adminPassword),
      role: 'admin',
      status: 'active',
    };
  } finally {
    prompt.close();
  }
}

async function acquireLock() {
  const locks = User.db.db.collection('bootstrapLocks');
  const owner = randomUUID();
  const expiredBefore = new Date(Date.now() - LOCK_MAX_AGE_MS);
  await locks.deleteOne({ _id: LOCK_ID, createdAt: { $lt: expiredBefore } });

  try {
    await locks.insertOne({ _id: LOCK_ID, owner, createdAt: new Date() });
  } catch (error) {
    if (error.code === 11000) {
      throw new Error('Another bootstrap is running, or a previous attempt left a recent lock. Wait 30 minutes and retry.');
    }
    throw error;
  }
  return { locks, owner };
}

async function main() {
  const user = await collectCredentials();
  await connectDb();

  let lock;
  try {
    if (await User.exists({ role: 'admin' })) {
      throw new Error('A system admin already exists. Bootstrap is only available before the first admin is created.');
    }

    lock = await acquireLock();
    if (await User.exists({ role: 'admin' })) {
      throw new Error('A system admin was created while bootstrap was starting. No account was added.');
    }
    if (await User.exists({ email: user.email })) {
      throw new Error('An account already uses this email. Choose a different email.');
    }

    await User.create(user);
    console.log(`Created the first system admin account for ${user.email}. You can now sign in.`);
  } finally {
    if (lock) await lock.locks.deleteOne({ _id: LOCK_ID, owner: lock.owner });
    await disconnectDb();
  }
}

main().catch((error) => {
  console.error(`Admin bootstrap failed: ${error.message}`);
  process.exitCode = 1;
});
