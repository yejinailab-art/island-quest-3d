// Ties rules, views, input, sound and panels together.
import * as THREE from 'three';
import {
  createGame,
  step,
  canDo,
  battleSetup,
  rivalHere,
  nextRivalDay,
  season,
  triggerScript,
  STUDY,
  SEASON,
} from '../rules/game.js';
import { createBattle, stepBattle, packInput, pushInput, dirFromVector, DT, ELEMENTS } from '../rules/combat.js';
import { DialogueRun, pickTalk, josa } from '../rules/dialogue.js';
import { saveTo, loadFrom, exportSave, importSave, SAVE_KEY } from '../rules/save.js';
import { buildWorld, SITES } from '../rules/world.js';
import { WorldView } from '../view/world-view.js';
import { BattleView } from '../view/battle-view.js';
import { Post } from '../view/post.js';
import { Hud, projector } from '../view/hud2d.js';
import { LOOKS } from '../view/people.js';
import { Ui, el } from './ui.js';
import { Input } from './input.js';
import { Sound } from './audio.js';

const SEASONS = ['꽃 계절', '볕 계절', '낙엽 계절', '눈 계절'];
const DAY_START = 8,
  DAY_END = 22,
  HOUR_SECONDS = 15;
const won = (n) => `${n > 0 ? '+' : ''}${n}`;

