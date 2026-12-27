// Crater Crashers: the three tracks, played in this order. To change one, move things here.
//   length  to the flag. About 60 seconds for a normal driver
//   road    [how far, what's in the five lanes from the top]: O a crater, c a cow, . nothing
//   boxes   a row of item boxes across all lanes, this far
//   herd    crosses once, when the leader is `near` away: `cows` of them come in from one
//           side, walk over the first `lanes` lanes and back. The TV warns `warn` ms early
//   shower  between from and to: `rings` meteors at once, every so many ms, for everybody
export const TRACKS = [
  {
    id: 'flats', name: 'Crater Flats', length: 25_000, boxes: [5_000, 12_000, 19_000],
    road: [
      [1500, '.O..O'], [2350, '..OO.'], [3070, 'O...O'], [3770, '.O...'], [4640, '...OO'], [5310, '..O..'],
      [5980, 'O....'], [6690, '.O...'], [7590, '....O'], [8280, '..OO.'], [9010, 'OO...'], [9870, '....O'],
      [10520, '..OO.'], [11360, '.O...'], [12830, 'O....'], [13690, '...O.'], [14350, '..O..'], [15210, '.O..O'],
      [15950, 'O..O.'], [16600, '..O.O'], [17380, '.O...'], [18260, '..O..'], [19700, '...O.'], [20540, 'O....'],
      [21320, '....O'], [22140, '.OO..'], [22930, '...O.'], [23760, '....O'],
    ],
    herd: null, shower: null,
  },
  {
    id: 'cows', name: 'Cow Country', length: 24_500, boxes: [4_900, 11_800, 18_600],
    road: [
      [1500, 'Oc.c.'], [2210, '....O'], [2860, '..O..'], [3430, '.O.OO'], [3960, 'O....'], [4490, '..Oc.'],
      [5550, '....c'], [6220, 'cO.O.'], [6890, '..O.O'], [7450, '...O.'], [7950, 'OOO..'], [8620, '...cO'],
      [9270, 'OOc..'], [9920, '.O.cO'], [10560, 'c.O..'], [11300, '.O.O.'], [12540, '....O'], [13110, 'c....'],
      [14740, 'O...O'], [15310, '..c..'], [15830, '...O.'], [16430, 'O....'], [17060, '....c'], [17820, '.Oc..'],
      [19060, 'O..O.'], [19560, '.cc.c'], [20070, 'O..O.'], [20650, '.c...'], [21160, '..cOc'], [21910, 'OO..c'],
      [22500, 'c.Oc.'], [23140, '.c..O'],
    ],
    herd: { at: 13_700, near: 1_600, warn: 2_000, cows: 5, apart: 60, after: 300, lanes: 3, walk: 700 }, // walk: ms a lane
    shower: null,
  },
  {
    id: 'dark', name: 'The Dark Side', length: 24_500, boxes: [4_900, 11_800, 18_600],
    road: [
      [1500, '...O.'], [2150, '.OO..'], [2710, '....O'], [3300, 'O.OO.'], [3870, '.OO.O'], [4540, 'O..O.'],
      [5820, '.OO.O'], [6300, 'O....'], [6890, '.OOO.'], [7530, 'O.O.O'], [8150, '.O.O.'], [8670, 'O.O.O'],
      [9220, '.O.O.'], [9700, '....O'], [10320, '..OO.'], [10790, 'OO...'], [11360, '...O.'], [12540, 'O.O.O'],
      [13000, '.O.O.'], [13720, 'O....'], [14540, '....O'], [15330, '..OO.'], [16090, 'OO...'], [16960, '....O'],
      [17850, 'O.OO.'], [19520, '.O.OO'], [20190, 'O.O..'], [20800, '.O.OO'], [21370, 'O.OO.'], [21830, '....O'],
      [22390, '.O...'], [22910, '...O.'], [23580, '..O..'],
    ],
    herd: null,
    shower: { from: 12_800, to: 17_800, rings: 3, every: 2_200, warn: 1_500, wide: 110, near: 150 },
  },
];

// What's on the road at the start: [{ x, lane }].
export const onRoad = (track, what) => track.road.flatMap(([x, lanes]) => [...lanes].flatMap((c, lane) => (c === what ? [{ x, lane }] : [])));
