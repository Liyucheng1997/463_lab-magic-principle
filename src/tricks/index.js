import cups from './cups.js';
import coin from './coin.js';
import cards from './cards.js';
import rope from './rope.js';
import silk from './silk.js';
import rings from './rings.js';
import hat from './hat.js';
import saw from './saw.js';
import zigzag from './zigzag.js';
import levitate from './levitate.js';
import sphinx from './sphinx.js';
import pepper from './pepper.js';
import statue from './statue.js';

export const GROUPS = [
  { id: 'close', name: '近景手法' },
  { id: 'parlor', name: '舞台经典' },
  { id: 'grand', name: '大型幻术' },
  { id: 'optic', name: '光学与视角' },
];
export const TRICKS = [cups, coin, cards, silk, rope, rings, hat, saw, zigzag, levitate, sphinx, pepper, statue];
