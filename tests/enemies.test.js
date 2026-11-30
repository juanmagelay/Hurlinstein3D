const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("./load-scripts.js");

// An all-air world so any neighbour is a valid patrol step. The world random always
// picks the first neighbour (+X) to keep the patrol deterministic. The player
// stays 32 cells away, past the 24 cell sight distance, so patrol tests never
// trigger the chase state, but inside the active area of D-23 (chunk (0, 2)).
const getGlobal = loadScripts();
getGlobal("getCell = function (x, y) { return 0; }");
getGlobal("gameRandom = function () { return 0; }");
// D-54: the load-time spawn generates chunk (0, 0) with its rooms; these
// tests model a corridor world, so no enemy may find a room route
getGlobal("roomsByChunk.clear()");
const updateEnemies = getGlobal("updateEnemies");
const startPatrol = getGlobal("startPatrol");
const hasLineOfSight = getGlobal("hasLineOfSight");
const enemiesByChunk = getGlobal("enemiesByChunk");
const enemiesByCell = getGlobal("enemiesByCell");
const getChunkKey = getGlobal("getChunkKey");
const getEnemiesAtCell = getGlobal("getEnemiesAtCell");
const registerEnemyAtCell = getGlobal("registerEnemyAtCell");
const enemyIdleTicks = getGlobal("enemyIdleTicks");
const enemyLoseSightTicks = getGlobal("enemyLoseSightTicks");
const ticksPerSecond = getGlobal("ticksPerSecond");
const gameSettings = getGlobal("gameSettings");
const farPlayer = { posX: 5.5, posY: 37.5 };

function resetWorld() {
  enemiesByChunk.clear();
  enemiesByCell.clear();
}

function addEnemy() {
  const enemy = {
    id: 1,
    posX: 5.5,
    posY: 5.5,
    cellX: 5,
    cellY: 5,
    chunkX: 0,
    chunkY: 0,
    width: 0.3,
    height: 0.6,
    state: "idle",
    stateTime: 0,
  };
  enemiesByChunk.set(getChunkKey(0, 0), [enemy]);
  registerEnemyAtCell(enemy);
  return enemy;
}

test("an idle enemy starts patrolling after two seconds", () => {
  resetWorld();
  const enemy = addEnemy();

  updateEnemies(farPlayer, enemyIdleTicks - 1);
  assert.equal(enemy.state, "idle");

  updateEnemies(farPlayer, 1);
  assert.equal(enemy.state, "patrol");
  assert.equal(enemy.patrolRoute[1].x, 6.5);
  assert.equal(enemy.patrolRoute[1].y, 5.5);
});

test("patrolling covers one cell per second and keeps the registry in sync", () => {
  resetWorld();
  const enemy = addEnemy();
  startPatrol(enemy);

  updateEnemies(farPlayer, ticksPerSecond / 2);

  assert.equal(enemy.posX, 6);
  assert.equal(enemy.cellX, 6);
  assert.ok(getEnemiesAtCell(6, 5).includes(enemy));
  assert.equal(getEnemiesAtCell(5, 5).includes(enemy), false);
});

test("patrol oscillates between the two route cells", () => {
  resetWorld();
  const enemy = addEnemy();
  startPatrol(enemy);

  updateEnemies(farPlayer, ticksPerSecond);
  assert.equal(enemy.posX, 6.5);
  assert.equal(enemy.patrolTargetIndex, 0);

  updateEnemies(farPlayer, ticksPerSecond);
  assert.equal(enemy.posX, 5.5);
  assert.equal(enemy.patrolTargetIndex, 1);
});

test("D-30c: patrol choices repeat for the same world seed", () => {
  const firstWorld = loadScripts();
  firstWorld("getCell = function () { return 0; }");
  firstWorld("gameRandom = createRandom(9876)");
  firstWorld("roomsByChunk.clear()");
  firstWorld("globalThis.patrolTestEnemy = { posX: 5.5, posY: 5.5, cellX: 5, cellY: 5, state: 'idle', stateTime: 0 }");
  firstWorld("enemiesByChunk.set(getChunkKey(0, 0), [patrolTestEnemy])");
  firstWorld("updateEnemies")({ posX: 5.5, posY: 37.5 }, firstWorld("enemyIdleTicks"));
  const firstChoice = firstWorld("enemiesByChunk.get(getChunkKey(0, 0))[0].patrolRoute[1]");

  const secondWorld = loadScripts();
  secondWorld("getCell = function () { return 0; }");
  secondWorld("gameRandom = createRandom(9876)");
  secondWorld("roomsByChunk.clear()");
  secondWorld("globalThis.patrolTestEnemy = { posX: 5.5, posY: 5.5, cellX: 5, cellY: 5, state: 'idle', stateTime: 0 }");
  secondWorld("enemiesByChunk.set(getChunkKey(0, 0), [patrolTestEnemy])");
  secondWorld("updateEnemies")({ posX: 5.5, posY: 37.5 }, secondWorld("enemyIdleTicks"));
  assert.deepEqual(
    JSON.parse(JSON.stringify(firstChoice)),
    JSON.parse(JSON.stringify(secondWorld("enemiesByChunk.get(getChunkKey(0, 0))[0].patrolRoute[1]")))
  );
});

// A single air cell surrounded by walls: the enemy has nowhere to patrol.
const walledGlobal = loadScripts();
walledGlobal("getCell = function (x, y) { return (x === 5 && y === 5) ? 0 : 1; }");
walledGlobal("gameRandom = function () { return 0; }");
walledGlobal("roomsByChunk.clear()");
const walledUpdateEnemies = walledGlobal("updateEnemies");
const walledChunks = walledGlobal("enemiesByChunk");
const walledChunkKey = walledGlobal("getChunkKey");
const walledIdleTicks = walledGlobal("enemyIdleTicks");

test("an enemy with no open neighbour stays idle", () => {
  const enemy = {
    id: 2,
    posX: 5.5,
    posY: 5.5,
    cellX: 5,
    cellY: 5,
    chunkX: 0,
    chunkY: 0,
    width: 0.3,
    height: 0.6,
    state: "idle",
    stateTime: 0,
  };
  walledChunks.set(walledChunkKey(0, 0), [enemy]);

  walledUpdateEnemies(farPlayer, walledIdleTicks);

  assert.equal(enemy.state, "idle");
});

