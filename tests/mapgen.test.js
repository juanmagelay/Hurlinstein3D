const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("./load-scripts.js");

const getGlobal = loadScripts();
const generateChunk = getGlobal("generateChunk");
const createRandom = getGlobal("createRandom");
const formatChunk = getGlobal("formatChunk");
const chunkSize = getGlobal("chunkSize");
const doorIndex = getGlobal("doorIndex");
const roomArchetypeNames = getGlobal("roomArchetypeNames");

function cellAt(cells, x, y) {
  return cells[y * chunkSize + x];
}

function reachableCells(cells, startX, startY) {
  const visited = new Set();
  const queue = [[startX, startY]];

  while (queue.length > 0) {
    const [x, y] = queue.shift();
    const key = `${x},${y}`;
    if (visited.has(key) || x < 0 || x >= chunkSize || y < 0 || y >= chunkSize) {
      continue;
    }
    if (cellAt(cells, x, y) !== 0) {
      continue;
    }

    visited.add(key);
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  return visited;
}

test("generates a 16 by 16 Uint8Array with a room inside its two-cell margin", () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { cells, room, roomCenter } = generateChunk();

    assert.equal(cells.length, chunkSize * chunkSize);
    assert.equal(cells.constructor.name, "Uint8Array");
    assert.ok(room.width >= 4 && room.width <= 8);
    assert.ok(room.height >= 4 && room.height <= 8);
    assert.ok(room.x >= 2 && room.y >= 2);
    assert.ok(room.x + room.width <= chunkSize - 2);
    assert.ok(room.y + room.height <= chunkSize - 2);
    assert.equal(cellAt(cells, Math.floor(roomCenter.x), Math.floor(roomCenter.y)), 0);
  }
});

test("keeps every chunk border solid except its fixed door", () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { cells } = generateChunk();

    for (let index = 0; index < chunkSize; index += 1) {
      assert.equal(cellAt(cells, index, 0), index === doorIndex ? 0 : 1);
      assert.equal(cellAt(cells, index, chunkSize - 1), index === doorIndex ? 0 : 1);
      assert.equal(cellAt(cells, 0, index), index === doorIndex ? 0 : 1);
      assert.equal(cellAt(cells, chunkSize - 1, index), index === doorIndex ? 0 : 1);
    }
  }
});

test("connects the room to all four doors by construction", () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { cells, roomCenter } = generateChunk();
    const startX = Math.floor(roomCenter.x);
    const startY = Math.floor(roomCenter.y);
    const reachable = reachableCells(cells, startX, startY);

    assert.ok(reachable.has(`${doorIndex},0`));
    assert.ok(reachable.has(`${doorIndex},${chunkSize - 1}`));
    assert.ok(reachable.has(`0,${doorIndex}`));
    assert.ok(reachable.has(`${chunkSize - 1},${doorIndex}`));
  }
});

test("about half the chunks get a second room, always 4 to 6 and reachable", () => {
  const attempts = 300;
  let withSecondRoom = 0;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const { cells, room, roomCenter, secondRoom } = generateChunk();
    if (!secondRoom) {
      continue;
    }
    withSecondRoom += 1;

    assert.ok(secondRoom.width >= 4 && secondRoom.width <= 6);
    assert.ok(secondRoom.height >= 4 && secondRoom.height <= 6);
    assert.ok(secondRoom.x >= 2 && secondRoom.y >= 2);
    assert.ok(secondRoom.x + secondRoom.width <= chunkSize - 2);
    assert.ok(secondRoom.y + secondRoom.height <= chunkSize - 2);

    // It never shares a cell with the main room
    const sharesCells =
      secondRoom.x < room.x + room.width &&
      secondRoom.x + secondRoom.width > room.x &&
      secondRoom.y < room.y + room.height &&
      secondRoom.y + secondRoom.height > room.y;
    assert.equal(sharesCells, false);

    // Its center is open and reachable from the main room center
    const secondCenterX = Math.floor(secondRoom.x + secondRoom.width / 2);
    const secondCenterY = Math.floor(secondRoom.y + secondRoom.height / 2);
    assert.equal(cellAt(cells, secondCenterX, secondCenterY), 0);
    const reachable = reachableCells(cells, Math.floor(roomCenter.x), Math.floor(roomCenter.y));
    assert.ok(reachable.has(`${secondCenterX},${secondCenterY}`));
  }

  // A large main room can leave no gap for a 4 to 6 room, so the share sits a
  // little under 50 percent.
  const rate = withSecondRoom / attempts;
  assert.ok(rate > 0.3 && rate < 0.65, `second room rate ${rate}`);
});

test("D-46 assigns stable archetypes to every room after generating its layout", () => {
  const archetypes = new Set();
  for (let seed = 0; seed < 120; seed += 1) {
    const first = generateChunk(createRandom(seed));
    const repeated = generateChunk(createRandom(seed));
    const roomCount = first.secondRoom ? 2 : 1;

    assert.equal(first.roomArchetypes.length, roomCount);
    assert.deepEqual(first.roomArchetypes, repeated.roomArchetypes);
    assert.deepEqual(Array.from(first.cells), Array.from(repeated.cells));
    assert.ok(first.roomArchetypes.every((archetype) => roomArchetypeNames.includes(archetype)));
    for (const archetype of first.roomArchetypes) {
      archetypes.add(archetype);
    }
  }
  assert.deepEqual([...archetypes].sort(), [...roomArchetypeNames].sort());
});

test("D-49 landmark rooms fit the 8 by 8 limit and connect all doors", () => {
  for (let seed = 0; seed < 100; seed += 1) {
    const chunk = generateChunk(createRandom(seed), true);
    const repeated = generateChunk(createRandom(seed), true);
    assert.equal(chunk.landmark, true);
    assert.equal(chunk.room.width, 8);
    assert.equal(chunk.room.height, 8);
    assert.equal(chunk.roomArchetypes[0], "infirmary");
    assert.deepEqual(Array.from(chunk.cells), Array.from(repeated.cells));
    const reachable = reachableCells(chunk.cells,
      Math.floor(chunk.roomCenter.x), Math.floor(chunk.roomCenter.y));
    for (const [x, y] of [[doorIndex, 0], [doorIndex, 15], [0, doorIndex], [15, doorIndex]]) {
      assert.ok(reachable.has(`${x},${y}`));
    }
    if (chunk.secondRoom) {
      assert.ok(reachable.has(`${chunk.secondRoom.x},${chunk.secondRoom.y}`));
    }
  }
});

test("prints an ASCII chunk for visual inspection", () => {
  const { cells } = generateChunk();
  const ascii = formatChunk(cells);
  const rows = ascii.split("\n");

  assert.equal(rows.length, chunkSize);
  assert.ok(rows.every((row) => row.length === chunkSize));
  assert.match(ascii, /[.#]/);
  console.log(`\nGenerated chunk:\n${ascii}\n`);
});
