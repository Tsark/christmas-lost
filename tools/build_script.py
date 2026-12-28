"""Lay out the extracted game text as a numbered script (HTML, printed to PDF by Edge)."""
import json, sys, html, re

data = json.load(open(sys.argv[1], encoding='utf-8'))
out_html = sys.argv[2]
by = {}
for e in data:
    by.setdefault(e['sec'], []).append(e)

def drop(sec, pred):
    by[sec] = [e for e in by.get(sec, []) if not pred(e)]

VERBS = {'Rest', 'Read', 'Inspect', 'Knock', 'Admire'}
names = {e['text'] for e in by.get('Place names', [])}
drop('Signs, campfires and other things to read in the world', lambda e: e['text'] in VERBS or e['text'] in names or e['text'] in ('[…].', '"[…]"'))
drop('End screen', lambda e: e['text'].startswith('rgba'))
drop('Banners and prompts during play', lambda e: e['text'] in ('tap i',))
drop('Map and inventory', lambda e: e['text'] in ('the potion button',))
drop('Title screen, menus and on-screen labels', lambda e: e['text'] in ('Shift', 'Space', 'Christmas', 'Lost'))
AB1, AB2 = 'Ability upgrades (shared by many abilities)', 'Abilities (names, descriptions, special branches)'
for sec in (AB1, AB2):  # (icons and settings sit among the words in the source: keep only the words)
    drop(sec, lambda e: not re.match(r'^[A-Z].*[a-z]{3}', e['text']))
for e in by.get('Map and inventory', []):
    if e['text'].startswith('Empty '): e['text'] = 'Empty — ' + e['text'][6:]

