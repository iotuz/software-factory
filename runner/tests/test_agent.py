import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess

from runner.agent import build_prompt, parse_outcome
from runner.service import FactoryRunner


class AgentProtocolTests(unittest.TestCase):
    def _repository_with_base_commit(self, directory: Path) -> str:
        subprocess.run(["git", "init", "-q"], cwd=directory, check=True)
        subprocess.run(["git", "config", "user.email", "test@example.invalid"], cwd=directory, check=True)
        subprocess.run(["git", "config", "user.name", "Test"], cwd=directory, check=True)
        (directory / "app" / "tests").mkdir(parents=True)
        (directory / "app" / "__init__.py").write_text("")
        (directory / "app" / "tests" / "__init__.py").write_text("")
        (directory / "app" / "tests" / "test_chess_board.py").write_text("import unittest\nclass BoardTest(unittest.TestCase):\n    def test_ok(self): self.assertTrue(True)\n")
        (directory / "app" / "index.html").write_text("base")
        subprocess.run(["git", "add", "."], cwd=directory, check=True)
        subprocess.run(["git", "commit", "-qm", "base"], cwd=directory, check=True)
        return FactoryRunner._output(["git", "rev-parse", "HEAD"], directory)

    def test_parses_done_result(self):
        outcome = parse_outcome('log\nFACTORY_RESULT: {"status":"done","message":"Tests passed"}\n')
        self.assertEqual((outcome.status, outcome.message), ("done", "Tests passed"))

    def test_rejects_missing_result(self):
        self.assertEqual(parse_outcome("finished").status, "stuck")

    def test_prompt_has_issue_and_protocol(self):
        prompt = build_prompt(12, "Add greeting", "## Goal\nAdd it", None)
        self.assertIn("#12", prompt)
        self.assertIn("FACTORY_RESULT:", prompt)

    def test_verification_rejects_no_committed_change(self):
        with TemporaryDirectory() as temp:
            repo = Path(temp)
            base = self._repository_with_base_commit(repo)
            result = FactoryRunner._verify(repo, base)
        self.assertFalse(result.passed)
        self.assertIn("no change", result.summary)

    def test_verification_runs_tests_and_flags_existing_test_change(self):
        with TemporaryDirectory() as temp:
            repo = Path(temp)
            base = self._repository_with_base_commit(repo)
            test_file = repo / "app" / "tests" / "test_chess_board.py"
            test_file.write_text(test_file.read_text() + "\n# modified by agent\n")
            subprocess.run(["git", "add", "."], cwd=repo, check=True)
            subprocess.run(["git", "commit", "-qm", "change test"], cwd=repo, check=True)
            result = FactoryRunner._verify(repo, base)
        self.assertTrue(result.passed)
        self.assertTrue(result.flagged)
        self.assertIn("exited with 0", result.summary)


if __name__ == "__main__":
    unittest.main()
