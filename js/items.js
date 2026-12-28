// Items Santa carries. Each entry: name, description, icon art, and what using it does.
// Weapons and armor will join this list later (they'll use the 'weapon' and 'armor' slots).
import { sfx } from './audio.js';
import { throwGift, giftIcon } from './gifts.js';

// a small glass bottle of glowing red cordial, corked
function potionArt() {
  const c = document.createElement('canvas');
  c.width = 12; c.height = 16;
  const g = c.getContext('2d');
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  px(4, 0, 4, 3, '#1a1218'); px(5, 0, 2, 2, '#9a6a3a'); // cork
  px(4, 3, 4, 2, '#1a1218'); px(5, 3, 2, 2, '#b9d6ea'); // neck
  px(1, 5, 10, 11, '#1a1218'); px(0, 7, 12, 7, '#1a1218'); // outline
  px(2, 6, 8, 9, '#b9d6ea'); px(1, 8, 10, 5, '#b9d6ea'); // glass
  px(2, 9, 8, 6, '#d8433b'); px(1, 9, 10, 4, '#d8433b'); // cordial
  px(2, 9, 8, 1, '#ff8a7a'); px(3, 12, 6, 2, '#a52a2a');
  px(3, 6, 1, 3, '#ffffff'); px(2, 10, 1, 2, '#ffd0c8'); // shine
  return c;
}

export const ITEMS = {
  potion: {
    name: 'Healing Potion',
    desc: "A warm cordial from Mrs. Claus' kitchen. Restores 40% of Santa's health. Fallen guardians leave three behind.",
    kind: 'consumable',
    art: null,
    use(player, combat) {
      if (player.hp >= player.maxHp) return 'Santa is already at full health';
      const heal = Math.round(Math.min(player.maxHp - player.hp, player.maxHp * 0.4 * (1 + (player.pas ? player.pas('potion') : 0))));
      player.hp += heal;
      player.castT = 0.3;
      player.sqx = 0.85; player.sqy = 1.15;
      combat.number(player.x, player.y - 44, heal, '#7dff9a');
      combat.burst(player.x, player.y - 16, ['#7dff9a', '#ffffff', '#ff8a7a'], 18, 60, -30, 0.8);
      sfx('drink');
      return null;
    },
  },
  gift: {
    name: 'Wrapped Weapon',
    desc: 'A present from the top shelf of the workshop. Throw it, and stand well back. Resting at any fire in the valley, or under it, fills the sack again.',
    kind: 'consumable',
    art: null,
    use: (player, combat, aim, ang) => throwGift(player, combat, aim, ang),
  },
};

export function buildItemArt() {
  ITEMS.potion.art = potionArt();
  ITEMS.gift.art = giftIcon();
  return { potion: ITEMS.potion.art, gift: ITEMS.gift.art };
}
export const START_INVENTORY = () => ({ potion: 3 });
