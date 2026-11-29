const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("./load-scripts.js");

const getGlobal = loadScripts();
const getCell = getGlobal("getCell");
const getChunkKey = getGlobal("getChunkKey");
const getChunkCells = getGlobal("getChunkCells");
const getRoomsForChunk = getGlobal("getRoomsForChunk");
const getSpawnPosition = getGlobal("getSpawnPosition");
const generatedChunks = getGlobal("generatedChunks");
const chunkSize = getGlobal("chunkSize");
const player = getGlobal("player");
const getEnemiesForChunk = getGlobal("getEnemiesForChunk");
const getEnemiesAtCell = getGlobal("getEnemiesAtCell");
const enemyWidth = getGlobal("enemyWidth");
const enemyHeight = getGlobal("enemyHeight");
const enemyColor = getGlobal("enemyColor");

test("D-62 finds a bounded, unambiguous next room from an exit", () => {
  const find = getGlobal("findNextRoomFromExit");
  const source = { name: "source" };
  const target = { name: "target" };
  const cells = new Set(["-1,0", "-2,0", "-3,0"]);
  const cellAt = (x, y) => cells.has(`${x},${y}`) ? 0 : 1;
  const roomAt = (x, y) => x === -3 && y === 0 ? target : null;
  assert.strictEqual(find(-1, 0, source, cellAt, roomAt, 2), target);
  assert.equal(find(-1, 0, source, cellAt, roomAt, 1), null);
  cells.delete("-2,0");
  assert.equal(find(-1, 0, source, cellAt, roomAt, 4), null);
});

test("D-62 does not advertise an ambiguous branch", () => {
  const find = getGlobal("findNextRoomFromExit");
  const source = {};
  const north = {};
  const south = {};
  const cellAt = (x, y) => x === 0 && Math.abs(y) <= 1 ? 0 : 1;
  const roomAt = (x, y) => y === -1 ? north : y === 1 ? south : null;
  assert.equal(find(0, 0, source, cellAt, roomAt, 3), null);
});

test("D-62 discovers only open exits, including at negative coordinates", () => {
  const getExits = getGlobal("getRoomExitCells");
  const room = { x: -5, y: -7, width: 4, height: 4 };
  const open = new Set(["-4,-8", "-1,-5", "-3,-3"]);
  const exits = Array.from(getExits(room, (x, y) => open.has(`${x},${y}`) ? 0 : 1),
    (exit) => ({ x: exit.x, y: exit.y, direction: exit.direction }));
  assert.deepEqual(exits, [
    { x: -4, y: -8, direction: 0 },
    { x: -3, y: -3, direction: 1 },
    { x: -1, y: -5, direction: 3 },
  ]);
});

test("D-62 room lookup finds primary and secondary rooms in negative chunks", () => {
  const world = loadScripts();
  const reset = world("resetGame");
  const roomsFor = world("getRoomsForChunk");
  const roomAt = world("getRoomAtCell");
  reset(1234);
  let secondaryFound = false;
  for (let cx = -8; cx < 0; cx += 1) {
    for (let cy = -8; cy < 0; cy += 1) {
      const rooms = roomsFor(cx, cy);
      for (const room of rooms) assert.strictEqual(roomAt(room.x, room.y), room);
      if (rooms.length > 1) secondaryFound = true;
    }
  }
  assert.ok(secondaryFound);
});

test("Cantor chunk keys are unique for positive and negative coordinates", () => {
  const keys = new Set();
  for (let cx = -20; cx <= 20; cx += 1) {
    for (let cy = -20; cy <= 20; cy += 1) {
      const key = getChunkKey(cx, cy);
      assert.equal(keys.has(key), false, `duplicate key for (${cx}, ${cy})`);
      keys.add(key);
    }
  }
});

test("getCell addresses cells correctly across negative chunk coordinates", () => {
  const cells = getChunkCells(-1, -1);

  assert.equal(getCell(-16, -16), cells[0]);
  assert.equal(getCell(-1, -1), cells[chunkSize * chunkSize - 1]);
  assert.equal(getCell(-16, -1), cells[(chunkSize - 1) * chunkSize]);
  assert.equal(getCell(-1, -16), cells[chunkSize - 1]);
});

test("neighboring chunks connect at their fixed doors", () => {
  assert.equal(getCell(chunkSize - 1, 8), 0);
  assert.equal(getCell(chunkSize, 8), 0);
  assert.equal(getCell(8, chunkSize - 1), 0);
  assert.equal(getCell(8, chunkSize), 0);
  assert.equal(getCell(chunkSize - 1, 7), 1);
  assert.equal(getCell(chunkSize, 7), 1);
});

