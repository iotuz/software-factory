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
  const turnStatus = { textContent: "White to move" };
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
  const context = {
    document: {
      querySelector(selector) {
        if (selector === ".chess-board") return board;
        if (selector === "#turn-status") return turnStatus;
        throw new Error(`Unexpected selector: ${selector}`);
      },
    },
  };
  vm.runInNewContext(script, context);

  while (board.squares.length < 64) {
    createSquare("");
  }

  return {
    click: (square) => clickHandler({ target: square }),
    square: (row, column) => board.squares[row * 8 + column],
    squares: board.squares,
    turnStatus,
    isKingInCheck: context.isKingInCheck,
  };
}

test("clicking a piece selects it and toggles it off", () => {
  const { click, square } = createBoard();
  const rook = square(7, 0);
  rook.textContent = "♖";

  click(rook);
  assert.equal(rook.classList.contains("square--selected"), true);

  click(rook);
  assert.equal(rook.classList.contains("square--selected"), false);
});

test("a pawn moves forward one square and clears its selection", () => {
  const { click, square } = createBoard();
  const pawn = square(6, 0);
  const emptySquare = square(5, 0);
  pawn.textContent = "♙";

  click(pawn);
  click(emptySquare);

  assert.equal(pawn.textContent, "");
  assert.equal(emptySquare.textContent, "♙");
  assert.equal(pawn.classList.contains("square--selected"), false);
  assert.equal(emptySquare.classList.contains("square--selected"), false);
});

test("a pawn captures one square diagonally forward", () => {
  const { click, square, turnStatus } = createBoard();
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
  assert.equal(turnStatus.textContent, "Black to move");
});

test("white starts, and a valid move alternates the selectable colour and status", () => {
  const { click, square, turnStatus } = createBoard();
  const whitePawn = square(6, 0);
  const whiteDestination = square(5, 0);
  const blackPawn = square(1, 0);
  const blackDestination = square(2, 0);
  whitePawn.textContent = "♙";
  blackPawn.textContent = "♟";

  assert.equal(turnStatus.textContent, "White to move");
  click(blackPawn);
  assert.equal(blackPawn.classList.contains("square--selected"), false);

  click(whitePawn);
  click(whiteDestination);
  assert.equal(turnStatus.textContent, "Black to move");

  click(whiteDestination);
  assert.equal(whiteDestination.classList.contains("square--selected"), false);
  click(blackPawn);
  click(blackDestination);
  assert.equal(turnStatus.textContent, "White to move");
});

test("an invalid move does not change the active turn", () => {
  const { click, square, turnStatus } = createBoard();
  const whitePawn = square(6, 0);
  const illegalDestination = square(6, 1);
  whitePawn.textContent = "♙";

  click(whitePawn);
  click(illegalDestination);

  assert.equal(whitePawn.textContent, "♙");
  assert.equal(illegalDestination.textContent, "");
  assert.equal(turnStatus.textContent, "White to move");
});

