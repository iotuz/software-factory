# Product area

This folder contains the built example produced by factory tasks. Keep factory infrastructure outside this folder so task pull requests are easy to review.

## Manual verification

Open `index.html` in a browser. The page should display an 8×8 chess board with alternating light and dark squares and the standard initial piece setup.

To run the board tests:

```bash
python3 -m unittest app.tests.test_chess_board
node --test app/tests/test_chess_board_selection.js
```
