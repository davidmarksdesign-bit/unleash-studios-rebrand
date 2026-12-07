const test = require('node:test');
const assert = require('node:assert/strict');
const { readdirSync, readFileSync, existsSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '../public');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('offline-ready local asset paths and navigation targets resolve', () => {
  const html = read('index.html');
  for (const [,path] of html.matchAll(/(?:src|href)="((?:assets\/[^"]+)|app.js|site.css)"/g)) {
    assert(existsSync(resolve(root, path)), path);
  }
  for (const [,id] of html.matchAll(/href="#([^"]+)"/g)) {
    assert(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /noindex,nofollow/);
});

test('both bundled models are complete GLB 2.0 files', () => {
  for (const file of ['imac.glb','logo.glb']) {
    const glb = readFileSync(resolve(root,'assets',file));
    assert.equal(glb.toString('ascii',0,4),'glTF');
    assert.equal(glb.readUInt32LE(4),2);
    assert.equal(glb.readUInt32LE(8),glb.length);
  }
  assert(readdirSync(resolve(root,'assets')).length>=7);
});
