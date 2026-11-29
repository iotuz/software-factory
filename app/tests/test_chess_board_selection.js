const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

class ClassList {
  constructor() {
    this.classes = new Set();
  }

  add(className) {
    this.classes.add(className);
  }

  remove(className) {
    this.classes.delete(className);
  }

  contains(className) {
    return this.classes.has(className);
  }
}

function createBoard() {
  let clickHandler;
  const board = {
    squares: [],
    addEventListener(eventName, handler) {
      assert.equal(eventName, "click");
      clickHandler = handler;
    },
    contains(square) {
      return this.squares.includes(square);
    },
    querySelector(selector) {
      assert.equal(selector, ".square--selected");
      return this.squares.find((square) => square.classList.contains("square--selected"));
    },
    querySelectorAll(selector) {
      assert.equal(selector, '[role="gridcell"]');
      return this.squares;
    },
  };

  function createSquare(piece) {
    const square = {
      textContent: piece,
      classList: new ClassList(),
      closest(selector) {
        assert.equal(selector, '[role="gridcell"]');
        return this;
      },
    };
    board.squares.push(square);
    return square;
  }

  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, { document: { querySelector: () => board } });

  while (board.squares.length < 64) {
    createSquare("");
  }

  return {
    click: (square) => clickHandler({ target: square }),
    square: (row, column) => board.squares[row * 8 + column],
  };
}

test("clicking a piece selects it and toggles it off", () => {
  const { click, square } = createBoard();
  const rook = square(0, 0);
  rook.textContent = "♜";

  click(rook);
  assert.equal(rook.classList.contains("square--selected"), true);

  click(rook);
  assert.equal(rook.classList.contains("square--selected"), false);
});

test("a pawn moves forward one square and clears its selection", () => {
  const { click, square } = createBoard();
  const pawn = square(1, 0);
  const emptySquare = square(2, 0);
  pawn.textContent = "♟";

  click(pawn);
  click(emptySquare);

  assert.equal(pawn.textContent, "");
  assert.equal(emptySquare.textContent, "♟");
  assert.equal(pawn.classList.contains("square--selected"), false);
  assert.equal(emptySquare.classList.contains("square--selected"), false);
});

test("a pawn captures one square diagonally forward", () => {
  const { click, square } = createBoard();
  const whitePawn = square(6, 3);
  const blackPawn = square(5, 4);
  whitePawn.textContent = "♙";
  blackPawn.textContent = "♟";

  click(whitePawn);
  click(blackPawn);

  assert.equal(whitePawn.textContent, "");
  assert.equal(blackPawn.textContent, "♙");
  assert.equal(whitePawn.classList.contains("square--selected"), false);
  assert.equal(blackPawn.classList.contains("square--selected"), false);
});

test("black pawns move and capture toward increasing row numbers", () => {
  const forward = move({ piece: "♟", from: [1, 3], to: [2, 3] });
  assert.equal(forward.destination.textContent, "♟");

  const capture = move({ piece: "♟", from: [1, 3], to: [2, 4], target: "♙" });
  assert.equal(capture.destination.textContent, "♟");
});

test("an illegal move leaves the board unchanged and keeps the piece selected", () => {
  const { click, square } = createBoard();
  const whitePawn = square(6, 0);
  const whiteKnight = square(5, 0);
  whitePawn.textContent = "♙";
  whiteKnight.textContent = "♘";

  click(whitePawn);
  click(whiteKnight);

  assert.equal(whitePawn.textContent, "♙");
  assert.equal(whiteKnight.textContent, "♘");
  assert.equal(whitePawn.classList.contains("square--selected"), true);
  assert.equal(whiteKnight.classList.contains("square--selected"), false);
});

function move({ piece, from, to, target = "", blockers = [] }) {
  const { click, square } = createBoard();
  const source = square(...from);
  const destination = square(...to);
  source.textContent = piece;
  destination.textContent = target;
  for (const [row, column, blocker] of blockers) {
    square(row, column).textContent = blocker;
  }
  click(source);
  click(destination);
  return { source, destination };
}