test("chunks are generated once and retained in the Map", () => {
  const cx = 30;
  const cy = -25;
  const firstCells = getChunkCells(cx, cy);
  const countAfterFirstQuery = generatedChunks.size;
  const firstValue = getCell(cx * chunkSize, cy * chunkSize);
  const secondCells = getChunkCells(cx, cy);
  const secondValue = getCell(cx * chunkSize, cy * chunkSize);

  assert.equal(secondCells, firstCells);
  assert.equal(secondValue, firstValue);
  assert.equal(generatedChunks.size, countAfterFirstQuery);
  assert.equal(firstCells.constructor.name, "Uint8Array");
});

test("D-46 room archetypes persist and do not depend on chunk exploration order", () => {
  const coordinates = [[-2, -1], [3, -2], [-5, 4], [6, 3]];
  const firstWorld = loadScripts();
  firstWorld("resetGame")(74123);
  const firstRooms = coordinates.map(([cx, cy]) => firstWorld(`getRoomsForChunk(${cx}, ${cy})`));
  const expected = JSON.stringify(firstRooms);

  const secondWorld = loadScripts();
  secondWorld("resetGame")(74123);
  for (const [cx, cy] of [...coordinates].reverse()) {
    secondWorld(`getRoomsForChunk(${cx}, ${cy})`);
  }
  const actual = JSON.stringify(coordinates.map(([cx, cy]) =>
    secondWorld(`getRoomsForChunk(${cx}, ${cy})`)));
  assert.equal(actual, expected);

  for (let index = 0; index < coordinates.length; index += 1) {
    const [cx, cy] = coordinates[index];
    const rooms = firstWorld(`getRoomsForChunk(${cx}, ${cy})`);
    assert.strictEqual(firstWorld(`getRoomsForChunk(${cx}, ${cy})`), rooms);
    assert.ok(rooms.length === 1 || rooms.length === 2);
    assert.ok(rooms.every((room) =>
      ["classroom", "laboratory", "office", "infirmary"].includes(room.archetype)));
  }

  let negativeChunkWithSecondRoom = null;
  for (let offset = 1; offset <= 100 && negativeChunkWithSecondRoom === null; offset += 1) {
    const rooms = firstWorld(`getRoomsForChunk(${-offset}, ${-offset - 1})`);
    if (rooms.length === 2) {
      negativeChunkWithSecondRoom = rooms;
    }
  }
  assert.ok(negativeChunkWithSecondRoom);
  assert.ok(negativeChunkWithSecondRoom.every((room) =>
    ["classroom", "laboratory", "office", "infirmary"].includes(room.archetype)));
});

test("D-63 room archetype grids mark room floors, not corridors, across negative chunks", () => {
  const world = loadScripts();
  const reset = world("resetGame");
  const roomsFor = world("getRoomsForChunk");
  const gridFor = world("getRoomArchetypeGrid");
  const ids = { classroom: 1, laboratory: 2, office: 3, infirmary: 4 };
  const size = world("chunkSize");
  reset(62519);
  for (const [cx, cy] of [[-3, -2], [0, 0], [4, -5]]) {
    const rooms = roomsFor(cx, cy);
    const grid = gridFor(cx, cy);
    assert.equal(grid.length, size * size);
    for (const room of rooms) {
      const localX = room.x - cx * size;
      const localY = room.y - cy * size;
      assert.equal(grid[localY * size + localX], ids[room.archetype]);
    }
    assert.ok(grid.some((id) => id === 0), "corridor cells keep the neutral identity");
  }
});

test("D-49 landmark selection repeats across negative coordinates and remains occasional", () => {
  const first = loadScripts();
  const second = loadScripts();
  first("resetGame")(4711);
  second("resetGame")(4711);
  const coordinates = [];
  for (let x = -10; x < 10; x += 1) {
    for (let y = -10; y < 10; y += 1) coordinates.push([x, y]);
  }
  const roomsA = first("getRoomsForChunk");
  const roomsB = second("getRoomsForChunk");
  const results = coordinates.map(([x, y]) => roomsA(x, y)[0].landmark);
  for (const [x, y] of [...coordinates].reverse()) roomsB(x, y);
  assert.deepEqual(coordinates.map(([x, y]) => roomsB(x, y)[0].landmark), results);
  const count = results.filter(Boolean).length;
  assert.ok(count > 0 && count < coordinates.length / 4);
  coordinates.forEach(([x, y], index) => {
    if (results[index]) {
      assert.equal(roomsA(x, y)[0].width, 8);
      assert.equal(roomsA(x, y)[0].height, 8);
    }
  });
});

