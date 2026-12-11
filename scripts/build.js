import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
fs.mkdirSync(distDir, { recursive: true });
fs.cpSync(path.resolve(process.cwd(), 'public'), path.join(distDir, 'public'), { recursive: true });
console.log('Production static assets prepared in dist/public.');