// A world with a wall column at x = 7 that can be switched on: it blocks
// every east-west line of sight and leaves no detour, to test both sight
// loss and closed routes. D-58 keeps the single cell out of it: a lone wall
// has a way around and the navigation would take it.
const losGlobal = loadScripts();
losGlobal("wallOn = false");
losGlobal("getCell = function (x, y) { return wallOn && x === 7 ? 1 : 0; }");
losGlobal("gameRandom = function () { return 0; }");
losGlobal("roomsByChunk.clear()");
const losUpdateEnemies = losGlobal("updateEnemies");
const losChunks = losGlobal("enemiesByChunk");
const losChunkKey = losGlobal("getChunkKey");
const losHasLineOfSight = losGlobal("hasLineOfSight");
const losSetWall = (value) => losGlobal(`wallOn = ${value}`);
const chasePlayer = { posX: 10.5, posY: 5.5 };
const losInvestigateTicks = losGlobal("enemyInvestigateTicks");
const losInvestigateStuckTicks = losGlobal("enemyInvestigateStuckTicks");
const losInvestigateStopDistance = losGlobal("enemyInvestigateStopDistance");
const losAlertEnemiesToShot = losGlobal("alertEnemiesToShot");
const losCells = losGlobal("enemiesByCell");

// D-53: the investigate tests consult the per-cell registry, so each one starts
// with both lists empty; a registered enemy of an earlier test would block
// every move like a real body
function resetLosWorld() {
  losChunks.clear();
  losCells.clear();
}

function addLosEnemy() {
  const enemy = {
    id: 3,
    posX: 5.5,
    posY: 5.5,
    cellX: 5,
    cellY: 5,
    chunkX: 0,
    chunkY: 0,
    width: 0.3,
    height: 0.6,
    state: "idle",
    stateTime: 0,
  };
  losChunks.set(losChunkKey(0, 0), [enemy]);
  return enemy;
}

// D-55: an enemy at an arbitrary cell of the los world, for hearing range tests
function addLosEnemyAt(cellX, cellY) {
  const enemy = {
    id: 7,
    posX: cellX + 0.5,
    posY: cellY + 0.5,
    cellX,
    cellY,
    chunkX: Math.floor(cellX / 16),
    chunkY: Math.floor(cellY / 16),
    width: 0.3,
    height: 0.6,
    state: "idle",
    stateTime: 0,
  };
  const key = losChunkKey(enemy.chunkX, enemy.chunkY);
  const list = losChunks.get(key) || [];
  list.push(enemy);
  losChunks.set(key, list);
  return enemy;
}

test("a clear close player is seen and lost by the wall check", () => {
  const enemy = { posX: 5.5, posY: 5.5 };

  losSetWall(false);
  assert.equal(losHasLineOfSight(enemy, chasePlayer), true);

  losSetWall(true);
  assert.equal(losHasLineOfSight(enemy, chasePlayer), false);
});

test("an enemy in patrol starts chasing a player it can see", () => {
  losChunks.clear();
  const enemy = addLosEnemy();
  enemy.state = "patrol";
  enemy.patrolRoute = [{ x: 5.5, y: 5.5 }, { x: 6.5, y: 5.5 }];
  enemy.patrolTargetIndex = 1;
  losSetWall(false);

  losUpdateEnemies(chasePlayer, 1);
  assert.equal(enemy.state, "chase");
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: chasePlayer.posX, y: chasePlayer.posY },
  );

  // 2 cells per second: half a second covers one cell.
  losUpdateEnemies(chasePlayer, ticksPerSecond / 2);
  assert.equal(enemy.posX, 6.5);
});

test("D-52 updates the remembered point each time a chasing enemy sees the player", () => {
  losChunks.clear();
  const enemy = addLosEnemy();
  enemy.state = "chase";
  losSetWall(false);
  const player = { posX: 10.5, posY: 5.5 };

  losUpdateEnemies(player, 1);
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: 10.5, y: 5.5 },
  );

  player.posX = 11.5;
  player.posY = 6.25;
  losUpdateEnemies(player, 1);
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: 11.5, y: 6.25 },
  );
});

test("D-53 losing sight for a full second starts the investigation", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "chase";
  enemy.stateTime = 0;
  enemy.lastSeenPosition = { x: 9.25, y: 4.75 };
  losSetWall(true);

  losUpdateEnemies(chasePlayer, enemyLoseSightTicks - 1);
  assert.equal(enemy.state, "chase");
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: 9.25, y: 4.75 },
  );

  losUpdateEnemies(chasePlayer, 1);
  assert.equal(enemy.state, "investigate");
  assert.equal(enemy.investigateStuckTime, 0);
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: 9.25, y: 4.75 },
  );
});

test("D-53 an enemy with no remembered spot returns to patrol when sight is lost", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "chase";
  enemy.stateTime = 0;
  losSetWall(true);

  losUpdateEnemies(chasePlayer, enemyLoseSightTicks);

  assert.equal(enemy.state, "patrol");
});

test("D-53 an investigating enemy walks to the remembered spot and returns to patrol", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "investigate";
  enemy.stateTime = 0;
  enemy.investigateStuckTime = 0;
  enemy.lastSeenPosition = { x: 6.5, y: 5.5 };
  losSetWall(true);

  losUpdateEnemies(chasePlayer, ticksPerSecond / 2);
  assert.equal(enemy.state, "investigate");

  losUpdateEnemies(chasePlayer, 1);
  assert.equal(enemy.state, "patrol");
  assert.ok(Math.hypot(enemy.posX - 6.5, enemy.posY - 5.5) <= losInvestigateStopDistance + 1e-9);
});

test("D-53 an investigating enemy that sees the player again goes back to chase", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "investigate";
  enemy.stateTime = 0;
  enemy.investigateStuckTime = 0;
  enemy.lastSeenPosition = { x: 6.5, y: 5.5 };
  losSetWall(true);

  losUpdateEnemies(chasePlayer, 10);
  assert.equal(enemy.state, "investigate");

  losSetWall(false);
  losUpdateEnemies(chasePlayer, 1);
  assert.equal(enemy.state, "chase");
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: chasePlayer.posX, y: chasePlayer.posY },
  );
});

