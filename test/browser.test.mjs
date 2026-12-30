import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { server } from '../tools/serve.mjs';
import { FILES } from '../src/rules/content.js';

test('a browser can load every file from the static server', async (t) => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/`;
  const get = async (p, type) => {
    const r = await fetch(new URL(p, base));
    assert.equal(r.status, 200, p);
    if (type) assert.match(r.headers.get('content-type'), type, p);
    return r.text();
  };
  const html = await get('./', /text\/html/),
    map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports,
    seen = new Set(),
    todo = [new URL('./src/app/main.js', base).href];
  while (todo.length) {
    const u = todo.pop();
    if (seen.has(u)) continue;
    seen.add(u);
    const code = await get(u, /javascript/);
    for (const [, s] of code
      .matchAll(/^\s*(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)
      .map((m) => [m[0], m[1] || m[2]])) {
      assert.doesNotMatch(s, /^node:/, u);
      if (s.startsWith('.')) todo.push(new URL(s, u).href);
      else {
        assert.ok(map[s], `${s} is not in the import map (${u})`);
        todo.push(new URL(map[s], base).href);
      }
    }
  }
  assert.ok(seen.size > 25, `${seen.size} modules`);
  assert.ok([...seen].some((u) => u.endsWith('three.core.js')));
  for (const f of FILES) JSON.parse(await get(`./data/${f}.json`, /json/));
  for (const [, u] of (await get('./style.css', /css/)).matchAll(/url\("([^"]+)"\)/g)) await get(u);
  assert.equal((await fetch(new URL('/..%2f..%2fetc/passwd', base))).status, 404);
  assert.equal((await fetch(new URL('/.gitignore', base))).status, 404);
});
test('the vendored three.js is the tested version', () => {
  const v = JSON.parse(readFileSync(new URL('../vendor/versions.json', import.meta.url), 'utf8')),
    p = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(v.three, p.devDependencies.three);
  assert.equal(v.pretendard, p.devDependencies.pretendard);
});
