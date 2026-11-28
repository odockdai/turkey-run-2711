// config.js — every tunable of Turkey Run in one place.
export const LANES = [-3.2, 0, 3.2];       // x position of each lane
export const FIELD = {
  laneWidth: 3.2,
  length: 800,                              // meters from start to the forest gate
  gateZ: -800,
};
export const TURKEY = {
  laneSpeed: 12,       // lateral m/s while switching lanes
  jumpTime: 0.62,      // seconds airborne
  jumpHeight: 2.1,
  radius: 0.55,        // collision half-extent
};
export const RUN = {
  startSpeed: 9,
  maxSpeed: 17,
  accel: 0.05,         // m/s gained per second
  cornSpeedBonus: 0.35,
};
export const FARMER = {
  gapStart: 26,        // meters behind at the start
  gapMax: 40,
  catchAt: 0,
  chaseRate: 0.35,     // gap shrinks this fast per second (slowly, always looming)
  stumbleCost: 7,      // meters of gap lost per hit
  cornRelief: 0.15,    // gap gained per corn
};
export const SPAWN = {
  spacing: 14,         // average meters between obstacle rows
  cornChance: 0.55,
};
export const STEP = 1 / 60;
