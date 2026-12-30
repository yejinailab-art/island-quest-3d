import { FILES, buildContent } from '../rules/content.js';
export async function loadContent(base = './data/') {
  const list = await Promise.all(
    FILES.map(async (f) => {
      const r = await fetch(`${base}${f}.json`);
      if (!r.ok) throw new Error(`${f}.json: ${r.status}`);
      return [f, await r.json()];
    }),
  );
  return buildContent(Object.fromEntries(list));
}