test("D-53 an investigating enemy gives up when the search time runs out", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "investigate";
  enemy.stateTime = 0;
  enemy.investigateStuckTime = 0;
  enemy.lastSeenPosition = { x: 20.5, y: 5.5 };
  losSetWall(false);
  const away = { posX: 5.5, posY: 37.5 };

  // The spot is 15 cells away, so the 5 seconds run out before it arrives
  losUpdateEnemies(away, losInvestigateTicks);

  assert.equal(enemy.state, "patrol");
  assert.ok(enemy.posX > 5.5, "the enemy never moved");
  assert.ok(enemy.posX < 20.5 - losInvestigateStopDistance, "the enemy arrived anyway");
});

test("D-53 a blocked route ends the investigation instead of pushing into the wall", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "investigate";
  enemy.stateTime = 0;
  enemy.investigateStuckTime = 0;
  enemy.lastSeenPosition = { x: 10.5, y: 5.5 };
  losSetWall(true);

  let ticks = 0;
  while (enemy.state === "investigate" && ticks < 200) {
    losUpdateEnemies(chasePlayer, 1);
    ticks += 1;
  }

  assert.equal(enemy.state, "patrol");
  assert.ok(ticks > losInvestigateStuckTicks, "the enemy gave up without trying");
  assert.ok(enemy.posX < 7, "the enemy crossed into the wall cell");
});

test("D-53 after the search the enemy returns to the route it patrolled before", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "investigate";
  enemy.stateTime = 0;
  enemy.investigateStuckTime = 0;
  // The route it walked before the chase, west of the search spot
  enemy.patrolRoute = [{ x: 2.5, y: 5.5 }, { x: 3.5, y: 5.5 }];
  enemy.patrolTargetIndex = 1;
  enemy.lastSeenPosition = { x: 6.5, y: 5.5 };
  losSetWall(true);

  losUpdateEnemies(chasePlayer, ticksPerSecond / 2);
  losUpdateEnemies(chasePlayer, 1);
  assert.equal(enemy.state, "patrol");
  assert.deepEqual(JSON.parse(JSON.stringify(enemy.patrolRoute)), [
    { x: 2.5, y: 5.5 },
    { x: 3.5, y: 5.5 },
  ]);

  // It walks back west instead of pacing the search spot
  losUpdateEnemies(chasePlayer, 30);
  assert.ok(enemy.posX < 6.5, "the enemy kept pacing the search spot");
});

test("D-53 a patrol blocked on the way back re-routes around the wall", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "patrol";
  enemy.stateTime = 0;
  enemy.patrolStuckTime = 0;
  // Its route lies beyond the wall at (7, 5)
  enemy.patrolRoute = [{ x: 2.5, y: 5.5 }, { x: 10.5, y: 5.5 }];
  enemy.patrolTargetIndex = 1;
  losSetWall(true);

  let ticks = 0;
  while (enemy.patrolRoute[1].x === 10.5 && ticks < 200) {
    losUpdateEnemies(chasePlayer, 1);
    ticks += 1;
  }

  assert.equal(enemy.state, "patrol");
  assert.deepEqual(JSON.parse(JSON.stringify(enemy.patrolRoute[1])), { x: 5.5, y: 5.5 });
  assert.ok(enemy.posX < 7, "the enemy crossed into the wall cell");
});

test("D-55 a shot is heard through walls within ten cells", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  losSetWall(true);

  assert.equal(losHasLineOfSight(enemy, chasePlayer), false);
  losAlertEnemiesToShot(chasePlayer);

  assert.equal(enemy.state, "investigate");
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: chasePlayer.posX, y: chasePlayer.posY },
  );
});

test("D-55 an enemy beyond the hearing range is not alerted", () => {
  resetLosWorld();
  const near = addLosEnemy();
  const far = addLosEnemyAt(22, 5);
  losSetWall(false);

  losAlertEnemiesToShot(chasePlayer);

  assert.equal(near.state, "investigate");
  assert.equal(far.state, "idle");
  assert.equal(far.lastSeenPosition, undefined);
});

test("D-55 a shot does not re-alert an enemy already chasing", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  enemy.state = "chase";
  enemy.stateTime = 30;
  enemy.lastSeenPosition = { x: 9.25, y: 4.75 };
  losSetWall(true);

  losAlertEnemiesToShot(chasePlayer);

  assert.equal(enemy.state, "chase");
  assert.equal(enemy.stateTime, 30);
  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: 9.25, y: 4.75 },
  );
});

test("D-55 a repeat shot re-targets the search to the newest origin", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  losSetWall(true);
  const shooter = { posX: 10.5, posY: 5.5 };

  losAlertEnemiesToShot(shooter);
  assert.equal(enemy.state, "investigate");
  enemy.stateTime = 200;

  shooter.posX = 4.5;
  shooter.posY = 9.5;
  losAlertEnemiesToShot(shooter);

  assert.deepEqual(
    JSON.parse(JSON.stringify(enemy.lastSeenPosition)),
    { x: 4.5, y: 9.5 },
  );
  assert.equal(enemy.stateTime, 0);
  assert.equal(enemy.investigateStuckTime, 0);
});

test("D-55 the dry click and the reload never alert, the real shot does", () => {
  resetLosWorld();
  const enemy = addLosEnemy();
  losSetWall(true);
  const shooter = { posX: 10.5, posY: 5.5, ammo: 0, reloading: false, shotCooldown: 0 };
  const tryFire = losGlobal("tryFire");

  assert.equal(tryFire(shooter), false);
  assert.equal(enemy.state, "idle");

  shooter.reloading = true;
  assert.equal(tryFire(shooter), false);
  assert.equal(enemy.state, "idle");

  shooter.reloading = false;
  shooter.ammo = 6;
  assert.equal(tryFire(shooter), true);
  assert.equal(shooter.ammo, 5);
  assert.equal(enemy.state, "investigate");
});

