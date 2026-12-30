// Reads dialogue scripts (plain JSON) and walks through them.
export function matches(script, state) {
  const w = script.when || {};
  if (w.dayMin && state.day < w.dayMin) return false;
  if (w.dayMax && state.day > w.dayMax) return false;
  if (w.notFlag && state.flags[w.notFlag]) return false;
  if (w.flag && !state.flags[w.flag]) return false;
  if (w.winsMin && state.rival.index < w.winsMin) return false;
  if (w.bondMin && (state.bond[script.npc] || 0) < w.bondMin) return false;
  return true;
}
/** The last matching script wins, so later entries are more specific. First meetings always come first. */
export function pickTalk(scripts, npc, state) {
  const ok = scripts.filter((s) => s.npc === npc && matches(s, state));
  return ok.find((s) => s.when && s.when.notFlag) || ok[ok.length - 1] || null;
}
export const byTrigger = (scripts, trigger) => scripts.find((s) => s.trigger === trigger) || null;

export class DialogueRun {
  constructor(script) {
    this.script = script;
    this.node = script.nodes[script.start];
    this.shown = 0;
    this.bond = 0;
    this.done = false;
  }
  get full() {
    return [...this.node.text].length;
  }
  get text() {
    return [...this.node.text].slice(0, Math.floor(this.shown)).join('');
  }
  get typing() {
    return this.shown < this.full;
  }
  /** Types letters; returns how many new letters appeared (for the voice blip). */
  tick(dt, cps = 24) {
    const a = Math.floor(this.shown);
    this.shown = Math.min(this.full, this.shown + dt * cps);
    return Math.floor(this.shown) - a;
  }
  /** Tap: finish typing first, then move on. Choices need choose(). */
  advance() {
    if (this.typing) {
      this.shown = this.full;
      return 'filled';
    }
    if (this.node.choices) return 'choose';
    return this.go(this.node.next);
  }
  choose(i) {
    const c = this.node.choices && this.node.choices[i];
    if (!c) return 'choose';
    this.bond += c.bond || 0;
    return this.go(c.next);
  }
  go(id) {
    if (!id) {
      this.done = true;
      return 'done';
    }
    this.node = this.script.nodes[id];
    this.shown = 0;
    return 'next';
  }
}

/** Lists every broken reference in the scripts. Used by the tests. */
export function checkScripts(scripts, content) {
  const bad = [],
    ids = new Set();
  const triggers = new Set([
    'start',
    'ending',
    'lose',
    ...content.rivals.flatMap((r) => [`rival:${r.id}`, `win:${r.id}`]),
  ]);
  const flags = new Set(scripts.flatMap((s) => s.set || []));
  for (const s of scripts) {
    if (ids.has(s.id)) bad.push(`${s.id}: duplicate id`);
    ids.add(s.id);
    if (s.npc && !content.people[s.npc]) bad.push(`${s.id}: unknown npc ${s.npc}`);
    if (!s.npc && !triggers.has(s.trigger)) bad.push(`${s.id}: unknown trigger ${s.trigger}`);
    if (!s.nodes[s.start]) bad.push(`${s.id}: missing start ${s.start}`);
    for (const k of ['flag', 'notFlag'])
      if (s.when && s.when[k] && !flags.has(s.when[k])) bad.push(`${s.id}: flag ${s.when[k]} is never set`);
    if (s.give && s.give.item && !content.items[s.give.item]) bad.push(`${s.id}: unknown item ${s.give.item}`);
    const seen = new Set(),
      todo = [s.start];
    while (todo.length) {
      const id = todo.pop();
      if (!id || seen.has(id) || !s.nodes[id]) continue;
      seen.add(id);
      const n = s.nodes[id];
      todo.push(n.next, ...(n.choices || []).map((c) => c.next));
    }
    for (const [id, n] of Object.entries(s.nodes)) {
      if (!content.people[n.who]) bad.push(`${s.id}.${id}: unknown speaker ${n.who}`);
      if (!n.text) bad.push(`${s.id}.${id}: empty text`);
      for (const nx of [n.next, ...(n.choices || []).map((c) => c.next)])
        if (nx && !s.nodes[nx]) bad.push(`${s.id}.${id}: missing node ${nx}`);
      if (!seen.has(id)) bad.push(`${s.id}.${id}: never reached`);
    }
  }
  return bad;
}

/** Korean particle that fits the last syllable: josa('가람', '과', '와') -> '가람과'. */
export function josa(word, closed, open) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 ? closed : open);
}
