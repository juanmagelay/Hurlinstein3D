const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("./load-scripts.js");

function findBoss(world) {
  return world("[...enemiesByChunk.values()].flat().find((enemy) => enemy.isBoss) || null");
}

// Registers one enemy straight ahead of the player, on its center ray
function addEnemyAhead(world, player, overrides = {}) {
  const enemy = {
    posX: player.posX + 2,
    posY: player.posY,
    cellX: Math.floor(player.posX + 2),
    cellY: Math.floor(player.posY),
    chunkX: Math.floor((player.posX + 2) / 16),
    chunkY: Math.floor(player.posY / 16),
    width: world("enemyWidth"),
    height: 0.6,
    color: world("enemyColor"),
    health: 1,
    contactDamage: 1,
    state: "idle",
    stateTime: 0,
    hitWait: 0,
    ...overrides,
  };
  const key = world("getChunkKey")(enemy.chunkX, enemy.chunkY);
  if (!world("enemiesByChunk").has(key)) {
    world("enemiesByChunk").set(key, []);
  }
  world("enemiesByChunk").get(key).push(enemy);
  world("registerEnemyAtCell")(enemy);
  return enemy;
}

// Air world with the real chunk generator (spawnBoss reads getChunkCells)
function makeShotWorld() {
  const world = loadScripts();
  world("getCell = function (x, y) { return 0; }");
  return world;
}

// D-42b: fires a projectile and flies it until it hits or reaches its range
function shoot(world, player) {
  world("fireProjectile")(player);
  for (let tick = 0; tick < 1000 && world("projectiles").length > 0; tick += 1) {
    world("updateProjectiles")(1, player);
  }
}

test("spawnBoss places one boss on an air cell with its hit points", () => {
  const world = loadScripts();
  const boss = world("spawnBoss")(world("player"));

  assert.notEqual(boss, null);
  assert.equal(boss.isBoss, true);
  assert.equal(boss.health, world("bossHealth"));
  assert.equal(world("getCell")(boss.cellX, boss.cellY), 0);
  assert.ok(world("getEnemiesAtCell")(boss.cellX, boss.cellY).includes(boss));
});

function countBosses(world) {
  return world("[...enemiesByChunk.values()].flat().filter((enemy) => enemy.isBoss).length");
}

test("D-38: the boss appears in a door neighbor, out of the player's sight", () => {
  const world = loadScripts();
  world("resetGame")(4242);
  const player = world("player");
  const boss = world("spawnBoss")(player);
  const playerChunkX = Math.floor(player.posX / 16);
  const playerChunkY = Math.floor(player.posY / 16);

  assert.equal(Math.abs(boss.chunkX - playerChunkX) + Math.abs(boss.chunkY - playerChunkY), 1);
  assert.ok(world("isHiddenFromPlayer")(boss.posX, boss.posY, player));
});

test("D-38: spawning again brings the same boss near the player instead of a second one", () => {
  const world = loadScripts();
  const spawnBoss = world("spawnBoss");
  const first = spawnBoss(world("player"));
  // The player walked three chunks east
  const movedPlayer = { posX: 56.5, posY: 8.5 };

  const second = spawnBoss(movedPlayer);

  assert.equal(second, first);
  assert.equal(countBosses(world), 1);
  assert.equal(Math.abs(second.chunkX - 3) + Math.abs(second.chunkY - 0), 1);
});

test("D-38: the boss can spawn again after a new total wiped it", () => {
  const world = loadScripts();
  const player = world("player");
  world("spawnBoss")(player);
  world("placeGameEnemies")(player, 5);
  assert.equal(countBosses(world), 0);

  assert.notEqual(world("spawnBoss")(player), null);
  assert.equal(countBosses(world), 1);
});

test("D-38: a regular kill past the target leaves the live boss where it is", () => {
  const world = makeShotWorld();
  const player = world("player");
  world("gameSettings.enemiesPerGame = 1");
  const boss = world("spawnBoss")(player);
  const cellX = boss.cellX;
  const cellY = boss.cellY;
  addEnemyAhead(world, player);

  shoot(world, player);

  assert.equal(boss.cellX, cellX);
  assert.equal(boss.cellY, cellY);
  assert.equal(countBosses(world), 1);
});

test("no boss spawns before the kill target", () => {
  const world = makeShotWorld();
  const player = world("player");
  world("gameSettings.enemiesPerGame = 5");
  addEnemyAhead(world, player);

  shoot(world, player);

  assert.equal(world("getKillCount")(), 1);
  assert.equal(findBoss(world), null);
});

test("the boss spawns when the kill count reaches the target", () => {
  const world = makeShotWorld();
  const player = world("player");
  world("gameSettings.enemiesPerGame = 1");
  addEnemyAhead(world, player);

  shoot(world, player);

  assert.equal(world("getKillCount")(), 1);
  assert.notEqual(findBoss(world), null);
});

test("D-59 the boss phase follows the health milestones", () => {
  const world = loadScripts();
  const getBossPhase = world("getBossPhase");
  assert.equal(getBossPhase(5), 0);
  assert.equal(getBossPhase(4), 0);
  assert.equal(getBossPhase(3), 1);
  assert.equal(getBossPhase(2), 1);
  assert.equal(getBossPhase(1), 2);
});