export class GameApp {
  /** env: { win, doc, root, view, overlay, content, storage, renderer, makeAudio, random } */
  constructor(env) {
    Object.assign(this, env);
    const { win, doc } = this;
    this.sound = new Sound(env.makeAudio);
    this.ui = new Ui(doc, env.root, this.sound);
    this.input = new Input(win, env.overlay);
    this.input.claim = (x, y) => this.claim(x, y);
    this.opt = { quality: 'high', sound: true, music: true, ...this.readOptions() };
    this.applyOptions();
    this.mode = 'title';
    this.paused = false;
    this.t = 0;
    this.acc = 0;
    this.hour = 9.5;
    this.touchBits = {};
    this.fade = 0;
    this.fadeTo = 0;
    this.after = null;
    this.banner = null;
    this.world = buildWorld();
    this.wv = new WorldView(this.world, this.content, this.viewOptions());
    this.ratio = Math.min(2, win.devicePixelRatio || 1);
    this.slow = 0;
    this.hud = new Hud(env.overlay.getContext('2d'), 10, 10);
    this.post = new Post(this.renderer, 8, 8, { samples: this.opt.quality === 'low' ? 0 : 4 });
    this.resize();
    win.addEventListener('resize', () => this.resize());
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden && ['walk', 'battle'].includes(this.mode)) this.pause();
    });
    this.state = null;
    this.title();
  }
  viewOptions() {
    const low = this.opt.quality === 'low';
    return { shadow: low ? 1024 : 2048, tex: low ? 512 : 1024, lamps: low ? 2 : 5, lush: low ? 0.4 : 1 };
  }
  readOptions() {
    try {
      return JSON.parse(this.storage.getItem('island-quest.options') || '{}');
    } catch {
      return {};
    }
  }
  applyOptions() {
    this.sound.on = this.opt.sound;
    this.sound.music = this.opt.music;
    try {
      this.storage.setItem('island-quest.options', JSON.stringify(this.opt));
    } catch {
      /* private mode */
    }
  }
  resize() {
    const w = Math.max(320, this.root.clientWidth || this.win.innerWidth),
      h = Math.max(320, this.root.clientHeight || this.win.innerHeight),
      r = this.opt.quality === 'low' ? Math.min(1, this.ratio) : this.ratio;
    this.cw = w;
    this.ch = h;
    this.w = Math.round(w * r);
    this.h = Math.round(h * r);
    this.renderer.setSize(this.w, this.h, false);
    this.post.setSize(this.w, this.h);
    const k = Math.min(2, this.win.devicePixelRatio || 1);
    this.ow = Math.round(w * k);
    this.oh = Math.round(h * k);
    this.overlay.width = this.ow;
    this.overlay.height = this.oh;
    this.hud.resize(this.ow, this.oh);
    this.hud.u = Math.max(this.hud.u, 0.42 * k);
    this.hud.pad = 46 * this.hud.u;
    this.scale = this.ow / w;
    this.ui.top.style.top = `${Math.round((this.hud.pad + 96 * this.hud.u) / this.scale) + 12}px`;
  }

  /* ---- title, save, menu ---- */
  title() {
    this.mode = 'title';
    this.hour = 18.2;
    let saved = null,
      broken = '';
    try {
      saved = loadFrom(this.storage);
    } catch (e) {
      broken = e.message;
    }
    const w = this.wv;
    w.hero.x = 0.4;
    w.hero.z = 5;
    w.camOrbit = 0;
    const b = this.ui;
    b.open({
      title: '네빛 등대',
      cls: 'title',
      closable: false,
      text: '꺼진 등대에 네 가지 빛을 되찾아 주세요. 하루에 한 가지씩, 배우고 일하고 겨루는 작은 섬 이야기.',
      foot: [
        saved ? b.button(`이어하기 · ${saved.day}일째`, () => this.begin(saved), 'main') : null,
        b.button(
          '새로 시작',
          () =>
            saved
              ? this.confirm(
                  '지금 저장을 지우고 새로 시작할까요?',
                  () => this.fresh(),
                  () => this.title(),
                )
              : this.fresh(),
          saved ? '' : 'main',
        ),
        b.button('조작법', () => this.helpPanel(() => this.title())),
        b.button('저장 코드로 불러오기', () => this.importPanel(() => this.title())),
      ].filter(Boolean),
    });
    if (broken) b.toast(`저장을 읽지 못했어요: ${broken}`, 'bad');
  }
  confirm(text, yes, no) {
    this.ui.open({
      title: '확인',
      text,
      closable: false,
      foot: [
        this.ui.button(
          '네',
          () => {
            this.ui.close();
            yes();
          },
          'main',
        ),
        this.ui.button('아니요', () => {
          this.ui.close();
          if (no) no();
        }),
      ],
    });
  }
  fresh() {
    this.begin(createGame(Math.floor(this.random() * 4294967295)));
    this.script(triggerScript(this.content, 'start'));
  }
  begin(state) {
    this.state = state;
    this.ui.close();
    this.mode = 'walk';
    this.hour = state.acted ? 18 : DAY_START + 0.5;
    const w = this.wv,
      [x, z] = state.day === 1 && !state.acted ? [1.5, 13.4] : SITES.lighthouse.door;
    w.hero.x = x;
    w.hero.z = z;
    w.hero.stop();
    w.cam = null;
    w.yaw = 0;
    w.pitch = 0.74;
    w.dist = 15.5;
    this.syncLights(true);
    this.syncGuest();
    this.buttons();
    this.save();
  }
  save() {
    if (!saveTo(this.storage, this.state)) this.ui.toast('이 브라우저에서는 저장할 수 없어요', 'bad');
  }
  syncLights(now = false) {
    const l = this.wv.stage.light;
    l.want = [0, 1, 2, 3].map((i) => (this.state.rival.index > i ? 1 : 0));
    if (now) l.level = [...l.want];
  }
  syncGuest() {
    this.wv.setGuest(rivalHere(this.state, this.content) ? this.content.rivals[this.state.rival.index].id : null);
  }
  buttons() {
    const u = this.ui;
    u.top.replaceChildren(
      u.button('일정', () => this.planPanel()),
      u.button('메뉴', () => this.pause()),
    );
  }
  pause() {
    if (this.paused || !['walk', 'battle'].includes(this.mode)) return;
    this.paused = true;
    const u = this.ui,
      o = this.opt,
      tog = (k, name, a = '켜짐', b = '꺼짐') =>
        u.button(`${name}: ${o[k] ? a : b}`, () => {
          o[k] = !o[k];
          this.applyOptions();
          this.paused = false;
          u.onclose = null;
          u.close();
          this.pause();
        });
    u.open({
      title: '잠깐 쉬기',
      text: this.statusText(),
      onclose: () => {
        this.paused = false;
      },
      foot: [
        u.button('계속하기', () => u.close(), 'main'),
        u.button('조작법', () =>
          this.helpPanel(() => {
            this.paused = false;
            this.pause();
          }),
        ),
        tog('sound', '소리'),
        tog('music', '음악'),
        u.button(`화면: ${o.quality === 'low' ? '가볍게' : '예쁘게'}`, () => {
          o.quality = o.quality === 'low' ? 'high' : 'low';
          this.applyOptions();
          this.resize();
          this.paused = false;
          u.onclose = null;
          u.close();
          this.pause();
          u.toast('그림자 크기는 다시 열면 바뀌어요');
        }),
        this.mode === 'walk' ? u.button('저장 코드 만들기', () => this.exportPanel()) : null,
        this.mode === 'walk'
          ? u.button('저장 코드 불러오기', () =>
              this.importPanel(() => {
                this.paused = false;
              }),
            )
          : null,
        this.mode === 'battle'
          ? u.button('겨루기 포기', () => {
              u.close();
              this.finishBattle();
            })
          : u.button('처음 화면', () => {
              u.close();
              this.save();
              this.title();
            }),
      ].filter(Boolean),
    });
  }
  helpPanel(back) {
    const row = (title, note) => ({ title, note });
    this.ui.open({
      title: '조작법',
      onclose: back,
      rows: [
        row('걷기', '땅을 누르거나 클릭 · WASD, 화살표 · 터치는 왼쪽 아래를 끌기'),
        row('이야기, 들어가기', '사람이나 문 앞에서 E 또는 버튼'),
        row('점프', 'Space'),
        row('둘러보기', '끌어서 돌리기 · 휠로 멀리, 가까이'),
        row('오늘 할 일', 'R 또는 일정 버튼'),
        row('힘 쓰기', '1 물결 · 2 불씨 · 3 새싹 · 4 바람, 또는 동그란 표식'),
        row('구르기, 물약', 'Space, Q · 터치는 표식 가운데, 체력 칸'),
        row('상성', '물결 → 불씨 → 새싹 → 바람 → 물결. 화살표 쪽이 약해요'),
        row('멈춤', 'P 또는 Esc'),
      ],
    });
  }
  statusText() {
    const s = this.state,
      c = this.content;
    return `${SEASONS[season(s)]} ${s.day}일째 · ${Object.entries(c.skills)
      .map(([k, v]) => `${v.name} ${s.skills[k].toFixed(0)}`)
      .join(' · ')} · 빛조각 ${s.shards}`;
  }
  exportPanel() {
    const code = exportSave(this.state),
      t = el(this.doc, 'textarea', { readonly: true, rows: 5, 'aria-label': '저장 코드' });
    t.value = code;
    this.ui.open({
      title: '저장 코드',
      text: '이 글자를 복사해 두면 다른 기기에서도 이어할 수 있어요.',
      body: t,
      onclose: () => {
        this.paused = false;
      },
      foot: [
        this.ui.button(
          '복사',
          async () => {
            try {
              await this.win.navigator.clipboard.writeText(code);
              this.ui.toast('복사했어요');
            } catch {
              t.select();
              this.ui.toast('글자를 직접 복사해 주세요');
            }
          },
          'main',
        ),
        this.ui.button('파일로 받기', () => {
          const a = el(this.doc, 'a', {
            href: `data:text/plain;charset=utf-8,${encodeURIComponent(code)}`,
            download: `island-quest-day${this.state.day}.txt`,
          });
          a.click();
        }),
      ],
    });
  }
  importPanel(back) {
    const t = el(this.doc, 'textarea', { rows: 5, 'aria-label': '저장 코드', placeholder: 'IQ3.…' });
    this.ui.open({
      title: '저장 코드 불러오기',
      body: t,
      onclose: back,
      foot: [
        this.ui.button(
          '불러오기',
          () => {
            try {
              const s = importSave(t.value);
              this.ui.onclose = null;
              this.paused = false;
              this.begin(s);
              this.ui.toast('불러왔어요');
            } catch (e) {
              this.ui.toast(e.message, 'bad');
              this.sound.play('no');
            }
          },
          'main',
        ),
      ],
    });
  }

  /* ---- day plan ---- */
  choices(site) {
    const s = this.state,
      c = this.content,
      out = [],
      add = (site_, a, title, note, button) => {
        if (!site || site === site_) out.push({ site: site_, a, title, note, button, off: canDo(s, a, c) });
      };
    for (const [id, k] of Object.entries(c.skills))
      add(
        k.place,
        { t: 'study', skill: id },
        `${SITES[k.place].name} — ${k.name}`,
        `${k.lesson} · 동전 -${STUDY.tuition} · 기력 -${STUDY.energy} · ${k.perk}`,
        '배우기',
      );
    for (const [id, j] of Object.entries(c.jobs))
      add(
        j.place,
        { t: 'work', job: id },
        `${SITES[j.place].name} — ${j.name}`,
        `동전 +${j.pay[0]}~${j.pay[1]} · 기력 -${j.energy}`,
        '일하기',
      );
    c.cave.floors.forEach((f, i) => {
      if (i <= s.cave.best)
        add(
          'cave',
          { t: 'cave', floor: i },
          `${SITES.cave.name} — ${i + 1}층 ${f.name}`,
          `빛조각 +${f.shards} · 동전 +${f.coins[0]}~${f.coins[1]} · 기력 -${c.cave.energy}`,
          '들어가기',
        );
    });
    if (rivalHere(s, c)) {
      const r = c.rivals[s.rival.index];
      add(
        'arena',
        { t: 'duel' },
        `${SITES.arena.name} — ${r.name}`,
        `${c.elements.info[r.element].name}의 지기 · ${r.light}을 걸고`,
        '겨루기',
      );
    }
    add('lighthouse', { t: 'rest' }, `${SITES.lighthouse.name} — 쉬기`, '기력 +48', '쉬기');
    return out;
  }
  planPanel() {
    if (this.mode !== 'walk') return;
    const s = this.state,
      u = this.ui,
      c = this.content,
      days = nextRivalDay(s) - s.day,
      who = c.rivals[s.rival.index];
    u.open({
      title: s.acted ? '오늘 할 일은 끝났어요' : '오늘은 뭘 할까요?',
      text: who
        ? (days > 0
            ? `${who.name}(${c.elements.info[who.element].name})까지 ${days}일 남았어요. `
            : `${josa(who.name, '이', '가')} 겨루기 마당에서 기다려요. `) + this.statusText()
        : '',
      rows: this.choices().map((k) => ({
        title: k.title,
        note: k.note,
        off: k.off,
        button: '가기',
        on: () => {
          u.close();
          this.walkTo(k.site);
        },
      })),
      foot: [
        u.button('차돌 가게로', () => {
          u.close();
          this.walkTo('shop');
        }),
        u.button(
          s.acted ? '하루 마치기' : '그냥 하루 마치기',
          () => {
            u.close();
            this.sleep();
          },
          s.acted ? 'main' : '',
        ),
      ],
    });
  }
  walkTo(site) {
    const [x, z] = SITES[site].door;
    if (this.wv.hero.goTo(x, z)) {
      this.target = { site };
    }
  }
  siteName(id) {
    return SITES[id].name;
  }
  openSite(id) {
    const u = this.ui,
      s = this.state,
      c = this.content;
    this.target = null;
    this.wv.hero.stop();
    if (id === 'shop') return this.shopPanel();
    const list = this.choices(id);
    const extra =
      id === 'arena' && !list.length
        ? `다음 지기는 ${nextRivalDay(s)}일째에 와요.`
        : s.acted
          ? '오늘 할 일은 끝났어요. 하루를 마치면 내일이 와요.'
          : '하루에 한 가지를 할 수 있어요.';
    u.open({
      title: this.siteName(id),
      text: extra,
      rows: list.map((k) => ({
        title: k.title.split(' — ')[1],
        note: k.note,
        off: k.off,
        button: k.button,
        main: true,
        on: () => {
          u.close();
          this.doDaily(k.a);
        },
      })),
      foot: [
        id === 'lighthouse' || s.acted
          ? u.button('하루 마치기', () => {
              u.close();
              this.sleep();
            })
          : null,
      ].filter(Boolean),
    });
  }
  shopPanel() {
    const s = this.state,
      c = this.content,
      u = this.ui;
    u.open({
      title: SITES.shop.name,
      text: `동전 ${s.coins} · 빛조각 ${s.shards}`,
      rows: Object.entries(c.items).map(([id, i]) => ({
        title: i.name,
        note: i.desc,
        off: canDo(s, { t: 'buy', item: id }, c),
        button: i.shards ? `${i.price} + 빛 ${i.shards}` : `${i.price}`,
        on: () => {
          step(s, { t: 'buy', item: id }, c);
          this.sound.play('coin');
          this.save();
          this.ui.toast(`${i.name} 샀어요`);
          this.shopPanel();
        },
      })),
    });
  }
  doDaily(a) {
    const why = canDo(this.state, a, this.content);
    if (why) {
      this.ui.toast(why, 'bad');
      this.sound.play('no');
      return;
    }
    if (a.t === 'cave' || a.t === 'duel') {
      this.fadeOut(() => this.startBattle(a));
      return;
    }
    this.fadeOut(() => {
      const [e] = step(this.state, a, this.content),
        c = this.content;
      this.hour = 17.6;
      this.save();
      if (e.k === 'study') {
        this.sound.play('learn');
        this.ui.toast(`${c.skills[e.skill].name} ${won(e.gain)}`, 'good');
      }
      if (e.k === 'work') {
        this.sound.play('coin');
        this.ui.toast(`동전 ${won(e.pay)}`, 'good');
      }
      if (e.k === 'rest') {
        this.sound.play('learn');
        this.ui.toast('푹 쉬었어요. 기력이 찼어요', 'good');
      }
      this.wv.heroDoll.play('cheer', 1.6);
    });
  }
  sleep() {
    this.fadeOut(() => {
      const ev = step(this.state, { t: 'sleep' }, this.content);
      this.hour = DAY_START;
      this.save();
      this.syncGuest();
      this.sound.play('day');
      this.banner = {
        big: `${this.state.day}일째`,
        small:
          SEASONS[season(this.state)] +
          ((this.state.day - 1) % SEASON === 0 && this.state.day > 1 ? '이 시작됐어요' : ''),
        t: 0,
      };
      if (ev.some((e) => e.k === 'cold')) this.ui.toast('무리해서 감기에 걸렸어요. 오늘은 쉬어요', 'bad');
      const r = ev.find((e) => e.k === 'rival');
      if (r) this.script(triggerScript(this.content, `rival:${r.rival}`), this.wv.guest);
    });
  }
  fadeOut(fn) {
    this.after = fn;
    this.fadeTo = 1;
  }

  /* ---- talking ---- */
  talkTo(v) {
    this.target = null;
    if (this.wv.guest === v) {
      this.openSite('arena');
      return;
    }
    const sc = pickTalk(this.content.dialogue, v.id, this.state);
    if (sc) this.script(sc, v);
  }
  script(sc, v = null) {
    if (!sc) return;
    this.mode = 'talk';
    this.run = new DialogueRun(sc);
    this.picks = [];
    this.boxOpen = 0;
    const w = this.wv;
    if (!v) {
      const id = Object.values(sc.nodes)
        .map((n) => n.who)
        .find((n) => n !== 'naru');
      v = w.folk.find((f) => f.id === id) || (w.guest && w.guest.id === id ? w.guest : null);
    }
    if (v) {
      if (Math.hypot(v.x - w.hero.x, v.z - w.hero.z) > 2.2) {
        if (w.guest === v) {
          w.hero.x = v.x - 1.3;
          w.hero.z = v.z + 0.4;
        } else w.summon(v);
      }
      w.startTalk(v);
    }
    this.ui.top.hidden = true;
    this.ui.say(`${this.content.people[this.run.node.who].name}: ${this.run.node.text}`);
  }
  advance(choice = null) {
    const r = this.run,
      was = r.node;
    let res;
    if (choice !== null) {
      if (r.typing || !r.node.choices || !r.node.choices[choice]) return;
      this.picks.push(choice);
      res = r.choose(choice);
    } else res = r.advance();
    if (res === 'next' || r.node !== was) {
      this.sound.play('tap');
      this.ui.say(`${this.content.people[r.node.who].name}: ${r.node.text}`);
    }
    if (res === 'done') {
      const ev = step(this.state, { t: 'talk', script: r.script.id, picks: this.picks }, this.content),
        g = ev.find((e) => e.k === 'gift');
      if (g) {
        this.ui.toast(g.item ? `${this.content.items[g.item].name} 받았어요` : `동전 +${g.coins}`, 'good');
        this.sound.play('coin');
      }
      this.save();
      this.wv.endTalk();
      this.ui.top.hidden = false;
      this.mode = 'walk';
      this.run = null;
      if (this.queue) {
        const q = this.queue;
        this.queue = null;
        q();
      }
    }
  }

  /* ---- fights ---- */
  startBattle(a) {
    const s = this.state,
      c = this.content,
      cave = a.t === 'cave';
    this.mode = 'battle';
    this.action = a;
    this.rec = [];
    this.battle = createBattle(battleSetup(s, a, c));
    this.stages ||= {};
    const kind = cave ? 'cave' : 'ring';
    this.bv = new BattleView(kind, this.battle, {
      stage: this.stages[kind],
      shadow: this.opt.quality === 'low' ? 1024 : 2048,
    });
    this.stages[kind] = this.bv.stage;
    this.ghosts = {};
    this.acc = 0;
    this.overT = 0;
    this.bv.aim(0, this.w / this.h, true);
    this.ui.top.replaceChildren(this.ui.button('메뉴', () => this.pause()));
    this.banner = {
      big: cave ? c.cave.floors[a.floor].name : c.rivals[s.rival.index].name,
      small: cave ? `${a.floor + 1}층` : '등불 겨루기',
      t: 0,
    };
  }
  playerBits() {
    const i = this.input,
      [x, y] = i.axis();
    let cast = 0;
    ['wave', 'ember', 'sprout', 'gale'].forEach((e, k) => {
      if (i.keys.has(`Digit${k + 1}`) || this.touchBits.cast === e) cast = ELEMENTS.indexOf(e) + 1;
    });
    const bits = packInput({
      dir: dirFromVector(x, y),
      cast,
      dodge: i.keys.has('Space') || !!this.touchBits.dodge,
      potion: i.keys.has('KeyQ') || !!this.touchBits.potion,
    });
    this.touchBits.dodge = this.touchBits.potion = false;
    return bits;
  }
  battleTick() {
    const b = this.battle,
      bits = this.playerBits();
    if (!b.over) pushInput(this.rec, bits);
    stepBattle(b, bits);
    this.bv.tick();
    for (const e of b.events) {
      if (e.k === 'cast') this.sound.play(e.elem, e.who === 'player' ? 1 : 0.8);
      else if (e.k === 'hit') this.sound.play(e.mult > 1 ? 'strong' : 'hit');
      else if (e.k === 'ouch') {
        this.sound.play('ouch');
        if (this.win.navigator.vibrate && this.input.touch) this.win.navigator.vibrate(30);
      } else if (e.k === 'roll') this.sound.play('roll');
      else if (e.k === 'down') this.sound.play('down');
      else if (e.k === 'over') this.sound.play(e.result);
    }
    this.touchBits.cast = null;
    if (b.over) {
      b.events = [];
      this.overT += DT;
      if (this.overT > 1.9) this.finishBattle();
    }
  }
  finishBattle() {
    if (!this.battle || this.leaving) return;
    this.leaving = true;
    this.fadeOut(() => {
      const c = this.content,
        s = this.state,
        who = c.rivals[s.rival.index],
        ev = step(s, { ...this.action, input: this.rec }, c),
        e = ev[0],
        bs = this.bv.stage.scene;
      for (const o of [this.bv.hero, ...this.bv.foes.values()]) bs.remove(o.mesh);
      for (const m of Object.values(this.bv.fx.sets)) bs.remove(m);
      bs.remove(this.bv.fx.flash, this.bv.fx.flash2);
      this.battle = this.bv = null;
      this.leaving = false;
      this.mode = 'walk';
      this.hour = 18;
      this.save();
      this.syncLights();
      this.syncGuest();
      this.buttons();
      this.wv.cam = null;
      if (e.k === 'cave')
        this.ui.toast(e.win ? `동전 +${e.coins} · 빛조각 +${e.shards}` : '굴에서 물러났어요', e.win ? 'good' : 'bad');
      if (e.k === 'duel') {
        if (e.win) {
          this.script(triggerScript(c, `win:${who.id}`));
          if (s.ended)
            this.queue = () => {
              this.hour = 21;
              this.queue = () => this.endingPanel();
              this.script(triggerScript(c, 'ending'));
            };
        } else this.script(triggerScript(c, 'lose'));
      }
    });
  }
  endingPanel() {
    const e = this.state.ended;
    this.mode = 'ending';
    this.hour = 21.3;
    this.ui.top.replaceChildren();
    this.ui.open({
      title: '네 빛이 켜졌어요',
      cls: 'title',
      closable: false,
      text: `${e.day}일 만에 ${'★'.repeat(e.stars)}${'☆'.repeat(3 - e.stars)} — ${e.title}. 첫 겨루기에 이긴 지기 ${e.first}/${e.rivals}명.`,
      foot: [
        this.ui.button('저장 코드 보기', () => this.exportPanel()),
        this.ui.button(
          '처음 화면',
          () => {
            this.ui.close();
            this.title();
          },
          'main',
        ),
      ],
    });
  }

  /* ---- input that lands on the overlay ---- */
  claim(x, y) {
    if (this.mode !== 'battle' || this.paused) return false;
    const k = this.scale,
      w = this.hud.wheelSpots(),
      px = x * k,
      py = y * k;
    if (Math.hypot(px - w.x, py - w.y) < 44 * this.hud.u) {
      this.touchBits.dodge = true;
      return true;
    }
    for (const [e, [a, b]] of Object.entries(w.at))
      if (Math.hypot(px - a, py - b) < w.r * 1.15) {
        this.touchBits.cast = e;
        return true;
      }
    const u = this.hud.u;
    if (px < this.hud.pad + 430 * u && py > this.oh - this.hud.pad - 130 * u) {
      this.touchBits.potion = true;
      return true;
    }
    return false;
  }
  tapWalk([x, y]) {
    const w = this.wv,
      V = projector(w.camera, this.cw, this.ch, THREE.Vector3);
    for (const v of [...w.folk, ...(w.guest ? [w.guest] : [])]) {
      const [a, b, z] = V(v.x, (v.y || 0.6) + 0.7, v.z);
      if (z < 1 && Math.hypot(a - x, b - y) < 34) {
        this.target = { person: v, t: 0 };
        w.hero.goTo(v.x, v.z, false);
        this.sound.play('tap');
        return;
      }
    }
    const p = w.pick((x / this.cw) * 2 - 1, 1 - (y / this.ch) * 2);
    if (p && w.hero.goTo(...p)) {
      this.target = null;
      this.sound.play('tap');
      w.fx.add({
        shape: 'ring',
        x: w.hero.path.length ? w.hero.path[w.hero.path.length - 1][0] : p[0],
        y: 0.72,
        z: w.hero.path.length ? w.hero.path[w.hero.path.length - 1][1] : p[1],
        life: 0.5,
        s0: 0.2,
        s1: 1,
        color: '#fff2c0',
        k: 1.4,
      });
    }
  }
  walkInput(dt) {
    const i = this.input,
      w = this.wv;
    w.yaw += i.orbit;
    w.pitch = Math.max(0.35, Math.min(1.15, w.pitch + i.tilt));
    w.dist = Math.max(9, Math.min(24, w.dist + i.zoom * 1.1));
    if (i.keys.has('BracketLeft')) w.yaw += dt * 1.6;
    if (i.keys.has('BracketRight')) w.yaw -= dt * 1.6;
    for (const t of i.taps) this.tapWalk(t);
    const [x, y] = i.axis();
    if (x || y) this.target = null;
    if (i.hit('Space')) this.jump();
    const c = Math.cos(w.yaw),
      s = Math.sin(w.yaw),
      t = this.target;
    if (t && t.person) {
      t.t += dt;
      const v = t.person;
      if (Math.hypot(v.x - w.hero.x, v.z - w.hero.z) < 1.35) {
        this.talkTo(v);
        return [0, 0];
      }
      if (t.t > 0.6) {
        t.t = 0;
        w.hero.goTo(v.x, v.z, false);
      }
    } else if (t && t.site && !w.hero.path.length) {
      this.openSite(t.site);
      return [0, 0];
    }
    const near = w.near(),
      site = w.siteNear(),
      key = near ? `p:${near.id}` : site ? `s:${site}` : '';
    this.near = near;
    this.site = site;
    if (key !== this.nearKey || this.touchShown !== i.touch) {
      this.nearKey = key;
      this.touchShown = i.touch;
      const u = this.ui,
        L = [];
      if (near)
        L.push(u.button(`${josa(this.content.people[near.id].name, '과', '와')} 이야기`, () => this.act(), 'main'));
      else if (site) L.push(u.button(SITES[site].name, () => this.act(), 'main'));
      if (i.touch) L.push(u.button('점프', () => this.jump()));
      u.act.replaceChildren(...L);
    }
    if (i.hit('KeyE', 'Enter')) this.act();
    if (i.hit('KeyR')) this.planPanel();
    return [x * c + y * s, -x * s + y * c];
  }
  jump() {
    if (this.wv.hero.jump()) this.sound.play('jump');
  }
  act() {
    if (this.mode !== 'walk' || this.ui.panel) return;
    if (this.near) this.talkTo(this.near);
    else if (this.site) this.openSite(this.site);
  }

  /* ---- frame ---- */
  frame(dt) {
    dt = Math.min(0.05, dt);
    this.t += dt;
    const i = this.input,
      busy = !!this.ui.panel;
    if (i.hit('Escape', 'KeyP')) {
      if (busy && this.mode !== 'title' && this.mode !== 'ending') this.ui.close();
      else this.pause();
    }
    this.fade += Math.sign(this.fadeTo - this.fade) * Math.min(Math.abs(this.fadeTo - this.fade), dt * 3.2);
    if (this.fade >= 1 && this.after) {
      const f = this.after;
      this.after = null;
      this.fadeTo = 0;
      f();
    }
    if (this.banner && (this.banner.t += dt) > 2.4) this.banner = null;
    this.ui.act.hidden = this.mode !== 'walk' || busy;
    const run = !this.paused;
    let scene, cam, look, focus, range;
    const post = this.opt.quality === 'low' ? { dof: 0 } : { dof: 1 };
    if (this.mode === 'battle') {
      if (run && !this.leaving) {
        this.acc += dt;
        let n = 0;
        while (this.acc >= DT && n++ < 4 && this.battle && !this.leaving) {
          this.acc -= DT;
          this.battleTick();
        }
      }
      const v = this.bv;
      look = v.frame(run ? dt : 0);
      focus = v.aim(run ? dt : 0, this.w / this.h);
      scene = v.stage.scene;
      cam = v.camera;
      range = 14;
    } else {
      const w = this.wv;
      let mx = 0,
        mz = 0;
      if (this.mode === 'walk' && !busy && run && !this.after) {
        [mx, mz] = this.walkInput(dt);
        this.hour = Math.min(DAY_END, this.hour + dt / HOUR_SECONDS);
      }
      if (this.mode === 'talk') {
        this.boxOpen = Math.min(1, this.boxOpen + dt * 4);
        const typed = this.run.tick(dt, 24);
        if (typed && Math.floor(this.run.shown) % 2 === 0)
          this.sound.play('blip', 0.8 + (this.run.node.who.charCodeAt(0) % 7) * 0.09);
        const box = i.taps[0];
        if (i.hit('Space', 'Enter', 'KeyE')) this.advance();
        else if (box) this.tapTalk(box);
        else for (let k = 0; k < 3; k++) if (this.run && i.hit(`Digit${k + 1}`)) this.advance(k);
      }
      look = w.update(
        run ? dt : 0,
        this.hour,
        mx,
        mz,
        this.mode === 'talk' && this.run && this.run.typing ? this.run.node.who : null,
      );
      if (w.stepped) {
        w.stepped = false;
        this.sound.play('step', 0.9 + Math.random() * 0.2);
      }
      if (this.mode === 'title' || this.mode === 'ending') {
        const a = this.t * 0.05,
          e = this.mode === 'ending',
          f = e ? [5, 3.2, -4] : [0, 1.8, 0],
          r = e ? 22 : 27;
        w.camera.position.set(
          f[0] + Math.sin(a + (e ? 2.5 : 0.3)) * r,
          9 + Math.sin(this.t * 0.1),
          f[2] + Math.cos(a + (e ? 2.5 : 0.3)) * r,
        );
        w.camera.lookAt(...f);
        w.lens(this.w, this.h, 32);
        w.hole(this.w, this.h, 0);
        focus = r;
        w.focus.set(...f);
      } else focus = w.aim(dt, this.w, this.h);
      scene = w.scene;
      cam = w.camera;
      range = w.talk ? 9 : 17;
    }
    this.renderer.info.reset();
    this.post.render(scene, cam, { ...look, ...post, focus, range, fade: this.fade });
    this.calls = this.renderer.info.render.calls;
    this.drawHud();
    this.sound.update(this.paused ? 'none' : this.mode === 'battle' ? 'fight' : this.hour > 19 ? 'night' : 'day');
    i.endFrame();
    this.adapt(dt);
  }
  tapTalk([x, y]) {
    const r = this.run,
      u = this.hud.u,
      k = this.scale;
    if (!r.typing && r.node.choices) {
      const H = 292 * u,
        top = this.oh - H - 62 * u;
      for (let i = 0; i < r.node.choices.length; i++) {
        const by = top - (r.node.choices.length - i) * 98 * u - 50 * u;
        if (y * k > by - 6 * u && y * k < by + 90 * u && x * k > this.ow * 0.35) {
          this.advance(i);
          return;
        }
      }
      return;
    }
    this.advance();
  }
  drawHud() {
    const h = this.hud,
      s = this.state,
      c = this.content;
    h.clear();
    if (this.mode === 'walk' || this.mode === 'talk') {
      if (this.mode === 'walk') {
        const V = projector(this.wv.camera, this.ow, this.oh, THREE.Vector3);
        if (this.near) {
          const v = this.near,
            [x, y] = V(v.x, (v.y || 0.6) + 1.75, v.z);
          h.plate(c.people[v.id].name, x, y);
        }
        if (this.target && this.target.site) {
          const [dx, dz] = SITES[this.target.site].door,
            [x, y, z] = V(dx, 1.6, dz);
          if (z < 1) h.marker(x, y, this.t);
        }
        const d = nextRivalDay(s) - s.day,
          r = c.rivals[s.rival.index];
        h.status(s, this.hour, {
          next: s.ended || !r ? null : d > 0 ? `${r.name}까지 ${d}일` : `${r.name}, 겨루기 마당에서 기다리는 중`,
        });
      } else if (this.run)
        h.dialogue(this.run, c.people, this.t, {
          open: this.boxOpen,
          color: (LOOKS[this.run.node.who].top2 && NAME_COLOR[this.run.node.who]) || '#d9694a',
        });
    }
    if (this.mode === 'battle') {
      h.battle(this.battle, c.elements, { ghosts: this.ghosts });
      h.pops(this.bv.pops, projector(this.bv.camera, this.ow, this.oh, THREE.Vector3));
      if (this.battle.player.potions)
        h.pill(
          `쑥 물약 ${this.battle.player.potions}${this.input.touch ? '' : ' (Q)'}`,
          h.pad + 150 * h.u,
          this.oh - h.pad - 160 * h.u,
          { size: 32 },
        );
      if (this.battle.over)
        h.title(this.battle.over === 'win' ? '이겼다!' : '아쉬워요', '', Math.min(1, this.overT * 3));
      if (this.input.stick) {
        const q = this.input.stick,
          x = h.c,
          k = this.scale;
        x.globalAlpha = 0.4;
        x.fillStyle = '#fff6e4';
        x.beginPath();
        x.arc(q.x0 * k, q.y0 * k, 52 * k, 0, 7);
        x.fill();
        x.globalAlpha = 0.9;
        x.beginPath();
        x.arc(q.x * k, q.y * k, 22 * k, 0, 7);
        x.fill();
        x.globalAlpha = 1;
      }
    }
    if (this.banner) {
      const t = this.banner.t;
      h.title(this.banner.big, this.banner.small, Math.min(1, t * 3, (2.4 - t) * 2.5));
    }
  }
  /** Lowers the picture size a little when frames stay slow. */
  adapt(dt) {
    if (dt > 0.034) this.slow += dt;
    else this.slow = Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 3 && this.ratio > 0.75) {
      this.slow = 0;
      this.ratio *= 0.8;
      this.resize();
    }
  }
}
const NAME_COLOR = {
  naru: '#2f8f8b',
  moram: '#8a5f9c',
  garam: '#c2513c',
  solmi: '#7b4a77',
  dure: '#c9801f',
  hanui: '#d97f8c',
  bori: '#d9694a',
  dallae: '#6b9a3a',
  yeoul: '#3d7ea8',
  chadol: '#c2513c',
  ipsae: '#4f8f41',
  sosori: '#8f74d6',
  bulti: '#d4512a',
  neoul: '#2f7fc0',
};
export { SAVE_KEY, NAME_COLOR };
