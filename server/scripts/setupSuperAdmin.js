import readline from 'node:readline';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User, ROLES } from '../models/index.js';
import { hashPassword, validatePasswordStrength } from '../utils/password.js';
import { logAudit } from '../utils/audit.js';

function createPrompter() {
  if (process.stdin.isTTY) {
    const ask = (query) =>
      new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        rl.question(query, (ans) => {
          rl.close();
          resolve(ans.trim());
        });
      });

    const askHidden = (query) =>
      new Promise((resolve) => {
        process.stdout.write(query);
        const stdin = process.stdin;
        stdin.setRawMode(true);
        stdin.resume();
        stdin.setEncoding('utf8');

        let password = '';
        const onData = (char) => {
          if (char === '\r' || char === '\n' || char === '\u0004') {
            stdin.setRawMode(false);
            stdin.pause();
            stdin.removeListener('data', onData);
            process.stdout.write('\n');
            resolve(password);
          } else if (char === '\u0003') {
            process.stdout.write('\nCancelled.\n');
            process.exit(1);
          } else if (char === '\u007f' || char === '\b') {
            if (password.length > 0) {
              password = password.slice(0, -1);
              process.stdout.write('\b \b');
            }
          } else {
            password += char;
            process.stdout.write('*');
          }
        };
        stdin.on('data', onData);
      });

    return { ask, askHidden, close: () => {} };
  }

  // Non-TTY (piped stdin): buffer lines cleanly with a single readline interface
  const lines = [];
  const waiters = [];
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });

  rl.on('line', (line) => {
    const clean = line.trim();
    if (waiters.length > 0) {
      const resolve = waiters.shift();
      resolve(clean);
    } else {
      lines.push(clean);
    }
  });

  rl.on('close', () => {
    while (waiters.length > 0) {
      const resolve = waiters.shift();
      resolve('');
    }
  });

  const nextLine = (query) => {
    process.stdout.write(query);
    if (lines.length > 0) {
      return Promise.resolve(lines.shift());
    }
    return new Promise((resolve) => waiters.push(resolve));
  };

  return { ask: nextLine, askHidden: nextLine, close: () => rl.close() };
}

async function runBootstrap() {
  let connected = false;
  let prompter = null;
  try {
    await connectDB(env.MONGO_URI);
    connected = true;

    const existingAdmin = await User.findOne({ role: ROLES.SUPER_ADMIN });
    if (existingAdmin) {
      console.error(
        `[ABORTED] A Super Admin account already exists (${existingAdmin.email}). Duplicate bootstrap is strictly blocked.`
      );
      process.exitCode = 1;
      return;
    }

    console.log('\n====================================================');
    console.log('   StoreConnect — Secure Super Admin Bootstrap');
    console.log('====================================================\n');

    prompter = createPrompter();
    const name = await prompter.ask('Super Admin Full Name: ');
    const email = (await prompter.ask('Super Admin Email: ')).toLowerCase();

    if (!name || name.length < 2) {
      console.error('\n[ERROR] Name must be at least 2 characters.');
      process.exitCode = 1;
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      console.error('\n[ERROR] Please provide a valid email address.');
      process.exitCode = 1;
      return;
    }

    const emailTaken = await User.findOne({ email });
    if (emailTaken) {
      console.error('\n[ERROR] That email is already registered to another user.');
      process.exitCode = 1;
      return;
    }

    const password = await prompter.askHidden('Super Admin Password (min 8 chars, A-Z, a-z, 0-9, symbol): ');
    const confirmPassword = await prompter.askHidden('Confirm Password: ');

    if (password !== confirmPassword) {
      console.error('\n[ERROR] Passwords do not match.');
      process.exitCode = 1;
      return;
    }

    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      console.error(`\n[ERROR] ${strengthError}`);
      process.exitCode = 1;
      return;
    }

    const passwordHash = await hashPassword(password);
    const admin = await User.create({
      name,
      email,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    });

    await logAudit({
      actor: admin,
      action: 'SUPER_ADMIN_BOOTSTRAPPED',
      targetType: 'User',
      targetId: admin._id,
      summary: `Initial Super Admin account created via CLI bootstrap (${admin.email})`,
    });

    console.log('\n[SUCCESS] Super Admin created securely!');
    console.log(`          Name : ${admin.name}`);
    console.log(`          Email: ${admin.email}`);
    console.log(`          Role : ${admin.role}\n`);
  } catch (err) {
    console.error('[ERROR] Bootstrap failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (prompter) prompter.close();
    if (connected) await disconnectDB();
  }
}

runBootstrap();