// D-66b: the milestones scale with the boss hit points of the admin panel
test("D-66b the boss phases are shares of its maximum health", () => {
  const world = loadScripts();
  const getBossPhase = world("getBossPhase");
  const phasesFor = (maxHealth) =>
    Array.from({ length: maxHealth }, (_, index) => getBossPhase(maxHealth - index, maxHealth));
  assert.deepEqual(phasesFor(5), [0, 0, 1, 1, 2]);
  assert.deepEqual(phasesFor(10), [0, 0, 0, 0, 1, 1, 1, 1, 2, 2]);
  const twenty = phasesFor(20);
  assert.equal(twenty.filter((phase) => phase === 0).length, 8);
  assert.equal(twenty.filter((phase) => phase === 1).length, 8);
  assert.equal(twenty.filter((phase) => phase === 2).length, 4);

  // Without a maximum, the phase reads the live admin setting
  world("gameSettings.bossHealth = 20");
  assert.equal(getBossPhase(13), 0);
  assert.equal(getBossPhase(12), 1);
  assert.equal(getBossPhase(4), 2);
});

test("D-66b a boss with more hit points roars at the scaled milestones", () => {
  const world = loadScripts();
  world("getCell = function () { return 0; }");
  const roars = [];
  world("setAudioOutput")({
    playSound: (name) => { if (name === "bossAppear") roars.push(name); },
    playMusic: () => {},
    setVolumes: () => {},
  });
  world("gameSettings.bossHealth = 10");
  const boss = world("spawnBoss")(world("player"));
  assert.equal(boss.health, 10);
  roars.length = 0;
  const player = world("player");
  const phases = [];
  while (boss.health > 1) {
    world("damageEnemy")(boss, player);
    phases.push(world("getBossPhase")(boss.health));
  }
  assert.deepEqual(phases, [0, 0, 0, 1, 1, 1, 1, 2, 2]);
  assert.equal(roars.length, 2);
});

test("D-59 the boss chases faster in each phase, always under the player", () => {
  const world = loadScripts();
  const getChaseStep = world("getChaseStep");
  const player = { posX: 10.5, posY: 5.5 };
  const boss = { posX: 5.5, posY: 5.5, isBoss: true, health: 5 };

  assert.equal(getChaseStep(boss, player, 1), 2 / 60);
  boss.health = 3;
  assert.equal(getChaseStep(boss, player, 1), 2.5 / 60);
  boss.health = 1;
  assert.equal(getChaseStep(boss, player, 1), 3 / 60);

  // The player walks moveSpeed per tick, so every phase can be outrun
  assert.ok(3 / 60 < world("moveSpeed"));
});

test("D-59 a fresh boss starts full, a respawned one keeps its phase", () => {
  const world = loadScripts();
  const spawnBoss = world("spawnBoss");
  const first = spawnBoss(world("player"));
  assert.equal(world("getBossPhase")(first.health), 0);

  // Hurt it into the wounded phase, then let the player move so the same
  // boss is brought back near them
  first.health = 3;
  const movedPlayer = { posX: 56.5, posY: 8.5 };
  const second = spawnBoss(movedPlayer);

  assert.equal(second, first);
  assert.equal(world("getBossPhase")(second.health), 1);
});

test("D-39c: killing the boss sets the victory state once it lies on the floor", () => {
  const world = makeShotWorld();
  const player = world("player");
  world("setGameState")(world("gameStatePlaying"));
  const boss = addEnemyAhead(world, player, { isBoss: true, health: 1, color: world("bossColor") });

  shoot(world, player);

  // The boss left play in the frame it died, but the screen waits for its fall
  assert.equal(findBoss(world), null);
  assert.equal(world("getGameState")(), world("gameStatePlaying"));
  const deathTicks = world("enemyDeathTicks");
  world("updateDyingEnemies")(deathTicks - 1);
  assert.equal(world("getGameState")(), world("gameStatePlaying"));
  world("updateDyingEnemies")(1);
  assert.equal(world("getGameState")(), world("gameStateVictory"));
  // It stays on its last frame behind the victory screen
  assert.equal(world("dyingEnemies")[0].enemy, boss);
});

test("D-39c: while the boss falls no enemy hits the player", () => {
  const world = makeShotWorld();
  const player = world("player");
  world("setGameState")(world("gameStatePlaying"));
  // A regular enemy touching the player, as with a boss spawned early from the panel
  addEnemyAhead(world, player, {
    posX: player.posX + 0.5,
    cellX: Math.floor(player.posX + 0.5),
    chunkX: Math.floor((player.posX + 0.5) / 16),
  });
  world("startEnemyDeath")({ isBoss: true, posX: player.posX + 3, posY: player.posY, height: world("bossHeight") });

  assert.equal(world("getContactDamage")(player, 1), 0);

  world("updateDyingEnemies")(world("enemyDeathTicks"));
  world("clearDyingEnemies")();
  assert.equal(world("getContactDamage")(player, 1), 1);
});

test("killing a regular enemy does not set victory", () => {
  const world = makeShotWorld();
  const player = world("player");
  world("setGameState")(world("gameStatePlaying"));
  addEnemyAhead(world, player);

  shoot(world, player);

  assert.equal(world("getGameState")(), world("gameStatePlaying"));
});
