"""Measure local replay modules with the existing standard-library lab tests."""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
from trace import CoverageResults, Trace
import unittest

ROOT = Path(__file__).resolve().parents[1]
MINIMUM = {
    "lab/__init__.py": 99,
    "lab/candidates.py": 100,
    "lab/store/__init__.py": 100,
    "lab/store/cart.py": 100,
    "lab/store/checkout.py": 100,
    "lab/store/search.py": 100,
    "lab/store/shipping.py": 100,
    "lab/store/shipping_before.py": 100,
}


def run_tests():
    suite = unittest.defaultTestLoader.loadTestsFromName("test_lab")
    return unittest.TextTestRunner(verbosity=2).run(suite)


def main():
    sys.path.insert(0, str(ROOT))
    sys.path.insert(0, str(ROOT / "tests"))
    tracer = Trace(count=True, trace=False)
    result = tracer.runfunc(run_tests)
    expected = {ROOT / path for path in MINIMUM}
    # Filter recorded events by exact source file, not module basenames:
    # trace's ignore-module cache can omit package __init__.py files.
    counts = {key: value for key, value in tracer.results().counts.items()
              if Path(key[0]).resolve() in expected}
    summary = StringIO()
    with TemporaryDirectory() as folder, redirect_stdout(summary):
        CoverageResults(counts=counts).write_results(
            show_missing=True, summary=True, coverdir=folder)
    rows = re.findall(r"(?m)^\s*(\d+)\s+(\d+)%\s+\S+\s+\(([^\n]+)\)$",
                      summary.getvalue())
    measured = {}
    for lines, percent, source in rows:
        path = Path(source).resolve()
        if path not in expected or path in measured or int(lines) <= 0:
            raise SystemExit("Unexpected coverage source")
        measured[path] = (int(lines), int(percent))
    if measured.keys() != expected:
        raise SystemExit("Expected all eight replay modules in coverage report")
    print(f"CPython {sys.version.split()[0]}; {result.testsRun} replay tests")
    print("| Replay module | Executable lines | Measured line coverage | Minimum |")
    print("| --- | ---: | ---: | ---: |")
    for name, minimum in MINIMUM.items():
        lines, percent = measured[ROOT / name]
        print(f"| `{name}` | {lines} | {percent}% | {minimum}% |")
    print("\nScope: line coverage of eight replay modules; not branch or repository-wide coverage.")
    if (not result.wasSuccessful() or result.testsRun < 10
            or any(measured[ROOT / name][1] < minimum for name, minimum in MINIMUM.items())):
        raise SystemExit("Replay coverage gate failed")


if __name__ == "__main__":
    main()
