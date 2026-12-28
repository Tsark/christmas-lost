"""Pull every player-facing string out of the Christmas Lost source, grouped by where it appears."""
import json, re, sys
from html.parser import HTMLParser

ROOT = sys.argv[1]


def tokenize(src):
    """Yield (line, kind, value, prefix) for every string literal in JS source."""
    i, n, line = 0, len(src), 1
    last_sig = ''
    while i < n:
        c = src[i]
        if c == '\n':
            line += 1; i += 1; continue
        if src.startswith('//', i):
            j = src.find('\n', i); i = n if j < 0 else j; continue
        if src.startswith('/*', i):
            j = src.find('*/', i + 2); line += src[i:j].count('\n'); i = j + 2; continue
        if c in '\'"`':
            q, j, buf, start = c, i + 1, [], line
            while j < n and src[j] != q:
                if src[j] == '\\' and j + 1 < n:
                    nxt = src[j + 1]
                    buf.append({'n': '\n', 't': ' ', "'": "'", '"': '"', '`': '`', '\\': '\\'}.get(nxt, '\\' + nxt))
                    j += 2; continue
                if q == '`' and src.startswith('${', j):
                    depth, k = 1, j + 2
                    while k < n and depth:
                        if src[k] == '{': depth += 1
                        elif src[k] == '}': depth -= 1
                        k += 1
                    buf.append('${' + src[j + 2:k - 1] + '}')
                    j = k; continue
                if src[j] == '\n': line += 1
                buf.append(src[j]); j += 1
            prefix = src[max(0, i - 40):i]
            yield start, q, ''.join(buf), prefix
            i = j + 1; last_sig = 'x'; continue
        if c == '/' and last_sig in '(,=:[!&|?{};+' :
            # a regular expression literal
            j, in_cls = i + 1, False
            while j < n:
                if src[j] == '\\': j += 2; continue
                if src[j] == '[': in_cls = True
                elif src[j] == ']': in_cls = False
                elif src[j] == '/' and not in_cls: break
                elif src[j] == '\n': break
                j += 1
            i = j + 1; last_sig = 'x'; continue
        if not c.isspace(): last_sig = c
        i += 1


CODEY = re.compile(r'^(#|rgba?\(|[a-z]+[A-Z]\w*$|[\w.-]+\.(js|css|html|png)$|\d|[a-z_]+$|[A-Z][a-z]+[A-Z]\w*$|Key[A-Z]|Digit|Arrow|Shift|Space$|Escape$|Enter$)')


def human(s):
    t = s.strip()
    if len(t) < 3 or not re.search(r'[A-Za-z]', t): return False
    if CODEY.search(t) and ' ' not in t: return False
    if re.search(r'=>|\bfunction\b|\bconst\b|\breturn\b|px\b|;$|^\.|\$\{[^}]*\(|^[\w-]+:[\w-]+$', t) and not re.search(r'[.!?"]$', t): return False
    if ' ' not in t and not re.search(r'[.!?:]$', t) and not t[0].isupper(): return False
    if re.search(r'\bpbtn\b|^sub2\b|^grayscale\(', t): return False  # style names
    if t in {'Santa', 'Krampus', "Peter's letter", "Peter's father"}: return False  # speaker names are shown with their lines
    return True


def clean(s):
    s = re.sub(r'\$\{input\.touchMode \? [^}]*\}', '[key or button]', s)
    s = re.sub(r'\$\{shortKey\([^)]*\)\}', '[key]', s)
    s = re.sub(r'\$\{[^}]*\}', '[…]', s)
    return s.strip()


