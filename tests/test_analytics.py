import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

import analytics  # noqa: E402


def quake(mag, depth=10.0, region="Alaska"):
    return {"mag": mag, "depth": depth, "region": region}


class Record:
    """Stands in for a JavaScript object, whose fields Python reads as attributes."""

    def __init__(self, **fields):
        self.__dict__.update(fields)


class SummarizeTest(unittest.TestCase):
    def test_empty(self):
        self.assertEqual(analytics.summarize([]), {"count": 0})

    def test_single(self):
        s = analytics.summarize([quake(3.0)])
        self.assertEqual(s["mag"]["quartiles"], [3.0, 3.0, 3.0])
        self.assertIsNone(s["gutenbergRichter"])

    def test_fields(self):
        s = analytics.summarize([quake(3.0, 5.0), quake(5.0, 100.0, "Chile"), quake(4.0, 20.0)])
        self.assertEqual(s["count"], 3)
        self.assertEqual(s["mag"]["min"], 3.0)
        self.assertEqual(s["mag"]["mean"], 4.0)
        self.assertEqual(s["depth"]["median"], 20.0)
        self.assertAlmostEqual(s["depth"]["shallowShare"], 2 / 3, places=3)
        self.assertEqual(s["topRegions"], [["Alaska", 2], ["Chile", 1]])

    def test_attribute_records(self):
        s = analytics.summarize([Record(mag=3.0, depth=1.0, region="x")])
        self.assertEqual(s["topRegions"], [["x", 1]])


class HistogramTest(unittest.TestCase):
    def test_bins(self):
        self.assertEqual(analytics.histogram([2.5, 2.9, 3.0, 4.4]), [[2.5, 2], [3.0, 1], [4.0, 1]])


class GutenbergRichterTest(unittest.TestCase):
    def test_recovers_b_value(self):
        # Ten times fewer events per magnitude unit: b = 1.
        mags = []
        for tenth in range(30, 70):
            m = tenth / 10
            mags += [m] * round(10 ** (7 - m) * (1 - 10**-0.1))
        fit = analytics.gutenberg_richter(mags)
        self.assertEqual(fit["mc"], 3.0)
        self.assertAlmostEqual(fit["b"], 1.0, delta=0.05)

    def test_too_few(self):
        self.assertIsNone(analytics.gutenberg_richter([3.0, 3.1]))


if __name__ == "__main__":
    unittest.main()