test("D-57 an enemy that sees the player warns its neighbours through walls", () => {
  resetLosWorld();
  const shouter = addLosEnemyAt(8, 5);
  shouter.state = "patrol";
  shouter.patrolRoute = [{ x: 8.5, y: 5.5 }, { x: 9.5, y: 5.5 }];
  shouter.patrolTargetIndex = 1;
  const neighbour = addLosEnemyAt(5, 5);
  losSetWall(true);

  losUpdateEnemies(chasePlayer, 1);

  assert.equal(shouter.state, "chase");
  assert.equal(neighbour.state, "investigate");
  assert.deepEqual(
    JSON.parse(JSON.stringify(neighbour.lastSeenPosition)),
    { x: chasePlayer.posX, y: chasePlayer.posY },
  );
});

test("D-57 an investigating enemy that re-sees the player shouts too", () => {
  resetLosWorld();
  const spotter = addLosEnemyAt(8, 5);
  spotter.state = "investigate";
  spotter.stateTime = 0;
  spotter.investigateStuckTime = 0;
  spotter.lastSeenPosition = { x: 9.5, y: 5.5 };
  const neighbour = addLosEnemyAt(5, 5);
  losSetWall(true);

  losUpdateEnemies(chasePlayer, 1);

  assert.equal(spotter.state, "chase");
  assert.equal(neighbour.state, "investigate");
  assert.deepEqual(
    JSON.parse(JSON.stringify(neighbour.lastSeenPosition)),
    { x: chasePlayer.posX, y: chasePlayer.posY },
  );
});

test("D-57 the shout reaches eight cells across a chunk border and never bounces", () => {
  resetLosWorld();
  const farPlayer = { posX: 26.5, posY: 5.5 };
  // The shouter sees the far player; two enemies wait west of the chunk
  // border at cell 0, one exactly at shout range and one past it
  const shouter = addLosEnemyAt(3, 5);
  shouter.state = "patrol";
  shouter.patrolRoute = [{ x: 3.5, y: 5.5 }, { x: 4.5, y: 5.5 }];
  shouter.patrolTargetIndex = 1;
  const withinReach = addLosEnemyAt(-5, 5);
  const tooFar = addLosEnemyAt(-6, 5);
  losSetWall(false);

  losUpdateEnemies(farPlayer, 1);

  assert.equal(shouter.state, "chase");
  assert.equal(withinReach.state, "investigate");
  assert.deepEqual(
    JSON.parse(JSON.stringify(withinReach.lastSeenPosition)),
    { x: farPlayer.posX, y: farPlayer.posY },
  );
  assert.equal(tooFar.state, "idle");
  assert.equal(tooFar.lastSeenPosition, undefined);
});

test("D-57 a chasing neighbour ignores the shout", () => {
  resetLosWorld();
  const shouter = addLosEnemyAt(8, 5);
  shouter.state = "patrol";
  shouter.patrolRoute = [{ x: 8.5, y: 5.5 }, { x: 9.5, y: 5.5 }];
  shouter.patrolTargetIndex = 1;
  const chaser = addLosEnemyAt(5, 5);
  chaser.state = "chase";
  chaser.stateTime = 30;
  chaser.lastSeenPosition = { x: 9.25, y: 4.75 };
  losSetWall(true);

  losUpdateEnemies(chasePlayer, 1);

  assert.equal(shouter.state, "chase");
  assert.equal(chaser.state, "chase");
  assert.deepEqual(
    JSON.parse(JSON.stringify(chaser.lastSeenPosition)),
    { x: 9.25, y: 4.75 },
  );
});

test("D-57 an investigating neighbour re-targets to the newest sighting", () => {
  resetLosWorld();
  const shouter = addLosEnemyAt(8, 5);
  shouter.state = "patrol";
  shouter.patrolRoute = [{ x: 8.5, y: 5.5 }, { x: 9.5, y: 5.5 }];
  shouter.patrolTargetIndex = 1;
  const searcher = addLosEnemyAt(5, 5);
  searcher.state = "investigate";
  searcher.stateTime = 200;
  searcher.investigateStuckTime = 0;
  searcher.lastSeenPosition = { x: 3.5, y: 3.5 };
  losSetWall(true);

  losUpdateEnemies(chasePlayer, 1);

  assert.equal(shouter.state, "chase");
  assert.equal(searcher.state, "investigate");
  assert.deepEqual(
    JSON.parse(JSON.stringify(searcher.lastSeenPosition)),
    { x: chasePlayer.posX, y: chasePlayer.posY },
  );
});

// D-58: navigation worlds. The pattern picks the walls each test needs: a
// lone wall cell to detour around, one-wide and two-wide corridors, and the
// same lone wall mirrored into negative coordinates.
const navWorld = loadScripts();
navWorld("navPattern = 'none'");
navWorld("getCell = function (x, y) { return (navPattern === 'cell' && x === 7 && y === 5) || (navPattern === 'corridor' && (y === 4 || y === 6) && x >= 4 && x <= 12) || (navPattern === 'wide' && (y === 4 || y === 7) && x >= 4 && x <= 12) || (navPattern === 'west' && x === -7 && y === -5) ? 1 : 0; }");
navWorld("gameRandom = function () { return 0; }");
navWorld("roomsByChunk.clear()");
const navUpdateEnemies = navWorld("updateEnemies");
const navCanEnemyStandAt = navWorld("canEnemyStandAt");
const navFarPlayer = { posX: 5.5, posY: 37.5 };
const navNearFarPlayer = { posX: 5.5, posY: 21.5 };

function addNavEnemyAt(name, cellX, cellY, state = "idle") {
  navWorld(`globalThis[${JSON.stringify(name)}] = {
    id: ${cellX * 100 + cellY},
    posX: ${cellX + 0.5},
    posY: ${cellY + 0.5},
    cellX: ${cellX},
    cellY: ${cellY},
    chunkX: Math.floor(${cellX} / 16),
    chunkY: Math.floor(${cellY} / 16),
    width: 0.3,
    height: 0.6,
    state: ${JSON.stringify(state)},
    stateTime: 0,
  }`);
  const enemy = navWorld(name);
  const chunkKey = navWorld("getChunkKey")(enemy.chunkX, enemy.chunkY);
  const list = navWorld("enemiesByChunk").get(chunkKey) || [];
  list.push(enemy);
  navWorld("enemiesByChunk").set(chunkKey, list);
  navWorld("registerEnemyAtCell")(enemy);
  return enemy;
}