def strings(path, sections):
    src = open(path, encoding='utf-8').read()
    lines = src.split('\n')
    marks = []
    for k, ln in enumerate(lines, 1):
        for rx, title in sections:
            if re.search(rx, ln): marks.append((k, title))
    out = []
    for line, q, val, prefix in tokenize(src):
        sec = None
        for k, title in marks:
            if k <= line: sec = title
        if sec is None or sec == '-': continue
        if not human(clean(val)) or val.lstrip().startswith('<') and not re.sub(r'<[^>]+>', '', val).strip(): continue
        who = re.search(r"who:\s*$", prefix)
        speaker = None
        m = re.search(r"who:\s*(['\"])(.*?)\1,\s*text:\s*$", prefix)
        if m: speaker = m.group(2)
        m2 = re.search(r"who:\s*info\.scrap\[1\],\s*text:\s*`?$", prefix)
        if m2: speaker = '(the child)'
        if who: continue
        txt = clean(re.sub(r'<[^>]+>', ' ', val)) if val.lstrip().startswith('<') else clean(val)
        out.append({'sec': sec, 'line': line, 'text': ' '.join(txt.split()), 'who': speaker})
    return out


class Vis(HTMLParser):
    def __init__(self):
        super().__init__(); self.items = []; self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'title'): self.skip += 1
        a = dict(attrs)
        if a.get('aria-label'): self.items.append(a['aria-label'])
    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'title'): self.skip -= 1
    def handle_data(self, d):
        if not self.skip and re.search(r'[A-Za-z]{2}', d): self.items.append(' '.join(d.split()))


