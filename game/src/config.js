// Static definitions: regions, gear, enemies, quests. No behaviour lives here.

export const MAP_W = 36;
export const MAP_H = 24;

// The pass snakes through a 3x3 grid: region numbers are the walking order,
// grid cells are where each region sits on the minimap.
export const REGIONS = [
  { name: 'Trailhead Pines', gx: 0, gy: 0, theme: 'pine', tint: '#7fb069' },
  { name: 'Goat Ledge', gx: 1, gy: 0, theme: 'ledge', tint: '#d9c27a' },
  { name: 'Frozen Tarn', gx: 2, gy: 0, theme: 'ice', tint: '#9fd8e8' },
  { name: 'Bell Hollow', gx: 2, gy: 1, theme: 'hollow', tint: '#c3a6e8' },
  { name: 'Scree Throat', gx: 1, gy: 1, theme: 'scree', tint: '#e0a458' },
  { name: 'Mist Stair', gx: 0, gy: 1, theme: 'mist', tint: '#a8b8c8' },
  { name: 'Raven Roost', gx: 0, gy: 2, theme: 'roost', tint: '#8a93a6' },
  { name: 'Sunken Shrine', gx: 1, gy: 2, theme: 'shrine', tint: '#e8d28a' },
  { name: 'Summit Teeth', gx: 2, gy: 2, theme: 'summit', tint: '#f0f4f8' },
];

// Gear is found in walking order, each piece before the danger it answers.
// key = ability key, glyph = how it lies on the ground.
export const GEAR = {
  rope:     { name: 'Rope & Anchor', glyph: '&', key: '1', region: 0, short: 'anchor vs wind/charge',
              does: 'Anchor against wind and charges; pull a foe off a ledge' },
  lantern:  { name: 'Storm Lantern', glyph: '!', key: '2', region: 1, short: 'see mist, blind foes',
              does: 'See through mist; flash blinds wisps and wolves' },
  crampons: { name: 'Crampons', glyph: '=', key: null, region: 1, short: 'no slide on ice/scree',
              does: 'Walk ice and scree without sliding; kick for +1' },
  bell:     { name: 'Herd Bell', glyph: 'b', key: '3', region: 3, short: 'lure beasts, scatter crows',
              does: 'Lure beasts, scatter crows, crack a curse ward' },
  pick:     { name: 'Ice Pick', glyph: 'p', key: '4', region: 4, short: 'break boulders/ice',
              does: 'Break boulders and ice walls; heavy strike' },
  cloak:    { name: 'Pine Cloak', glyph: 'C', key: '5', region: 5, short: 'hide in pines, strike x2',
              does: 'Hide in pines: foes lose you, next strike x2' },
};

// Ordinary enemies. Each telegraphs one intent a turn ahead; the tactical
// read panel prices the counters, so an ordinary fight is a real choice.
export const ENEMIES = {
  goat:   { glyph: 'g', name: 'Crag Goat', hp: 6, dmg: 3, color: '#e8e0c8',
            habit: 'telegraphs a straight CHARGE along its row or column' },
  wolf:   { glyph: 'w', name: 'Pass Wolf', hp: 7, dmg: 3, color: '#b8c4d4',
            habit: 'STALKS, then bites harder with an ally beside you' },
  crow:   { glyph: 'c', name: 'Ration Crow', hp: 3, dmg: 1, color: '#5a6a8a',
            habit: 'dives to STEAL a ration, then flees for the pines' },
  wisp:   { glyph: 'o', name: 'Mist Wisp', hp: 4, dmg: 2, color: '#7fe8d8',
            habit: 'fires a BOLT in a line; pine and rock block it' },
  marmot: { glyph: 'm', name: 'Shield Marmot', hp: 9, dmg: 2, color: '#c89858',
            habit: 'GUARDS its tile and shoves you toward scree' },
  warden: { glyph: 'W', name: 'Return Warden', hp: 10, dmg: 4, color: '#f08a6a',
            habit: 'hunts you on the changed way back' },
  beast:  { glyph: 'B', name: 'The Pass Beast', hp: 16, dmg: 5, color: '#ff6a5a',
            habit: 'charges like a goat, but the bell turns it' },
};

export const QUESTS = {
  relic: { title: 'RECOVER THE RELIC', glyph: '*',
           goal: 'Take the Sun Relic (*) from Summit Teeth, then return to the Trailhead shrine (S).' },
  curse: { title: 'BREAK THE CURSE', glyph: 'X',
           goal: 'Ring the Herd Bell beside the Curse Ward (X) in Summit Teeth, then return to the shrine (S).' },
  beast: { title: 'DRIVE OUT THE BEAST', glyph: 'B',
           goal: 'Drive the Pass Beast (B) from Summit Teeth — wounds or three bell-rings — then return to the shrine (S).' },
};

export const TILE_LEGEND = [
  ['@', 'you'], ['#', 'mountain'], ['T', 'pine cover'], ['^', 'rock'],
  [':', 'scree (slides)'], ['=', 'ice (slides)'], ['~', 'floodwater'],
  ['>', 'way on'], ['<', 'way back'], ['?', 'true clue'], ['S', 'shrine'],
];