test("D-58 an investigating enemy routes around a wall instead of pressing it", () => {
  navWorld("enemiesByChunk.clear()");
  navWorld("enemiesByCell.clear()");
  navWorld("navPattern = 'cell'");
  const enemy = addNavEnemyAt("navA", 5, 5, "investigate");
  enemy.investigateStuckTime = 0;
  enemy.lastSeenPosition = { x: 10.5, y: 5.5 };

  let ticks = 0;
  let minY = enemy.posY;
  while (enemy.state === "investigate" && ticks < 400) {
    navUpdateEnemies(navFarPlayer, 1);
    ticks += 1;
    minY = Math.min(minY, enemy.posY);
    assert.equal(navCanEnemyStandAt(enemy.posX, enemy.posY), true);
  }

  assert.equal(enemy.state, "patrol");
  assert.ok(
    Math.hypot(enemy.posX - 10.5, enemy.posY - 5.5) <= 0.5 + 1e-9,
    "it gave up instead of arriving",
  );
  assert.ok(minY < 5.5, "it pressed the wall row all the way");
});

test("D-58 the same detour works in negative coordinates", () => {
  navWorld("enemiesByChunk.clear()");
  navWorld("enemiesByCell.clear()");
  navWorld("navPattern = 'west'");
  const enemy = addNavEnemyAt("navA", -5, -5, "investigate");
  enemy.investigateStuckTime = 0;
  enemy.lastSeenPosition = { x: -9.5, y: -4.5 };

  let ticks = 0;
  let minY = enemy.posY;
  while (enemy.state === "investigate" && ticks < 400) {
    navUpdateEnemies(navNearFarPlayer, 1);
    ticks += 1;
    minY = Math.min(minY, enemy.posY);
    assert.equal(navCanEnemyStandAt(enemy.posX, enemy.posY), true);
  }

  assert.equal(enemy.state, "patrol");
  assert.ok(
    Math.hypot(enemy.posX + 9.5, enemy.posY + 4.5) <= 0.5 + 1e-9,
    "it gave up instead of arriving",
  );
  assert.ok(minY < -4.5, "it pressed the wall row all the way");
});

test("D-58 a jammed chase steps aside instead of blocking the door forever", () => {
  navWorld("enemiesByChunk.clear()");
  navWorld("enemiesByCell.clear()");
  navWorld("navPattern = 'corridor'");
  const enemy = addNavEnemyAt("navA", 8, 5, "chase");
  enemy.navStuckTime = 0;
  const blocker = addNavEnemyAt("navB", 6, 5);
  blocker.stateTime = -60000;   // idle for the whole test: a standing body
  const player = { posX: 5.5, posY: 5.5 };

  let pressed = false;
  let yielded = false;
  for (let ticks = 0; ticks < 400; ticks += 1) {
    navUpdateEnemies(player, 1);
    assert.equal(navCanEnemyStandAt(enemy.posX, enemy.posY), true);
    assert.ok(
      Math.hypot(enemy.posX - blocker.posX, enemy.posY - blocker.posY) >= 0.3 - 1e-9,
      "the bodies overlapped",
    );
    if (enemy.posX <= 6.9) {
      pressed = true;
    }
    if (pressed && enemy.posX >= 7.4) {
      yielded = true;
    }
  }

  assert.equal(enemy.state, "chase");
  assert.ok(pressed, "the enemy never reached the door");
  assert.ok(yielded, "the enemy never stepped aside");
});

test("D-58 a crowded chase detours through the free lane", () => {
  navWorld("enemiesByChunk.clear()");
  navWorld("enemiesByCell.clear()");
  navWorld("navPattern = 'wide'");
  const enemy = addNavEnemyAt("navA", 4, 5, "chase");
  enemy.navStuckTime = 0;
  const blocker = addNavEnemyAt("navB", 6, 5);
  blocker.posX = 6.1;   // at the west edge of its cell, so the body blocks first
  blocker.stateTime = -60000;   // idle for the whole test: a standing body
  const player = { posX: 7.5, posY: 5.5 };

  let maxY = enemy.posY;
  for (let ticks = 0; ticks < 300; ticks += 1) {
    navUpdateEnemies(player, 1);
    maxY = Math.max(maxY, enemy.posY);
    assert.equal(navCanEnemyStandAt(enemy.posX, enemy.posY), true);
    assert.ok(
      Math.hypot(enemy.posX - blocker.posX, enemy.posY - blocker.posY) >= 0.3 - 1e-9,
      "the bodies overlapped",
    );
  }

  const distance = Math.hypot(enemy.posX - 7.5, enemy.posY - 5.5);
  assert.ok(distance >= 0.5 - 1e-9 && distance <= 0.6, `the chase never reached the player: ${distance}`);
  assert.ok(maxY > 5.5, "the enemy never used the free lane");
});

// D-65b: a one-wide corridor. The chaser is pressed between a standing body
// ahead and another one behind, so its side cell is held by the rear body.
// Once the body ahead is gone, the chase has to take over again.
test("D-65b a step aside that cannot move is dropped and the chase resumes", () => {
  const corridor = loadScripts();
  corridor("getCell = function (x, y) { return y === 5 && x >= 0 && x <= 30 ? 0 : 1; }");
  corridor("gameRandom = function () { return 0; }");
  corridor("roomsByChunk.clear(); enemiesByChunk.clear(); enemiesByCell.clear()");
  function addBody(posX, state) {
    const cellX = Math.floor(posX);
    corridor(`globalThis.lastBody = {
      id: ${Math.round(posX * 100)}, posX: ${posX}, posY: 5.5, cellX: ${cellX}, cellY: 5,
      chunkX: 0, chunkY: 0, width: 0.3, height: 0.6, state: ${JSON.stringify(state)},
      stateTime: ${state === "idle" ? -1e9 : 0}, navStuckTime: 0,
    }`);
    const body = corridor("lastBody");
    const key = corridor("getChunkKey")(0, 0);
    const list = corridor("enemiesByChunk").get(key) || [];
    list.push(body);
    corridor("enemiesByChunk").set(key, list);
    corridor("registerEnemyAtCell")(body);
    return body;
  }
  const ahead = addBody(6.5, "idle");
  const chaser = addBody(7.2, "chase");
  addBody(7.9, "idle");
  const player = { posX: 2, posY: 5.5 };
  const update = corridor("updateEnemies");

  let steppedAside = false;
  for (let ticks = 0; ticks < 180; ticks += 1) {
    update(player, 1);
    steppedAside = steppedAside || Boolean(chaser.stepAsideTarget);
  }
  assert.ok(steppedAside, "the jammed chase never tried to step aside");

  corridor("removeEnemyFromChunk")(ahead);
  corridor("removeEnemyFromCell")(ahead);
  for (let ticks = 0; ticks < 600; ticks += 1) {
    update(player, 1);
  }
  assert.equal(chaser.state, "chase");
  assert.equal(chaser.stepAsideTarget, null);
  const distance = Math.hypot(chaser.posX - player.posX, chaser.posY - player.posY);
  assert.ok(distance <= 0.6, `the chase never resumed: ${distance}`);
});

