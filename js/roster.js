// Saved characters. Each one has a name, a hero and a whole game of their own (their own world, keys,
// level and items), kept under its own key in this browser. The list only holds who there is.
//   christmas-lost-characters-v1      { cur, list: [{ id, name, char, made, played }] }
//   christmas-lost-save-v2:<id>       that character's saved game
// Settings and unlocked heroes are shared by all of them.
const LIST = 'christmas-lost-characters-v1', SAVE = 'christmas-lost-save-v2';
const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }; // (private mode: no saving)
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clean = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14);

export function createRoster({ nameOf, firstName }) {
  let cur = null;
  const read = () => { const d = get(LIST); return d && Array.isArray(d.list) ? d : { cur: null, list: [] }; };
  const change = (fn) => { const d = read(); fn(d); put(LIST, d); };
  // the one saved game from before there were characters becomes the first of them (the old copy stays put, as a spare)
  if (!get(LIST)) {
    const old = get(SAVE);
    if (old && old.p) {
      const id = newId(), char = old.p.char || 'santa';
      if (put(`${SAVE}:${id}`, old)) put(LIST, { cur: id, list: [{ id, name: clean(firstName()) || nameOf(char), char, made: Date.now(), played: Date.now() }] });
    }
  }
  cur = read().cur;
  const R = {
    get cur() { return cur; },
    all: () => read().list.sort((a, b) => b.played - a.played),
    find: (id) => read().list.find((c) => c.id === id) || null,
    me: () => R.find(cur),
    load: (id = cur) => (id ? get(`${SAVE}:${id}`) : null),
    write(s) {
      if (!cur || !R.find(cur)) return false; // (deleted in another window)
      const ok = put(`${SAVE}:${cur}`, s);
      change((d) => { const c = d.list.find((q) => q.id === cur); if (c) { c.played = Date.now(); c.char = s.p?.char || c.char; } });
      return ok;
    },
    // a change to somebody who isn't being played (their abilities, from the PvP screen)
    keep: (id, s) => !!R.find(id) && put(`${SAVE}:${id}`, s),
    select(id) { if (!R.find(id)) return false; cur = id; change((d) => { d.cur = id; }); return true; },
    // a name nobody has yet: Santa, Santa 2, Santa 3...
    freeName(char) { const used = new Set(read().list.map((c) => c.name)), n = nameOf(char); let k = 1, s = n; while (used.has(s)) s = `${n.slice(0, 11)} ${++k}`; return s; },
    create(name, char) {
      const id = newId();
      change((d) => { d.list.push({ id, name: clean(name) || R.freeName(char), char, made: Date.now(), played: Date.now() }); d.cur = id; });
      cur = id;
      return id;
    },
    rename(id, name) { const n = clean(name); if (n) change((d) => { const c = d.list.find((q) => q.id === id); if (c) c.name = n; }); },
    remove(id) {
      try { localStorage.removeItem(`${SAVE}:${id}`); } catch { /* ignore */ }
      change((d) => { d.list = d.list.filter((c) => c.id !== id); if (d.cur === id) d.cur = d.list.slice().sort((a, b) => b.played - a.played)[0]?.id || null; });
      if (cur === id) cur = read().cur;
    },
  };
  return R;
}
