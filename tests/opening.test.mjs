import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the security rules allow exactly the script in index.html', () => {
  const inline = [...read('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  assert.equal(inline.length, 1);
  const policy = JSON.parse(read('vercel.json')).headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
  const allowed = policy.match(/script-src ([^;]+)/)[1];
  assert.equal(allowed, `'self' ${inline[0]}`, 'after changing that script, put its new hash in vercel.json');
});