// D-54: one room from (2, 2) to (7, 7) with walls everywhere else, so a room
// enemy has a bounded patrol area and the far player never interrupts.
const roomWorld = loadScripts();
roomWorld("getCell = function (x, y) { return (x >= 2 && x < 8 && y >= 2 && y < 8) ? 0 : 1; }");
roomWorld("gameRandom = function () { return 0; }");
roomWorld("roomsByChunk.set(getChunkKey(0, 0), [{ x: 2, y: 2, width: 6, height: 6, archetype: 'classroom' }])");
const roomUpdateEnemies = roomWorld("updateEnemies");
const roomStartPatrol = roomWorld("startPatrol");
const roomCanEnemyStandAt = roomWorld("canEnemyStandAt");
const roomGetCell = roomWorld("getCell");
const roomPlayer = { posX: 5.5, posY: 37.5 };

function addRoomEnemy() {
  roomWorld(`globalThis.roomEnemy = {
    id: 4,
    posX: 3.5,
    posY: 3.5,
    cellX: 3,
    cellY: 3,
    chunkX: 0,
    chunkY: 0,
    width: 0.3,
    height: 0.6,
    state: "idle",
    stateTime: 0,
  }`);
  roomWorld("enemiesByChunk.set(getChunkKey(0, 0), [roomEnemy])");
  return roomWorld("roomEnemy");
}

test("D-54 a room enemy patrols a loop of distinct air cells inside its room", () => {
  const enemy = addRoomEnemy();
  roomStartPatrol(enemy);

  const route = enemy.patrolRoute;
  assert.ok(route.length > 2, "the route needs more than two points");
  assert.deepEqual(JSON.parse(JSON.stringify(route)), [
    { x: 3.5, y: 3.5 },
    { x: 2.5, y: 2.5 },
    { x: 3.5, y: 2.5 },
  ]);
  assert.equal(enemy.patrolTargetIndex, 1);

  const points = new Set();
  for (const point of route) {
    assert.equal(roomGetCell(Math.floor(point.x), Math.floor(point.y)), 0);
    assert.ok(point.x >= 2.5 && point.x < 8 && point.y >= 2.5 && point.y < 8);
    points.add(`${point.x},${point.y}`);
  }
  assert.equal(points.size, route.length);
});

test("D-54 the enemy completes the room route without entering a wall", () => {
  const enemy = addRoomEnemy();
  roomStartPatrol(enemy);
  const route = enemy.patrolRoute;

  const visited = new Set();
  let ticks = 0;
  while (!(visited.has(0) && visited.size === route.length) && ticks < 600) {
    roomUpdateEnemies(roomPlayer, 1);
    ticks += 1;
    assert.equal(roomCanEnemyStandAt(enemy.posX, enemy.posY), true);
    const at = route.findIndex((point) => point.x === enemy.posX && point.y === enemy.posY);
    if (at !== -1) {
      visited.add(at);
    }
  }

  assert.ok(visited.has(0), "the enemy never closed the loop");
  assert.equal(visited.size, route.length, "the enemy never completed the route");
});

test("D-54 room routes repeat for the same seed", () => {
  const makeRoute = () => {
    const world = loadScripts();
    world("getCell = function (x, y) { return (x >= 2 && x < 8 && y >= 2 && y < 8) ? 0 : 1; }");
    world("gameRandom = createRandom(9876)");
    world("roomsByChunk.set(getChunkKey(0, 0), [{ x: 2, y: 2, width: 6, height: 6, archetype: 'classroom' }])");
    world(`globalThis.seedRouteEnemy = {
      id: 5,
      posX: 3.5,
      posY: 3.5,
      cellX: 3,
      cellY: 3,
      chunkX: 0,
      chunkY: 0,
      width: 0.3,
      height: 0.6,
      state: "idle",
      stateTime: 0,
    }`);
    world("enemiesByChunk.set(getChunkKey(0, 0), [seedRouteEnemy])");
    world("startPatrol")(world("seedRouteEnemy"));
    return JSON.parse(JSON.stringify(world("seedRouteEnemy.patrolRoute")));
  };

  const first = makeRoute();
  assert.ok(first.length >= 3 && first.length <= 5);
  assert.deepEqual(makeRoute(), first);
});

test("D-52 reset clears an enemy's remembered player position", () => {
  const resetGlobal = loadScripts();
  resetGlobal("globalThis.memoryTestEnemy = { lastSeenPosition: { x: 9.25, y: 4.75 } }");
  resetGlobal("enemiesByChunk.set(getChunkKey(0, 0), [memoryTestEnemy])");

  resetGlobal("resetGame()");

  assert.equal(resetGlobal("memoryTestEnemy.lastSeenPosition"), null);
  assert.equal(resetGlobal("enemiesByChunk.size"), 0);
});

// A world with a single wall cell at (7, 5), so an enemy walking toward +X is
// stopped by the wall instead of passing through it.
const wallGlobal = loadScripts();
wallGlobal("getCell = function (x, y) { return (x === 7 && y === 5) ? 1 : 0; }");
const wallMoveEnemyToward = wallGlobal("moveEnemyToward");
const wallCanEnemyStandAt = wallGlobal("canEnemyStandAt");

