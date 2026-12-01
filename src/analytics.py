"""Catalog statistics, called from TypeScript through Elide's polyglot interop.

Standard library only, so the same module runs and tests under plain CPython.
"""

import math
import statistics
from collections import Counter

BIN = 0.1  # USGS magnitudes are reported to 0.1 or finer
MIN_FIT_COUNT = 10  # ignore the sparse tail when fitting


def _get(record, name):
    # JavaScript objects expose fields as attributes; dicts (in CPython tests) as items.
    try:
        return getattr(record, name)
    except AttributeError:
        return record[name]


def _bin(mag):
    return round(math.floor(mag / BIN + 1e-9) * BIN, 1)


def histogram(mags, width=0.5):
    """Counts per `width`-wide magnitude bin, as [lower bound, count] pairs."""
    counts = Counter(math.floor(m / width + 1e-9) * width for m in mags)
    return [[round(lo, 2), counts[lo]] for lo in sorted(counts)]


def gutenberg_richter(mags):
    """Fits log10 N(>= M) = a - b*M above the magnitude of completeness.

    The completeness magnitude Mc is estimated by maximum curvature: the most populated 0.1 bin.
    A b-value near 1.0 is typical for tectonic earthquakes.
    """
    bins = Counter(_bin(m) for m in mags)
    if len(bins) < 3:
        return None
    mc = max(bins, key=lambda m: (bins[m], -m))
    points = []
    cumulative = 0
    for m in sorted(bins, reverse=True):
        cumulative += bins[m]
        if m >= mc and cumulative >= MIN_FIT_COUNT:
            points.append([m, round(math.log10(cumulative), 4)])
    points.reverse()
    if len(points) < 3:
        return None
    slope, intercept = statistics.linear_regression([p[0] for p in points], [p[1] for p in points])
    return {"mc": mc, "a": round(intercept, 3), "b": round(-slope, 3), "points": points}


def summarize(quakes):
    """Summary statistics for a sequence of events with `mag`, `depth` and `region` fields."""
    mags = [float(_get(q, "mag")) for q in quakes]
    depths = [float(_get(q, "depth")) for q in quakes]
    result = {"count": len(mags)}
    if not mags:
        return result
    result["mag"] = {
        "min": min(mags),
        "max": max(mags),
        "mean": round(statistics.fmean(mags), 3),
        "quartiles": [round(q, 3) for q in statistics.quantiles(mags, n=4)] if len(mags) > 1 else [mags[0]] * 3,
    }
    result["depth"] = {
        "median": round(statistics.median(depths), 2),
        "shallowShare": round(sum(d < 70 for d in depths) / len(depths), 4),
    }
    result["histogram"] = histogram(mags)
    result["gutenbergRichter"] = gutenberg_richter(mags)
    result["topRegions"] = [[r, n] for r, n in Counter(_get(q, "region") for q in quakes).most_common(10)]
    return result