test("black pawns move and capture toward increasing row numbers", () => {
  const forward = move({ piece: "♟", from: [1, 3], to: [2, 3], openingMove: true });
  assert.equal(forward.destination.textContent, "♟");

  const capture = move({ piece: "♟", from: [1, 3], to: [2, 4], target: "♙", openingMove: true });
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

function move({ piece, from, to, target = "", blockers = [], openingMove = false }) {
  const { click, square } = createBoard();
  const source = square(...from);
  const destination = square(...to);
  source.textContent = piece;
  destination.textContent = target;
  for (const [row, column, blocker] of blockers) {
    square(row, column).textContent = blocker;
  }
  if (openingMove) {
    const whitePawn = square(6, 0);
    const whiteDestination = square(5, 0);
    whitePawn.textContent = "♙";
    click(whitePawn);
    click(whiteDestination);
  }
  click(source);
  click(destination);
  return { source, destination };
}

test("knights make L-shaped moves and can jump over pieces", () => {
  const valid = move({ piece: "♘", from: [4, 4], to: [2, 5], blockers: [[3, 4, "♙"], [3, 5, "♟"]] });
  assert.equal(valid.destination.textContent, "♘");

  const capture = move({ piece: "♞", from: [4, 4], to: [5, 6], target: "♙", openingMove: true });
  assert.equal(capture.destination.textContent, "♞");

  const invalid = move({ piece: "♞", from: [4, 4], to: [4, 6], openingMove: true });
  assert.equal(invalid.source.textContent, "♞");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("bishops move diagonally but cannot move through pieces", () => {
  const valid = move({ piece: "♗", from: [4, 4], to: [1, 1] });
  assert.equal(valid.destination.textContent, "♗");

  const capture = move({ piece: "♝", from: [4, 4], to: [1, 1], target: "♙", openingMove: true });
  assert.equal(capture.destination.textContent, "♝");

  const blocked = move({ piece: "♝", from: [4, 4], to: [1, 1], blockers: [[3, 3, "♟"]], openingMove: true });
  assert.equal(blocked.source.textContent, "♝");
  assert.equal(blocked.source.classList.contains("square--selected"), true);

  const invalid = move({ piece: "♗", from: [4, 4], to: [4, 2] });
  assert.equal(invalid.source.textContent, "♗");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("rooks move in straight lines but cannot move through pieces", () => {
  const valid = move({ piece: "♜", from: [4, 4], to: [4, 0], openingMove: true });
  assert.equal(valid.destination.textContent, "♜");

  const capture = move({ piece: "♖", from: [4, 4], to: [0, 4], target: "♟" });
  assert.equal(capture.destination.textContent, "♖");

  const blocked = move({ piece: "♖", from: [4, 4], to: [4, 0], blockers: [[4, 2, "♙"]] });
  assert.equal(blocked.source.textContent, "♖");
  assert.equal(blocked.source.classList.contains("square--selected"), true);

  const invalid = move({ piece: "♜", from: [4, 4], to: [2, 2], openingMove: true });
  assert.equal(invalid.source.textContent, "♜");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("queens combine rook and bishop movement and respect blocked paths", () => {
  const diagonal = move({ piece: "♕", from: [4, 4], to: [1, 1] });
  assert.equal(diagonal.destination.textContent, "♕");
  const straight = move({ piece: "♛", from: [4, 4], to: [4, 0], openingMove: true });
  assert.equal(straight.destination.textContent, "♛");
  const capture = move({ piece: "♕", from: [4, 4], to: [4, 0], target: "♟" });
  assert.equal(capture.destination.textContent, "♕");
  const blocked = move({ piece: "♕", from: [4, 4], to: [1, 1], blockers: [[3, 3, "♟"]] });
  assert.equal(blocked.source.textContent, "♕");
  assert.equal(blocked.source.classList.contains("square--selected"), true);

  const invalid = move({ piece: "♛", from: [4, 4], to: [2, 5], openingMove: true });
  assert.equal(invalid.source.textContent, "♛");
  assert.equal(invalid.source.classList.contains("square--selected"), true);
});

test("kings move exactly one square and can capture opposing pieces", () => {
  const valid = move({ piece: "♔", from: [4, 4], to: [5, 5], target: "♟" });
  assert.equal(valid.destination.textContent, "♔");

  const invalid = move({ piece: "♚", from: [4, 4], to: [4, 6], openingMove: true });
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

test("detects attacks on both kings", () => {
  const whiteKing = createBoard();
  whiteKing.square(7, 4).textContent = "♔";
  whiteKing.square(0, 4).textContent = "♜";
  assert.equal(whiteKing.isKingInCheck(whiteKing.squares, "white"), true);

  const blackKing = createBoard();
  blackKing.square(0, 4).textContent = "♚";
  blackKing.square(3, 1).textContent = "♗";
  assert.equal(blackKing.isKingInCheck(blackKing.squares, "black"), true);
});

test("a move that exposes the moving side's king is blocked without changing board or turn", () => {
  const { click, square, turnStatus } = createBoard();
  const king = square(7, 4);
  const shieldingRook = square(6, 4);
  const attackingRook = square(0, 4);
  king.textContent = "♔";
  shieldingRook.textContent = "♖";
  attackingRook.textContent = "♜";

  click(shieldingRook);
  click(square(6, 3));

  assert.equal(shieldingRook.textContent, "♖");
  assert.equal(square(6, 3).textContent, "");
  assert.equal(shieldingRook.classList.contains("square--selected"), true);
  assert.equal(turnStatus.textContent, "White to move");
});

test("a move that resolves check is allowed", () => {
  const { click, square, turnStatus } = createBoard();
  const king = square(7, 4);
  const blockingRook = square(6, 3);
  king.textContent = "♔";
  blockingRook.textContent = "♖";
  square(0, 4).textContent = "♜";

  click(blockingRook);
  click(square(6, 4));

  assert.equal(blockingRook.textContent, "");
  assert.equal(square(6, 4).textContent, "♖");
  assert.equal(turnStatus.textContent, "Black to move");
});

test("the turn status reports when the active player is in check", () => {
  const { click, square, squares, turnStatus, isKingInCheck } = createBoard();
  square(7, 4).textContent = "♔";
  square(6, 0).textContent = "♙";
  const attackingRook = square(0, 0);
  attackingRook.textContent = "♜";

  click(square(6, 0));
  click(square(5, 0));
  click(attackingRook);
  click(square(0, 4));

  assert.equal(squares[4].textContent, "♜");
  assert.equal(squares[60].textContent, "♔");
  assert.equal(isKingInCheck(squares, "white"), true);
  assert.equal(turnStatus.textContent, "White to move — White is in check");
});

test("a move that checkmates ends the game and prevents further moves", () => {
  const { click, square, turnStatus } = createBoard();
  const whiteKing = square(2, 5);
  const whiteQueen = square(2, 6);
  const blackKing = square(0, 7);
  whiteKing.textContent = "♔";
  whiteQueen.textContent = "♕";
  blackKing.textContent = "♚";

  click(whiteQueen);
  click(square(1, 6));

  assert.equal(square(1, 6).textContent, "♕");
  assert.equal(turnStatus.textContent, "Checkmate — White wins");

  click(blackKing);
  click(square(1, 7));
  assert.equal(blackKing.textContent, "♚");
  assert.equal(square(1, 7).textContent, "");
  assert.equal(blackKing.classList.contains("square--selected"), false);
});

test("clicking an empty square without a selection does not select it", () => {
  const { click, square } = createBoard();
  const emptySquare = square(4, 4);
  click(emptySquare);
  assert.equal(emptySquare.classList.contains("square--selected"), false);
});