test("an enemy stops at a wall instead of walking through it", () => {
  const enemy = { posX: 5.5, posY: 5.5 };

  for (let step = 0; step < 50; step += 1) {
    wallMoveEnemyToward(enemy, { x: 10.5, y: 5.5 }, 0.2);
  }

  assert.ok(enemy.posX > 5.5, "the enemy never moved");
  assert.ok(enemy.posX < 7, "the enemy entered the wall cell");
  assert.equal(wallCanEnemyStandAt(enemy.posX, enemy.posY), true);
  assert.equal(wallCanEnemyStandAt(enemy.posX + 0.2, enemy.posY), false);
});

// D-23: only the enemies in the 5 by 5 chunks around the player move
function addIdleEnemyAt(cellX, cellY) {
  const enemy = {
    id: cellX,
    posX: cellX + 0.5,
    posY: cellY + 0.5,
    cellX,
    cellY,
    chunkX: Math.floor(cellX / 16),
    chunkY: Math.floor(cellY / 16),
    width: 0.3,
    height: 0.6,
    state: "idle",
    stateTime: 0,
  };
  const chunkKey = getChunkKey(enemy.chunkX, enemy.chunkY);
  if (!enemiesByChunk.has(chunkKey)) {
    enemiesByChunk.set(chunkKey, []);
  }
  enemiesByChunk.get(chunkKey).push(enemy);
  registerEnemyAtCell(enemy);
  return enemy;
}

test("the active area reaches two chunks each way, enough for maxRayDistance", () => {
  assert.equal(getGlobal("activeChunkRadius"), 2);
});

test("an enemy three chunks away stays frozen, one in a neighbor chunk is updated", () => {
  resetWorld();
  const player = { posX: 5.5, posY: 5.5 };
  const neighbor = addIdleEnemyAt(21, 5);
  const far = addIdleEnemyAt(53, 5);

  updateEnemies(player, enemyIdleTicks);

  assert.equal(neighbor.state, "patrol");
  assert.equal(far.state, "idle");
  assert.equal(far.stateTime, 0);
});

test("with the active area off, every loaded enemy is updated, as before D-23", () => {
  resetWorld();
  const player = { posX: 5.5, posY: 5.5 };
  const far = addIdleEnemyAt(53, 5);

  gameSettings.activeAreaOnly = false;
  try {
    updateEnemies(player, enemyIdleTicks);
  } finally {
    gameSettings.activeAreaOnly = true;
  }

  assert.equal(far.state, "patrol");
});

test("an enemy that walks into the next chunk moves to that chunk's list", () => {
  resetWorld();
  const enemy = addIdleEnemyAt(15, 5);
  startPatrol(enemy);

  updateEnemies(farPlayer, ticksPerSecond);

  assert.equal(enemy.posX, 16.5);
  assert.equal(enemy.chunkX, 1);
  assert.equal(enemiesByChunk.get(getChunkKey(0, 0)).includes(enemy), false);
  assert.ok(enemiesByChunk.get(getChunkKey(1, 0)).includes(enemy));
});

// D-25 and D-38: a real world, so the gathered enemies land on real air cells.
// A fixed seed keeps the map the same on every run.
function createGatherWorld() {
  const world = loadScripts();
  world("resetGame")(4242);
  world("removeAllEnemies()");
  return world;
}

// An enemy on an air cell of chunk (cx, cy) that this player cannot see
function addHiddenEnemyInChunk(world, cx, cy, player) {
  const cells = [];
  world("addChunkAirCells")(cells, cx, cy);
  const isHiddenFromPlayer = world("isHiddenFromPlayer");
  const cell = cells.find((candidate) => isHiddenFromPlayer(candidate.x + 0.5, candidate.y + 0.5, player));
  assert.ok(cell, "the chunk has a hidden air cell");
  return world("addEnemyAtCell")(cell.x, cell.y);
}

// Chunk steps counting only straight moves: 1 is a door neighbor
function getChunkSteps(enemy, chunkX, chunkY) {
  return Math.abs(enemy.chunkX - chunkX) + Math.abs(enemy.chunkY - chunkY);
}

const gatherPlayer = { posX: 8.5, posY: 8.5 };

test("D-38: an enemy left three chunks behind reappears idle in a door neighbor", () => {
  const world = createGatherWorld();
  const enemy = addHiddenEnemyInChunk(world, 3, 0, gatherPlayer);
  enemy.state = "patrol";
  const oldCellX = enemy.cellX;
  const oldCellY = enemy.cellY;

  world("gatherFarEnemies")(gatherPlayer);

  assert.equal(getChunkSteps(enemy, 0, 0), 1);
  assert.equal(world("getCell")(enemy.cellX, enemy.cellY), 0);
  assert.equal(enemy.posX, enemy.cellX + 0.5);
  assert.equal(enemy.state, "idle");
  assert.ok(world("isHiddenFromPlayer")(enemy.posX, enemy.posY, gatherPlayer));
  assert.ok(world("getEnemiesAtCell")(enemy.cellX, enemy.cellY).includes(enemy));
  assert.equal(world("getEnemiesAtCell")(oldCellX, oldCellY).includes(enemy), false);
  assert.ok(world("getEnemiesForChunk")(enemy.chunkX, enemy.chunkY).includes(enemy));
  assert.equal(world("getEnemiesForChunk")(3, 0).includes(enemy), false);
});

test("D-38: a hidden enemy in a diagonal chunk also comes to a door neighbor", () => {
  const world = createGatherWorld();
  const enemy = addHiddenEnemyInChunk(world, 1, 1, gatherPlayer);

  world("gatherFarEnemies")(gatherPlayer);

  assert.equal(getChunkSteps(enemy, 0, 0), 1);
});

test("D-38: an enemy in a door neighbor stays where it is", () => {
  const world = createGatherWorld();
  const enemy = addHiddenEnemyInChunk(world, 0, -1, gatherPlayer);
  const cellX = enemy.cellX;
  const cellY = enemy.cellY;

  world("gatherFarEnemies")(gatherPlayer);

  assert.equal(enemy.cellX, cellX);
  assert.equal(enemy.cellY, cellY);
});

