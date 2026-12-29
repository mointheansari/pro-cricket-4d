const LINES = {
  SIX: [
    'OUT OF THE PARK! Launched high into the second tier!',
    'WHAT A MONSTER HIT! The crowd is absolutely erupting!',
    'PURE TIMING! Sails effortlessly over the boundary rope for SIX!',
    'HELICOPTER POWER! That ball nearly left the stadium!',
  ],
  FOUR: [
    'CRACKING shot! Races across the turf for FOUR!',
    'Sublime timing! Threaded right through the gap for a boundary!',
    'Exquisite strokeplay — not a fielder even moved!',
    'Pulled away with authority! Four more on the board!',
  ],
  WICKET_BOWLED: [
    'TIMBER! Shattered the stumps — absolute beauty!',
    'CLEAN BOWLED! Stumps and LED bails flying everywhere!',
    'Unplayable delivery! Right through the gate!',
  ],
  WICKET_CAUGHT: [
    'IN THE AIR… AND TAKEN! Brilliant sharp catch!',
    'WHAT A GRAB! The fielding side goes wild!',
    'Straight down the throat of the fielder — huge wicket!',
  ],
  WICKET_LBW: [
    'HOWZAT! Plumb in front — Hawk-Eye confirms THREE REDS!',
    'Trapped right on the crease! Umpire raises the finger!',
  ],
  DOT: [
    'Solid defence, watching it carefully right onto the bat.',
    'Beat the outside edge! Ooh, close call there!',
    'Good tight line — pressure building on the batters.',
  ],
  RUNS: [
    'Quick single taken! Smart rotation of strike.',
    'Driven into the outfield, good running between the wickets!',
    'Crisp placement for runs, keeping the scoreboard ticking.',
  ],
  WIDE: [
    'Strays down leg — Wide ball called by the umpire.',
    'Too far outside off, free extra run.',
  ],
  RAIN: [
    'Drizzle getting heavier! Ground staff standing by with covers.',
    'Atmospheric swing conditions as light rain sweeps across the arena.',
  ],
};

export function pickCommentary(key, context = {}) {
  const pool = LINES[key] || LINES.DOT;
  const line = pool[Math.floor(Math.random() * pool.length)];
  if (context.shotName && (key === 'FOUR' || key === 'SIX')) {
    return `${context.shotName}! ${line}`;
  }
  return line;
}
