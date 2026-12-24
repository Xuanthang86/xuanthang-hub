import { pbkdf2Sync, randomBytes } from 'node:crypto';
const salt = randomBytes(16).toString('hex');
console.log(`ADMIN_SALT=${salt}\nADMIN_HASH=${pbkdf2Sync(process.argv[2], salt, 100000, 32, 'sha256').toString('hex')}\nSESSION_SECRET=${randomBytes(32).toString('hex')}`);
