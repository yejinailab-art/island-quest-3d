// Plain DOM panels for menus. Pictures and bars live on the canvas overlay.
export const el = (doc, tag, attrs = {}, ...kids) => {
  const n = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c);
  return n;
};

export class Ui {
  constructor(doc, root, sound) {
    this.doc = doc;
    this.root = root;
    this.sound = sound;
    this.panel = null;
    this.top = el(doc, 'div', { class: 'corner' });
    this.act = el(doc, 'div', { class: 'actions' });
    this.toasts = el(doc, 'div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    this.voice = el(doc, 'div', { class: 'sr', 'aria-live': 'polite' });
    root.append(this.top, this.act, this.toasts, this.voice);
  }
  button(label, fn, cls = '') {
    return el(
      this.doc,
      'button',
      {
        class: `btn ${cls}`,
        type: 'button',
        onclick: (e) => {
          e.currentTarget.blur();
          this.sound.wake();
          this.sound.play('tap');
          fn();
        },
      },
      label,
    );
  }
  toast(text, kind = '') {
    const t = el(this.doc, 'div', { class: `toast ${kind}` }, text);
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => t.remove(), 3200);
  }
  say(text) {
    this.voice.textContent = text;
  }
  close() {
    if (!this.panel) return;
    this.panel.remove();
    this.panel = null;
    const f = this.onclose;
    this.onclose = null;
    if (f) f();
  }
  /** rows: { title, note, button, off, on } */
  open({ title, text, rows = [], body = null, foot = [], closable = true, onclose = null, cls = '' }) {
    if (this.panel) {
      this.onclose = null;
      this.close();
    }
    const d = this.doc,
      id = 'panel-title';
    const box = el(
      d,
      'section',
      { class: `panel ${cls}`, role: 'dialog', 'aria-labelledby': id },
      el(
        d,
        'header',
        {},
        el(d, 'h2', { id }, title),
        closable
          ? el(d, 'button', { class: 'x', type: 'button', 'aria-label': '닫기', onclick: () => this.close() }, '×')
          : null,
      ),
      text ? el(d, 'p', { class: 'lead' }, text) : null,
      body,
      rows.length
        ? el(
            d,
            'ul',
            { class: 'rows' },
            rows.map((r) =>
              el(
                d,
                'li',
                { class: r.off ? 'off' : '' },
                r.color ? el(d, 'i', { class: 'dot', style: `background:${r.color}` }) : null,
                el(d, 'div', {}, el(d, 'b', {}, r.title), el(d, 'small', {}, r.off || r.note || '')),
                r.button ? this.rowButton(r) : null,
              ),
            ),
          )
        : null,
      foot.length ? el(d, 'footer', {}, foot) : null,
    );
    this.panel = el(d, 'div', { class: 'veil' }, box);
    this.onclose = onclose;
    this.root.append(this.panel);
    const f = box.querySelector('button:not([disabled]):not(.x)');
    if (f && f.focus) f.focus({ preventScroll: true });
    return box;
  }
  rowButton(r) {
    const b = this.button(r.button, r.on, r.main ? 'main' : '');
    if (r.off) b.disabled = true;
    return b;
  }
}
