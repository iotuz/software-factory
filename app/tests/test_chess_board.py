from html.parser import HTMLParser
from pathlib import Path
import unittest


class BoardParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_board = False
        self.div_depth = 0
        self.squares = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "div" and attributes.get("class") == "chess-board":
            self.in_board = True
        elif tag == "div" and self.in_board and self.div_depth == 1:
            self.squares.append(attributes.get("class"))
        if tag == "div":
            self.div_depth += 1

    def handle_endtag(self, tag):
        if tag == "div":
            self.div_depth -= 1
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
        self.assertEqual(expected, parser.squares)


if __name__ == "__main__":
    unittest.main()