test("D-50 room lights keep their centers and vary intensity by archetype", () => {
  const world = loadScripts();
  const reset = world("resetGame");
  const roomsFor = world("getRoomsForChunk");
  const lights = world("lightsByChunk");
  const key = world("getChunkKey");
  const baseIntensity = world("lightIntensity");
  const factors = { classroom: 0.9, laboratory: 1, office: 0.8, infirmary: 1.1 };
  reset(4711);
  for (let x = -5; x <= 5; x += 1) {
    for (let y = -5; y <= 5; y += 1) {
      const rooms = roomsFor(x, y);
      const roomLights = lights.get(key(x, y));
      assert.equal(roomLights.length, rooms.length);
      rooms.forEach((room, index) => {
        assert.equal(roomLights[index].x, room.x + room.width / 2);
        assert.equal(roomLights[index].y, room.y + room.height / 2);
        assert.equal(roomLights[index].intensity, baseIntensity * factors[room.archetype]);
      });
    }
  }
});

test("D-60b healing kits heal once, survive revisits and reset with a new game", () => {
  const world = loadScripts();
  const reset = world("resetGame");
  const rooms = world("getRoomsForChunk");
  const kits = world("medicalKitsByChunk");
  const key = world("getChunkKey");
  const collect = world("collectMedicalKit");
  reset(4711);
  let coordinates;
  for (let x = -30; x < 0 && !coordinates; x += 1) {
    for (let y = -30; y < 0 && !coordinates; y += 1) {
      if (rooms(x, y)[0].landmark) coordinates = [x, y];
    }
  }
  assert.ok(coordinates);
  const [x, y] = coordinates;
  const kit = kits.get(key(x, y));
  const player = { posX: kit.x, posY: kit.y, health: 10, maxHealth: 10 };
  assert.equal(collect(player), false);
  player.health = 3;
  assert.equal(collect(player), true);
  assert.equal(player.health, 8);
  player.health = 1;
  assert.equal(collect(player), false);
  assert.equal(kits.get(key(x, y)).consumed, true);
  reset(4711);
  rooms(x, y);
  assert.equal(kits.get(key(x, y)).consumed, false);
});

test("the spawn position is the center of the generated room in chunk zero", () => {
  const spawnPosition = getSpawnPosition();
  const spawnCells = getChunkCells(0, 0);
  const roomCenterCellX = Math.floor(spawnPosition.x);
  const roomCenterCellY = Math.floor(spawnPosition.y);

  assert.equal(player.posX, spawnPosition.x);
  assert.equal(player.posY, spawnPosition.y);
  assert.equal(getCell(roomCenterCellX, roomCenterCellY), 0);
  assert.equal(spawnCells[roomCenterCellY * chunkSize + roomCenterCellX], 0);
});

test("generating a chunk while exploring creates no enemies (D-24)", () => {
  getChunkCells(40, -40);
  assert.equal(getEnemiesForChunk(40, -40).length, 0);
});

// D-24 and D-38 / TDD 2.3.2: the enemies of the game are placed around the player
function getChunkDistance(enemy, player) {
  const playerChunkX = Math.floor(player.posX / chunkSize);
  const playerChunkY = Math.floor(player.posY / chunkSize);
  return Math.max(Math.abs(enemy.chunkX - playerChunkX), Math.abs(enemy.chunkY - playerChunkY));
}

// Chunk steps counting only straight moves: 1 is a door neighbor
function getChunkSteps(enemy, player) {
  const playerChunkX = Math.floor(player.posX / chunkSize);
  const playerChunkY = Math.floor(player.posY / chunkSize);
  return Math.abs(enemy.chunkX - playerChunkX) + Math.abs(enemy.chunkY - playerChunkY);
}

function getAllEnemies(world) {
  return world("[...enemiesByChunk.values()].flat()");
}

// A fixed seed keeps the map the same on every run
function createSeededWorld() {
  const world = loadScripts();
  world("resetGame")(4242);
  return world;
}

