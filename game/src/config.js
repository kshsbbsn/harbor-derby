// Harbor Derby — tuning, team definitions and colours.
// One job: every number and name the rest of the game reads, in one place.

export const PITCH = {
  width: 1040,          // world units, touchline to touchline
  height: 640,          // goal line to goal line
  goalWidth: 176,       // mouth width
  goalDepth: 44,        // how deep the net sticks out
  margin: 70,           // crowd stands start this far outside the lines
};

export const MATCH = {
  halfLengthSec: 75,    // real seconds per half; clock maps 0..90 game-minutes
  halves: 2,
  kickoffCountdownSec: 1.2,
  goalCelebrateSec: 3.0,
  playersPerTeam: 5,
};

export const TEAMS = [
  {
    id: 'foxes',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#e8491d',
    shorts: '#ffffff',
    socks: '#e8491d',
    trim: '#ffd23f',
    kitText: '#ffffff',
  },
  {
    id: 'sharks',
    name: 'Tide Sharks',
    short: 'SHK',
    shirt: '#0e7c86',
    shorts: '#0b2a3a',
    socks: '#0e7c86',
    trim: '#7fe3f0',
    kitText: '#ffffff',
  },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 235,       // world units per second
  sprintSpeed: 315,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26,     // per second while sprinting
  staminaRegen: 13,    // per second while not sprinting
  tiredBelow: 25,       // below this, sprint is refused and speed dips
  tiredSpeed: 0.82,
  controlRadius: 26,    // how close the ball must be to take control
  kickCooldownSec: 0.35,
};

export const BALL = {
  radius: 8,
  friction: 0.9,        // per second, ground roll
  airFriction: 0.35,
  maxSpeed: 900,
  passSpeed: 520,
  shootSpeed: 780,
  chipSpeed: 620,       // lofted shot: rises, then drops
  gravity: 1500,        // pulls the ball's height back down
  trapSpeed: 130,       // below this a nearby player traps the ball
  bounce: 0.55,         // post / wall bounce kept
};

export const AI = {
  pressRadius: 260,     // opponents inside this chase the carrier
  supportSpread: 150,   // how far teammates fan out from the ball
  keeperLine: 26,       // goalkeeper stands this far off the goal line
  keeperReact: 0.45,    // seconds before the keeper commits to a shot
  passLead: 0.9,        // pass aims ahead of a moving receiver
  shotRange: 330,       // AI shoots inside this range
  tackleRadius: 24,     // a defender this close steals the ball
  tackleCooldownSec: 0.9,
};

export const CROWD = {
  rows: 5,
  cols: 64,
  excitement: 1.0,
};

export const COLORS = {
  grassA: '#2f9e44',
  grassB: '#2b8f3e',
  line: 'rgba(255,255,255,0.92)',
  stand: '#1c2733',
  standRoof: '#22303e',
  board: '#101820',
  boardText: '#f5f7fa',
  accent: '#ffd23f',
  banner: '#ffd23f',
};