ORDER = [
    ('Opening cutscene: captions', 'Shown along the bottom of the opening cutscene in Santa\'s study, one at a time; the story waits for Next after each.'),
    ('Opening: Santa lands in the snow', 'Shown when a new game starts, right after the cutscene.'),
    ('The first coal elf', 'After the lone coal elf on the claw-track trail is beaten.'),
    ('The vision in the ice (first visit to the cave door)', 'Captions of an animated scene, one at a time; the story waits for Next after each. As the creature screams each thing, that guardian climbs out of the torn paper and walks out of the cave. The last lines are back at the door, where Santa names Krampus.'),
    ('The cave door', 'Inspecting the door: first visit, with fewer than six keys, with all six keys, and after the game is won (then the shadow can be fought again).'),
    ('The six guardians', None),
    ('Guardian defeated / keys', 'Picking up a key starts this sequence, followed by that guardian\'s letter, Santa\'s reply and the reward (section 5).'),
    ('The finale: meeting Krampus', 'The first two lines play when Santa returns after falling in the fight; the rest are the captions of the animated first meeting.'),
    ("Peter's letter (exact text)", 'Read aloud by Santa during the ending. Taken word for word from your story.'),
    ("The finale: the binding, Peter's letter and the ending", 'After Krampus is bound: captions of an animated scene, one at a time; the story waits for Next after each. Lines without a name are narration.'),
    ('End screen', None),
    ('Part Two: what happened to Peter', 'An animated scene in the cave, when the player steps into the "Continue campaign" light.'),
    ('Part Two: the workshop', 'Said while the player packs four presents and harnesses the reindeer.'),
    ('Part Two: the sleigh ride', 'An animated scene, one caption at a time.'),
    ('Part Two: the valley', 'Landing, things to read along the roads, the first sight of the tree, and the cave under it.'),
    ('Part Two: the three brothers', 'For each: the name, what is said when he appears, and what Santa says when he falls.'),
    ('Part Two: the cave', 'Going down, things to read on the way, the doors between the three rooms, and the small door at the end.'),
    ('Part Two: the three in the cave', 'For each: the name, what is said when he appears, and what Santa says when he falls.'),
    ('Part Two: the small room and the kitchen', 'Things to look at in the child\'s room, and in the kitchen on the other side of its wall.'),
    ('Part Two: the boy on the bed', 'An animated scene, one caption at a time.'),
    ('Part Two: the ogress', 'What is said when the fight begins, and what the three heads (and whoever is in the sack) say to each other during it.'),
    ('Part Two: the end of the argument', 'An animated scene, as soon as she falls.'),
    ('Part Two: the way home', 'An animated scene, and the end of the story.'),
    ('Part Two: banners and prompts', None),
    ('Shop: trading with a friend', None),
    ('Place names', 'Shown as a banner when Santa enters each place, and on the map.'),
    ('Landmarks: what Santa reads or inspects', None),
    ('Signs, campfires and other things to read in the world', 'Signposts, fires and set pieces. A sign at each guardian arena shows the guardian\'s name followed by the second line.'),
    ('Knocking on doors (village huts)', 'Each hut door gives one of these, in turn.'),
    ('Knocking on doors (igloos)', None),
    ('Rune waystones', 'Each waystone shows one of these, in turn. The first line is what Santa sees; the second is what is carved.'),
    ('Noticeboards and carved posts', 'Noticeboards in Hollyberry Village, Pinecone Hollow, Lantern Row and Glimmer Mine; carved posts at Timberline Camp, Igloo Hamlet, Mirror Lake, the Fallen Giants and Bellhollow Chapel.'),
    ('Keepsakes along the roads', 'Small things dropped beside each road. Santa can look at them.'),
    ('Caches and presents', 'Breakable caches beside the guardian roads, and presents hidden in the woods.'),
    ("Peter's house", 'A dark house beside the road to the ice cave. Nothing here explains itself; it only makes sense after the ending.'),
    ('Secret places', "Four hidden places with no road or sign: Yeti's Hollow, the Snowmen's Garden, the First Sleigh and the Wishing Pond. Includes the two secret bosses (the Yeti and the Evil Snowman), their clue trails, and what Santa finds."),
    ('Creatures on the roads (names)', 'Not shown as text yet, but these are their names.'),
    ('Items', None),
    ('Difficulty levels', 'Esc > Difficulty, and the new character screen: each level\'s name and line, then the sliders of Custom.'),
    ('PvP: titles and kinds of match', 'PvP titles from lowest to highest, then the four kinds of match.'),
    ('PvP: the lobby and the matches', 'The PvP and Mini Games screen, the signs and doors of Merrymeet, and messages during matches.'),
    ('Mini games', 'Endless Waves, the Boss Challenge, the Sled Race and the Lamplighters: what is said during them, and at the end.'),
    ('Mini games: the gifts of Endless Waves', 'One of three is chosen after each wave.'),
    ('Weapons and armor: sets', 'What wearing several pieces of a set does.'),
    ('PvP: what the people of Merrymeet say', 'Villagers walking about the lobby.'),
    ('Weapons and armor', 'Rarity names, slot names, special effects, legendary abilities, then every item name in order: swords, wands, hats, robes, boots.'),
    ("Tinsel's trading post", 'The shop at the clearing. Prices are in cookies.'),
    ('Objectives (top of the screen)', None),
    ('Banners and prompts during play', 'Short messages. Interaction words shown in prompts: Rest, Read, Inspect, Knock, Admire.'),
    ('Resting at a fire', None),
    ('Ability menu messages', None),
    ('Heroes (character select)', 'The heroes on the character select screen, with what each one says, and how the locked ones unlock.'),
    (AB2, 'Every snowflake: name, description, then its own special branch (name and what it does).'),
    (AB1, 'The branches and forks that many abilities share: name, then what it does.'),
    ('Title screen, menus and on-screen labels', None),
    ('Map and inventory', None),
    ('Controls (Options screen)', None),
]
end = by.get("The finale: the binding, Peter's letter and the ending", [])
for i, e in enumerate(end):
    if e['text'].startswith('Santa unfolds the letter'):
        end.insert(i + 1, {'sec': '', 'line': 0, 'who': "Peter's letter", 'text': "(Peter's letter, exactly as in section 8, appears here while the memories of the bike, the catch and the bow drift past.)"})
        break
by['Rune waystones'] = by.pop('Rune waystone verses (one per stone, in order)', [])