function countPerChunk(enemies) {
  const counts = new Map();
  for (const enemy of enemies) {
    const key = `${enemy.chunkX},${enemy.chunkY}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.values()];
}

test("D-38: the hidden radius is the half of the minimap window", () => {
  const world = loadScripts();
  assert.equal(world("spawnHiddenRadius"), Math.floor(world("minimapCellsPerSide") / 2));
});

test("D-38: a point near the player or in its line of sight is not hidden", () => {
  const world = loadScripts();
  world("getCell = function (x, y) { return 0; }");
  const isHiddenFromPlayer = world("isHiddenFromPlayer");
  const player = { posX: 0.5, posY: 0.5 };

  // Ten cells away is still inside the minimap window
  assert.equal(isHiddenFromPlayer(10.5, 0.5, player), false);
  // Open air, twenty cells away: in line of sight
  assert.equal(isHiddenFromPlayer(20.5, 0.5, player), false);
  // Past the sight distance of 24 cells
  assert.equal(isHiddenFromPlayer(30.5, 0.5, player), true);

  // A wall in between hides it
  world("getCell = function (x, y) { return x === 15 ? 1 : 0; }");
  assert.equal(isHiddenFromPlayer(20.5, 0.5, player), true);
});

test("D-38: a spawn area hands out room cells first, then corridors, never twice", () => {
  const world = loadScripts();
  const takeSpawnCell = world("takeSpawnCell");
  const room = { x: 1, y: 1 };
  const corridor = { x: 2, y: 2 };
  const area = { roomCells: [room], corridorCells: [corridor], count: 0 };

  assert.equal(takeSpawnCell(area), room);
  assert.equal(takeSpawnCell(area), corridor);
  assert.equal(takeSpawnCell(area), null);
});

test("D-38: the default 20 go five to each door neighbor, in rooms, out of sight", () => {
  const world = createSeededWorld();
  const player = world("player");
  world("placeGameEnemies")(player, 20);
  const enemies = getAllEnemies(world);

  assert.equal(enemies.length, 20);
  assert.deepEqual(countPerChunk(enemies), [5, 5, 5, 5]);
  for (const enemy of enemies) {
    assert.equal(getChunkSteps(enemy, player), 1);
    assert.ok(world("isRoomCell")({ x: enemy.cellX, y: enemy.cellY }, enemy.chunkX, enemy.chunkY));
    assert.ok(world("isHiddenFromPlayer")(enemy.posX, enemy.posY, player));
  }
});

test("the total goes to distinct air cells of the door neighbors", () => {
  const world = createSeededWorld();
  const player = world("player");
  world("placeGameEnemies")(player, 100);
  const enemies = getAllEnemies(world);
  const occupiedCells = new Set();

  assert.equal(enemies.length, 100);
  for (const enemy of enemies) {
    const cellKey = `${enemy.cellX},${enemy.cellY}`;
    assert.equal(occupiedCells.has(cellKey), false, "two enemies in one cell");
    occupiedCells.add(cellKey);
    assert.equal(world("getCell")(enemy.cellX, enemy.cellY), 0);
    assert.equal(enemy.posX, enemy.cellX + 0.5);
    assert.equal(enemy.posY, enemy.cellY + 0.5);
    assert.equal(enemy.width, enemyWidth);
    assert.equal(enemy.height, enemyHeight);
    assert.equal(enemy.color, enemyColor);
    assert.equal(enemy.state, "idle");
    // The player's chunk stays empty; every enemy is in one of its door neighbors
    assert.equal(getChunkSteps(enemy, player), 1);
    assert.ok(world("isHiddenFromPlayer")(enemy.posX, enemy.posY, player));
    assert.ok(world("getEnemiesAtCell")(enemy.cellX, enemy.cellY).includes(enemy));
  }
  const counts = countPerChunk(enemies);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, "spread evenly");
});

test("a new total replaces the live enemies with new ones around the player", () => {
  const world = createSeededWorld();
  const placeGameEnemies = world("placeGameEnemies");
  placeGameEnemies(world("player"), 20);
  const first = getAllEnemies(world);

  // The player walked two chunks away, to (40.5, 8.5) in chunk (2, 0)
  const movedPlayer = { posX: 40.5, posY: 8.5 };
  placeGameEnemies(movedPlayer, 5);
  const second = getAllEnemies(world);

  assert.equal(second.length, 5);
  assert.ok(second.every((enemy) => !first.includes(enemy)));
  assert.ok(second.every((enemy) => getChunkSteps(enemy, movedPlayer) === 1));
  // The old ones left the per-cell registry too
  for (const enemy of first) {
    assert.equal(world("getEnemiesAtCell")(enemy.cellX, enemy.cellY).includes(enemy), false);
  }
});

test("when the door neighbors are full the area grows one ring of chunks at a time", () => {
  const world = createSeededWorld();
  const player = world("player");
  // 8 chunks have fewer than 8 * 256 air cells, so this many cannot fit in ring 1
  const count = 8 * chunkSize * chunkSize;
  world("placeGameEnemies")(player, count);
  const enemies = getAllEnemies(world);
  const occupiedCells = new Set(enemies.map((enemy) => `${enemy.cellX},${enemy.cellY}`));

  assert.equal(enemies.length, count);
  assert.equal(occupiedCells.size, count);
  assert.ok(enemies.some((enemy) => getChunkDistance(enemy, player) >= 2));
  assert.ok(enemies.every((enemy) => getChunkDistance(enemy, player) >= 1));
  assert.ok(enemies.every((enemy) => world("isHiddenFromPlayer")(enemy.posX, enemy.posY, player)));
});
