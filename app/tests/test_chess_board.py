from html.parser import HTMLParser
from pathlib import Path
import unittest


class BoardParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_board = False
        self.board_attributes = {}
        self.div_depth = 0
        self.squares = []
        self.current_square = None

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "div" and attributes.get("class") == "chess-board":
            self.in_board = True
            self.board_attributes = attributes
        elif tag == "div" and self.in_board and self.div_depth == 1:
            self.current_square = {
                "class": attributes.get("class"),
                "role": attributes.get("role"),
                "piece": "",
            }
            self.squares.append(self.current_square)
        if tag == "div":
            self.div_depth += 1

    def handle_data(self, data):
        if self.current_square is not None:
            self.current_square["piece"] += data.strip()

    def handle_endtag(self, tag):
        if tag == "div":
            self.div_depth -= 1
            if self.in_board and self.div_depth == 1:
                self.current_square = None
            if self.in_board and self.div_depth == 0:
                self.in_board = False


class ChessBoardTest(unittest.TestCase):
    def test_board_has_64_alternating_squares(self):
        html = (Path(__file__).parents[1] / "index.html").read_text()
        parser = BoardParser()
        parser.feed(html)

        self.assertEqual(64, len(parser.squares))
        expected = [
            "square--light" if (row + column) % 2 == 0 else "square--dark"
            for row in range(8)
            for column in range(8)
        ]
        self.assertEqual(expected, [square["class"] for square in parser.squares])

    def test_board_exposes_grid_semantics(self):
        html = (Path(__file__).parents[1] / "index.html").read_text()
        parser = BoardParser()
        parser.feed(html)

        self.assertEqual("grid", parser.board_attributes["role"])
        self.assertEqual(64, sum(square["role"] == "gridcell" for square in parser.squares))

    def test_board_has_standard_starting_position_accessibility_label(self):
        html = (Path(__file__).parents[1] / "index.html").read_text()
        parser = BoardParser()
        parser.feed(html)

        self.assertEqual("Chess board in the standard starting position", parser.board_attributes["aria-label"])

    def test_board_has_standard_initial_piece_setup(self):
        html = (Path(__file__).parents[1] / "index.html").read_text()
        parser = BoardParser()
        parser.feed(html)

        self.assertEqual(
            [
                "♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜",
                "♟", "♟", "♟", "♟", "♟", "♟", "♟", "♟",
                *("" for _ in range(32)),
                "♙", "♙", "♙", "♙", "♙", "♙", "♙", "♙",
                "♖", "♘", "♗", "♕", "♔", "♗", "♘", "♖",
            ],
            [square["piece"] for square in parser.squares],
        )


if __name__ == "__main__":
    unittest.main()
