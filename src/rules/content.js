// The list of data files, shared by the browser loader and the Node loader.
export const FILES = [
  'elements',
  'skills',
  'jobs',
  'items',
  'monsters',
  'cave',
  'rivals',
  'people',
  'dialogue/story',
  'dialogue/village',
];

export function buildContent(raw) {
  const c = {};
  for (const [k, v] of Object.entries(raw)) if (!k.startsWith('dialogue/')) c[k] = v;
  c.dialogue = [...raw['dialogue/story'], ...raw['dialogue/village']];
  c.skillOf = Object.fromEntries(Object.entries(c.skills).map(([id, s]) => [s.element, id]));
  return c;
}