test("D-38: a chasing enemy and one the player can see are in play", () => {
  const world = createGatherWorld();
  const isEnemyOutOfPlay = world("isEnemyOutOfPlay");
  const player = { posX: 14.5, posY: 14.5 };
  // Diagonal chunk (1, 1), three cells from the player: inside the minimap window
  const close = { chunkX: 1, chunkY: 1, cellX: 17, cellY: 17, posX: 17.5, posY: 17.5, state: "idle" };
  // Three chunks away, hidden, but chasing
  const chasing = { chunkX: 3, chunkY: 0, cellX: 56, cellY: 8, posX: 56.5, posY: 8.5, state: "chase" };
  const far = { ...chasing, state: "patrol" };

  assert.equal(isEnemyOutOfPlay(close, player), false);
  assert.equal(isEnemyOutOfPlay(chasing, player), false);
  assert.equal(isEnemyOutOfPlay(far, player), true);
});

test("D-25: nothing moves while the player stays in the same chunk", () => {
  const world = createGatherWorld();
  const gatherFarEnemies = world("gatherFarEnemies");
  gatherFarEnemies(gatherPlayer);
  const enemy = addHiddenEnemyInChunk(world, 5, 0, gatherPlayer);

  gatherFarEnemies({ posX: 12.5, posY: 3.5 });
  assert.equal(enemy.chunkX, 5);

  // Entering chunk (1, 0) brings it to a door neighbor of chunk (1, 0)
  gatherFarEnemies({ posX: 20.5, posY: 8.5 });
  assert.equal(getChunkSteps(enemy, 1, 0), 1);
});

test("D-38: gathered enemies never share a cell and spread evenly", () => {
  const world = createGatherWorld();
  const enemies = [];
  for (let cx = 10; cx < 30; cx += 1) {
    enemies.push(addHiddenEnemyInChunk(world, cx, 10, gatherPlayer));
  }

  world("gatherFarEnemies")(gatherPlayer);

  const cells = new Set(enemies.map((enemy) => `${enemy.cellX},${enemy.cellY}`));
  assert.equal(cells.size, enemies.length);
  assert.ok(enemies.every((enemy) => getChunkSteps(enemy, 0, 0) === 1));
  const perChunk = new Map();
  for (const enemy of enemies) {
    const key = `${enemy.chunkX},${enemy.chunkY}`;
    perChunk.set(key, (perChunk.get(key) || 0) + 1);
  }
  assert.deepEqual([...perChunk.values()], [5, 5, 5, 5]);
});

test("D-38: with every free hidden cell of the door neighbors taken, an enemy out of play waits", () => {
  const world = createGatherWorld();
  let freeCells = 0;
  for (const area of world("getSpawnAreas")(gatherPlayer)) {
    freeCells += area.roomCells.length + area.corridorCells.length;
  }
  world("placeGameEnemies")(gatherPlayer, freeCells);
  const enemy = addHiddenEnemyInChunk(world, 6, 0, gatherPlayer);

  world("gatherFarEnemies")(gatherPlayer);

  assert.equal(enemy.chunkX, 6);
});

// D-39c: the death of an enemy
test("D-39c: the last hit frees the cell and the chunk at once, counts the kill and starts the fall", () => {
  const world = loadScripts();
  world("getCell = function (x, y) { return 0; }");
  const enemy = { posX: 5.5, posY: 5.5, cellX: 5, cellY: 5, chunkX: 0, chunkY: 0, width: 0.3, height: 0.6, health: 1 };
  world("enemiesByChunk").set(world("getChunkKey")(0, 0), [enemy]);
  world("registerEnemyAtCell")(enemy);

  world("damageEnemy")(enemy, { posX: 1.5, posY: 1.5 });

  assert.equal(world("getEnemiesAtCell")(5, 5).length, 0);
  assert.equal(world("getEnemiesForChunk")(0, 0).length, 0);
  assert.equal(world("getKillCount")(), 1);
  // It falls where it died
  const dying = world("dyingEnemies");
  assert.equal(dying.length, 1);
  assert.equal(dying[0].enemy, enemy);
  assert.equal(dying[0].time, 0);
  assert.equal(enemy.posX, 5.5);
});

test("D-39c: one death frame every 0.2 s, held on the last one", () => {
  const getDeathFrame = getGlobal("getDeathFrame");
  // 0.2 s is 12 ticker units at 60 Hz
  assert.equal(getGlobal("enemyDeathFrameTicks"), 12);
  assert.equal(getDeathFrame(0), 0);
  assert.equal(getDeathFrame(11.9), 0);
  assert.equal(getDeathFrame(12), 1);
  assert.equal(getDeathFrame(30), 2);
  assert.equal(getDeathFrame(59.9), 4);
  assert.equal(getDeathFrame(200), 4);
});

test("D-39c: the corpse lies 2 s after the 1 s fall and fades out in the last half second", () => {
  const getCorpseAlpha = getGlobal("getCorpseAlpha");
  // The fall ends at 60 ticks, the corpse at 60 + 120 = 180, the fade starts at 150
  assert.equal(getGlobal("enemyDeathTicks"), 60);
  assert.equal(getCorpseAlpha(0), 1);
  assert.equal(getCorpseAlpha(150), 1);
  assert.equal(getCorpseAlpha(165), 0.5);
  assert.equal(getCorpseAlpha(180), 0);
  assert.equal(getCorpseAlpha(200), 0);
});

test("D-39c: a falling enemy leaves the list when its corpse fades out", () => {
  const world = loadScripts();
  const startEnemyDeath = world("startEnemyDeath");
  const updateDyingEnemies = world("updateDyingEnemies");
  const dying = world("dyingEnemies");
  startEnemyDeath({ posX: 1.5, posY: 1.5, height: 0.6 });
  updateDyingEnemies(100);
  startEnemyDeath({ posX: 2.5, posY: 1.5, height: 0.6 });

  updateDyingEnemies(79);
  assert.equal(dying.length, 2);
  // The first one reaches 180 ticks and leaves; the second one keeps falling
  updateDyingEnemies(1);
  assert.equal(dying.length, 1);
  assert.equal(dying[0].enemy.posX, 2.5);
  assert.equal(dying[0].time, 80);
});
