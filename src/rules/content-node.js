import { readFileSync } from 'node:fs';
import { FILES, buildContent } from './content.js';
export function loadContentSync() {
  return buildContent(
    Object.fromEntries(
      FILES.map((f) => [f, JSON.parse(readFileSync(new URL(`../../data/${f}.json`, import.meta.url), 'utf8'))]),
    ),
  );
}