test("knights make L-shaped moves and can jump over pieces", () => {
  const valid = move({ piece: "♘", from: [4, 4], to: [2, 5], blockers: [[3, 4, "♙"], [3, 5, "♟"]] });
  assert.equal(valid.destination.textContent, "♘");

  const capture = move({ piece: "♞", from: [4, 4], to: [5, 6], target: "♙" });
  assert.equal(capture.destination.textContent, "♞");

  const invalid = move({ piece: "♞", from: [4, 4], to: [4, 6] });
  assert.equal(invalid.source.textContent, "♞");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("bishops move diagonally but cannot move through pieces", () => {
  const valid = move({ piece: "♗", from: [4, 4], to: [1, 1] });
  assert.equal(valid.destination.textContent, "♗");

  const capture = move({ piece: "♝", from: [4, 4], to: [1, 1], target: "♙" });
  assert.equal(capture.destination.textContent, "♝");

  const blocked = move({ piece: "♝", from: [4, 4], to: [1, 1], blockers: [[3, 3, "♟"]] });
  assert.equal(blocked.source.textContent, "♝");
  assert.equal(blocked.source.classList.contains("square--selected"), true);

  const invalid = move({ piece: "♗", from: [4, 4], to: [4, 2] });
  assert.equal(invalid.source.textContent, "♗");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("rooks move in straight lines but cannot move through pieces", () => {
  const valid = move({ piece: "♜", from: [4, 4], to: [4, 0] });
  assert.equal(valid.destination.textContent, "♜");

  const capture = move({ piece: "♖", from: [4, 4], to: [0, 4], target: "♟" });
  assert.equal(capture.destination.textContent, "♖");

  const blocked = move({ piece: "♖", from: [4, 4], to: [4, 0], blockers: [[4, 2, "♙"]] });
  assert.equal(blocked.source.textContent, "♖");
  assert.equal(blocked.source.classList.contains("square--selected"), true);

  const invalid = move({ piece: "♜", from: [4, 4], to: [2, 2] });
  assert.equal(invalid.source.textContent, "♜");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("queens combine rook and bishop movement and respect blocked paths", () => {
  const diagonal = move({ piece: "♕", from: [4, 4], to: [1, 1] });
  assert.equal(diagonal.destination.textContent, "♕");
  const straight = move({ piece: "♛", from: [4, 4], to: [4, 0] });
  assert.equal(straight.destination.textContent, "♛");
  const capture = move({ piece: "♕", from: [4, 4], to: [4, 0], target: "♟" });
  assert.equal(capture.destination.textContent, "♕");
  const blocked = move({ piece: "♕", from: [4, 4], to: [1, 1], blockers: [[3, 3, "♟"]] });
  assert.equal(blocked.source.textContent, "♕");
  assert.equal(blocked.source.classList.contains("square--selected"), true);

  const invalid = move({ piece: "♛", from: [4, 4], to: [2, 5] });
  assert.equal(invalid.source.textContent, "♛");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("kings move exactly one square and can capture opposing pieces", () => {
  const valid = move({ piece: "♔", from: [4, 4], to: [5, 5], target: "♟" });
  assert.equal(valid.destination.textContent, "♔");

  const invalid = move({ piece: "♚", from: [4, 4], to: [4, 6] });
  assert.equal(invalid.source.textContent, "♚");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("pawns cannot move backward, sideways, diagonally without a capture, or forward into occupied squares", () => {
  for (const options of [
    { from: [6, 3], to: [7, 3] },
    { from: [6, 3], to: [6, 4] },
    { from: [6, 3], to: [5, 4] },
    { from: [6, 3], to: [5, 3], target: "♟" },
  ]) {
    const attempt = move({ piece: "♙", ...options });
    assert.equal(attempt.source.textContent, "♙");
    assert.equal(attempt.source.classList.contains("square--selected"), true);
  }
});

test("clicking an empty square without a selection does not select it", () => {
  const { click, square } = createBoard();
  const emptySquare = square(4, 4);
  click(emptySquare);
  assert.equal(emptySquare.classList.contains("square--selected"), false);
});