E = html.escape
parts = []
for n, (sec, note) in enumerate(ORDER, 1):
    items = by.get(sec, [])
    if not items:
        continue
    parts.append(f'<section><h2><span class="num">{n}</span>{E(sec)}</h2>')
    if note:
        parts.append(f'<p class="note">{E(note)}</p>')
    if sec == 'The six guardians':
        labels = ['Guardian', 'When the fight begins', 'Santa, as it falls', 'The torn letter', 'Signed', "Santa's reply", 'Reward message']
        k = 0
        for g in range(0, len(items), 7):
            grp = items[g:g + 7]
            parts.append(f'<h3>{E(grp[0]["text"])}</h3><table>')
            for lab, e in zip(labels[1:], grp[1:]):
                k += 1
                parts.append(f'<tr><td class="id">{n}.{k}</td><td class="lab">{E(lab)}</td><td>{E(e["text"])}</td></tr>')
            parts.append('</table>')
    elif sec == 'Landmarks: what Santa reads or inspects':
        k = 0
        parts.append('<table>')
        for e in items:
            if e['text'] in names:
                parts.append(f'<tr><td></td><td colspan="2" class="sub">{E(e["text"])}</td></tr>')
                continue
            k += 1
            parts.append(f'<tr><td class="id">{n}.{k}</td><td colspan="2">{E(e["text"])}</td></tr>')
        parts.append('</table>')
    elif sec == "Peter's letter (exact text)":
        parts.append(f'<div class="letter">{E(items[0]["text"])}</div>')
    else:
        parts.append('<table>')
        for k, e in enumerate(items, 1):
            who = f'<td class="who">{E(e["who"])}</td>' if e['who'] else '<td class="who narr"></td>'
            parts.append(f'<tr><td class="id">{n}.{k}</td>{who}<td>{E(e["text"])}</td></tr>')
        parts.append('</table>')
    parts.append('</section>')

doc = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>Christmas Lost — Game Script</title>
<style>
@page {{ size: Letter; margin: 0.7in 0.75in; }}
body {{ font-family: Georgia, 'Times New Roman', serif; font-size: 10.5pt; color: #1b1b22; line-height: 1.45; }}
.cover {{ text-align: center; padding-top: 2.2in; page-break-after: always; }}
.cover h1 {{ font-size: 40pt; margin: 0; color: #8e2b2b; letter-spacing: 1px; }}
.cover .sub {{ font-size: 15pt; margin-top: 8pt; color: #2d4a73; }}
.cover .how {{ text-align: left; max-width: 5.2in; margin: 1.2in auto 0; font-size: 10.5pt; color: #333; border-top: 2px solid #8e2b2b; padding-top: 14pt; }}
h2 {{ font-size: 15pt; color: #8e2b2b; border-bottom: 1.5px solid #8e2b2b; padding-bottom: 3pt; margin: 22pt 0 6pt; page-break-after: avoid; }}
h2 .num {{ display: inline-block; min-width: 26pt; color: #2d4a73; }}
h3 {{ font-size: 12pt; margin: 14pt 0 4pt; color: #2d4a73; page-break-after: avoid; }}
.note {{ font-style: italic; color: #555; margin: 0 0 8pt; font-size: 9.5pt; }}
table {{ width: 100%; border-collapse: collapse; }}
tr {{ page-break-inside: avoid; }}
td {{ vertical-align: top; padding: 3.5pt 6pt 3.5pt 0; border-bottom: 0.5pt solid #e2e2ea; }}
td.id {{ width: 34pt; color: #8a8fa0; font-family: Consolas, monospace; font-size: 8.5pt; padding-top: 5pt; }}
td.who {{ width: 92pt; font-weight: bold; color: #2d4a73; }}
td.lab {{ width: 118pt; font-weight: bold; color: #555; font-size: 9.5pt; }}
td.sub {{ font-weight: bold; color: #2d4a73; padding-top: 9pt; border-bottom: none; }}
.letter {{ font-size: 13pt; font-style: italic; border: 1.5px solid #c9a676; background: #fbf5ea; padding: 14pt 18pt; margin: 6pt 0 4pt; }}
</style></head><body>
<div class="cover"><h1>Christmas Lost</h1><div class="sub">The complete game script — every line of text in the game</div>
<div class="sub" style="font-size:11pt;color:#666">Draft for editing · 22 December 2026</div>
<div class="how"><b>How to edit.</b> Every line has a number (for example <b>9.4</b>). Cross out, rewrite or add notes right on the page, or list changes as “9.4 → new text”. Lines are in story order first, then signs and places, then menus.<br><br>
<b>[…]</b> marks something the game fills in itself: a number, a key name or a place name.<br><br>
Peter’s letter (section 8) is your original wording and appears exactly as written.</div></div>
{''.join(parts)}
</body></html>'''
open(out_html, 'w', encoding='utf-8').write(doc)
print('sections', sum(1 for s, _ in ORDER if by.get(s)), 'lines', sum(len(by.get(s, [])) for s, _ in ORDER))
