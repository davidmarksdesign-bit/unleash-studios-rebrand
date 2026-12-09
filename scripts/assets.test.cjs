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

test('Clay Passage sits in the nav while the marquee keeps its drawn asterisks', () => {
  const html = read('index.html');
  const [,nav] = html.match(/class="nav-brand"[^>]*>([\s\S]*?)<\/a>/);
  assert.match(nav, /<svg class="nav-passage"/);
  const markPaths = svg => [...svg.matchAll(/<path d="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(markPaths(nav), markPaths(read('favicon-clay-circle.svg')));
  assert.match(read('site.css'), /\.nav-brand\{[^}]*color:var\(--clay\)/);
  assert.equal((html.match(/class="word-tile"[^>]*><span class="word-unit">[^<]*<span class="word-star"><svg/g) ?? []).length, 3);
  assert.doesNotMatch(html, /✳|nav-arch/);
});

test('portable geometry keeps its detail within the model download budget', () => {
  for (const [file,triangleCount,maxBytes] of [
    ['imac.glb',97582,675000],['logo.glb',6456,65000]
  ]) {
    const glb = readFileSync(resolve(root,'assets',file));
    assert.ok(glb.length < maxBytes, file);
    const schema = JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    assert.ok(schema.extensionsUsed.includes('EXT_meshopt_compression'),file);
    const triangles = schema.meshes.flatMap(mesh=>mesh.primitives)
      .reduce((total,p)=>total+schema.accessors[p.indices].count/3,0);
    assert.equal(triangles,triangleCount,file);
  }
});

test('brand metadata uses static, absolute share URLs and the Clay on Paper Passage favicon', () => {
  const head = read('index.html').split('</head>')[0];
  assert.match(head, /<title>Unleash Studios \| Web Design &amp; Development<\/title>/);
  assert.doesNotMatch(head, /iMac Hero Prototype/);
  assert.match(head, /property="og:title" content="Unleash Studios \| Web Design &amp; Development"/);
  assert.match(head, /property="og:url" content="https:\/\/unleashstudios.dev\/"/);
  const [,card] = head.match(/property="og:image" content="https:\/\/unleashstudios.dev\/(assets\/[^"]+)"/);
  assert.equal(readFileSync(resolve(root, card)).toString('ascii', 8, 12), 'WEBP');
  for(const file of ['favicon.ico','favicon-clay-circle.svg','apple-touch-icon.png']){
    assert.ok(head.includes(`href="${file}`));
    assert.ok(existsSync(resolve(root, file)));
  }
  const icon = read('favicon-clay-circle.svg');
  assert.match(icon, /#A45440/);
  assert.match(icon, /<circle [^>]*fill="#FAF8F2"/);
  assert.doesNotMatch(icon, /#222826|<image/);
});

test('the web iMac includes the reference hardware and embedded speaker details', () => {
  const bytes = readFileSync(resolve(root, 'assets/imac.glb'));
  const schema = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  for (const name of ['Fold-down front support', 'Front clear rounded foot', 'Rear clear rounded foot', 'Inset Apple badge body face', 'Inset Apple badge leaf face', 'CRT Live Surface']) {
    assert.ok(schema.nodes.some(n => n.name?.startsWith(name)), name);
  }
  assert.equal(schema.images.filter(i => i.mimeType === 'image/jpeg' && i.bufferView != null).length, 2);
});