J = lambda f: f'{ROOT}/js/{f}'
data = []
v = Vis(); v.feed(open(f'{ROOT}/index.html', encoding='utf-8').read())
data += [{'sec': 'Title screen, menus and on-screen labels', 'line': 0, 'text': t, 'who': None} for t in dict.fromkeys(v.items)]
data += strings(J('main.js'), [
    (r'^function objective', 'Objectives (top of the screen)'),
    (r'^const dialog = ', '-'),
    (r'^const menu = \{', 'Ability menu messages'),
    (r'^function renderTree', 'Ability menu messages'),
    (r'^function refreshSkillUi', '-'),
    (r'^function startGame', 'Opening: Santa lands in the snow'),
    (r'^\$\(.skipIntro', '-'),
    (r'^function setupTitle', '-'),
    (r'^\$\(.btnStart', 'Title screen, menus and on-screen labels'),
    (r'^function syncPause', '-'),
    (r'^const pauseMenu', 'Title screen, menus and on-screen labels'),
    (r'^function openOptions', '-'),
    (r'^function openMap', 'Map and inventory'),
    (r'^function renderInventory', 'Map and inventory'),
    (r'^\$\(.invClose', '-'),
    (r'^/\* -+ Chat \*/', '-'),
    (r'^// Esc / M / I', '-'),
    (r'^function onKill', 'The first coal elf'),
    (r'^// the scenes at the ice cave play like', '-'),
    (r'^function onDoor', 'The cave door'),
    (r'^function enterCave', '-'),
    (r'^function krampusIntro', 'The finale: meeting Krampus'),
    (r'^function startKrampusFight', '-'),
    (r'^function krampusHoard', 'Guardian defeated / keys'),
    (r'^function finishGame', '-'),
    (r'^function rest\(', 'Resting at a fire'),
    (r'^function resetEncounters', '-'),
    (r'^/\* -+ Tinsel', "Tinsel's trading post"),
    (r'^for \(const b of document\.querySelectorAll\(.\[data-shop', '-'),
    (r'^/\* -+ Caches and presents', 'Caches and presents'),
    (r'^function drawPresent', '-'),
    (r'^/\* -+ Bosses', '-'),
    (r'^function onBossDefeated', 'Guardian defeated / keys'),
    (r'^// the secret bosses: no key', 'Secret places'),
    (r'^// After a boss, one step back', 'Banners and prompts during play'),
    (r'^// lasting rewards', '-'),
    (r'^function grantReward', '-'),
    (r'^function onKey', 'Guardian defeated / keys'),
    (r'^function regionSong', '-'),
    (r'^function update\(dt\)', 'Banners and prompts during play'),
    (r'^function render\(\)', '-'),
    (r'^function drawScene', 'End screen'),
    (r'^function drawLighting', '-'),
])
data += strings(J('bosses.js'), [(r'^export const BOSS_INFO', 'The six guardians'), (r'^  // the secret bosses \(no keys', 'Secret places'), (r'^const BASE', '-')])
data += strings(J('finale.js'), [(r'^export const PETER_LETTER', "Peter's letter (exact text)"), (r'^/\* -+ pixel helpers', '-')])
data += strings(J('world.js'), [
    (r'^const DESTS', 'Place names'), (r'^// Lore\. None of it', '-'), (r'^// what is carved into the waystones', 'Rune waystone verses (one per stone, in order)'),
    (r'^const IGLOO_KNOCKS', 'Knocking on doors (igloos)'), (r'^const PLACE_TEXT', 'Landmarks: what Santa reads or inspects'),
    (r'^const KNOCKS', 'Knocking on doors (village huts)'),
    (r'^// noticeboards in the villages', 'Noticeboards and carved posts'), (r'^// small things dropped', 'Keepsakes along the roads'),
    (r'^export function buildWorld', '-'),
    (r'^  const hub = ', 'Place names'), (r'^  const nz = ', '-'),
    (r'^  // hub: the neutral clearing', 'Signs, campfires and other things to read in the world'),
    (r'^  // coal elf ambushes', '-'),
    (r'^  // rune waystones', 'Signs, campfires and other things to read in the world'),
    (r'^  // open-ground clutter', '-'),
    (r'^  /\* -+ secret places', 'Secret places'),
    (r"^  /\* -+ Peter's house", "Peter's house"),
    (r'^  /\* -+ ground chunk renderer', '-'),
])
data += strings(J('cine.js'), [(r'^export const VISION_LINES', 'The vision in the ice (first visit to the cave door)'), (r'^export const LAIR_LINES', 'The finale: meeting Krampus'), (r'^export const ENDING_LINES', "The finale: the binding, Peter's letter and the ending"), (r'^// -+ shared drawing', '-')])
P2 = 'Part Two: '
data += strings(J('cine2.js'), [(r'^export const FATHER_LINES', P2 + 'what happened to Peter'), (r'^export const SLEIGH_LINES', P2 + 'the sleigh ride'), (r'^/\* -+ the boy', '-')])
data += strings(J('part2.js'), [(r'^export const PACK_TEXT', P2 + 'the workshop'), (r'^export const LANDED_TEXT', P2 + 'the valley'), (r'^export const DEEP_TEXT', P2 + 'the cave'), (r'^export const BOONS', P2 + 'the valley'), (r'^export function createPart2', P2 + 'banners and prompts')])
data += strings(J('deep.js'), [(r'^const SIGNS', P2 + 'the cave'), (r'^export function buildDeep', '-'), (r'^      /\* the coat room', P2 + 'the cave'), (r'^      /\* their three rooms', '-')])
data += strings(J('deepboss.js'), [(r'^const INFO', P2 + 'the three in the cave'), (r'^const clampTo', '-')])
data += strings(J('cine3.js'), [(r'^export const DECOY_LINES', P2 + 'the boy on the bed'), (r'^export const RESCUE_LINES', P2 + 'the end of the argument'), (r'^export const HOME_LINES', P2 + 'the way home'), (r'^/\* -+ things more than', '-')])
data += strings(J('room.js'), [(r'^export const ROOM_SIGNS', P2 + 'the small room and the kitchen'), (r'^export function buildRoom', '-')])
data += strings(J('gryla.js'), [(r'^export const GRYLA_INFO', P2 + 'the ogress'), (r'^const clampTo', '-')])
data += strings(J('trade.js'), [(r'^    /\* the page itself', 'Shop: trading with a friend'), (r'^  return A', '-')])
data += strings(J('valley.js'), [(r'^const SIGNS', P2 + 'the valley'), (r'^export function buildValley', '-'), (r'^      /\* the landing', P2 + 'the valley'), (r'^      /\* prints', '-')])
data += strings(J('yule.js'), [(r'^const INFO', P2 + 'the three brothers'), (r'^const clampTo', '-')])
data += strings(J('intro.js'), [(r'^export const INTRO_LINES', 'Opening cutscene: captions'), (r'^const END', '-')])
data += strings(J('mobs.js'), [(r'^export const MOB_TYPES', 'Creatures on the roads (names)'), (r'^// which creature', '-')])
data += strings(J('mobs3.js'), [(r'^export const MOB_TYPES3', 'Creatures on the roads (names)'), (r'^export const FAMILIES3', '-')])
data += strings(J('mobs2.js'), [(r'^export const MOB_TYPES2', 'Creatures on the roads (names)'), (r'^export const FAMILIES2', '-')])
data += strings(J('caches.js'), [(r'^export const CACHE_KINDS', 'Caches and presents'), (r'^// three looks', '-')])
data += strings(J('heroes.js'), [(r'^export const HEROES', 'Heroes (character select)'), (r'^export const HERO_ORDER', '-')])
data += strings(J('difficulty.js'), [(r'^export const LEVELS', 'Difficulty levels'), (r'^// a saved choice', '-')])
PVP = 'PvP: the lobby and the matches'
data += strings(J('main.js'), [(r'^/\* -+ PvP and Mini Games', PVP), (r'^/\* -+ Pause, options, map', '-')])
data += strings(J('ranks.js'), [(r'^export const TITLES', 'PvP: titles and kinds of match'), (r'^export const ARENAS', '-')])
data += strings(J('land.js'), [(r'^const HOMES', PVP), (r'^/\* -+ the arenas', '-'), (r'^export const ARENA_NAMES', PVP), (r'^// where fighter number', '-')])
data += strings(J('critters.js'), [(r'^const TALK', 'PvP: what the people of Merrymeet say'), (r'^export function createLife', '-')])
data += strings(J('pvp.js'), [(r'^export function createPvp', PVP)])
GAMES = 'Mini games'
data += strings(J('games.js'), [(r'^export const worldFor', GAMES), (r'^export const BLESSINGS', 'Mini games: the gifts of Endless Waves'), (r'^const bless =', GAMES)])
data += strings(J('sled.js'), [(r'^export function sledGame', GAMES)])
data += strings(J('pvpnet.js'), [(r'^const WHY', PVP), (r'^// what: ', '-')])
data += strings(J('gear.js'), [(r'^export const RARITY', 'Weapons and armor'), (r'^// \[id, name', 'Weapons and armor'), (r'^export const GEAR', '-'), (r'^export const SETS', 'Weapons and armor: sets'), (r'^for \(const id in SETS', '-')])
data += strings(J('items.js'), [(r'^export const ITEMS', 'Items'), (r'^export function buildItemArt', '-')])
data += strings(J('player.js'), [(r'^  useItem\(id, combat', 'Items'), (r'// returns a message when the slot', '-')])
data += strings(J('abilities.js'), [(r'^const BR = ', 'Ability upgrades (shared by many abilities)'), (r'^// what each number a passive', '-'), (r"^A\('crunch', 'grapple'", 'Abilities (names, descriptions, special branches)'), (r'^export const POOL_NAMES', 'Abilities (names, descriptions, special branches)'), (r'^/\* -+ reading', '-')])
data += strings(J('skymenu.js'), [(r'^export function createSkyMenu', 'Ability menu messages')])
data += strings(J('settings.js'), [(r'^export const ACTIONS', 'Controls (Options screen)'), (r'^export const DEFAULT_BINDS', '-')])
data += strings(J('chars.js'), [])
json.dump(data, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(data))
