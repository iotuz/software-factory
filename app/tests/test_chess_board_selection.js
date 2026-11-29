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

  return { click: (square) => clickHandler({ target: square }), createSquare };
}

test("clicking a piece selects it, changes selection, and toggles it off", () => {
  const { click, createSquare } = createBoard();
  const rook = createSquare("♜");
  const knight = createSquare("♞");

  click(rook);
  assert.equal(rook.classList.contains("square--selected"), true);

  click(knight);
  assert.equal(rook.classList.contains("square--selected"), false);
  assert.equal(knight.classList.contains("square--selected"), true);

  click(knight);
  assert.equal(knight.classList.contains("square--selected"), false);
});

test("clicking an empty square moves the selected piece and clears its selection", () => {
  const { click, createSquare } = createBoard();
  const pawn = createSquare("♟");
  const emptySquare = createSquare("");

  click(pawn);
  click(emptySquare);

  assert.equal(pawn.textContent, "");
  assert.equal(emptySquare.textContent, "♟");
  assert.equal(pawn.classList.contains("square--selected"), false);
  assert.equal(emptySquare.classList.contains("square--selected"), false);
});
