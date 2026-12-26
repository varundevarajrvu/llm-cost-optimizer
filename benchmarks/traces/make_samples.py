"""Write one synthetic week of LLM calls in three export shapes for the importer.

    python benchmarks/traces/make_samples.py

These are fixtures, not real traffic, and were not exported from a live Langfuse or Helicone
account: the column names follow each project's open-source export code. The same calls go into
all three files, so the importer must produce the same workload from each. Costs are the list
prices in src/data/pricing.ts.
"""

import csv
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "public" / "samples"
START = datetime(2026, 12, 14, tzinfo=timezone.utc)
rng = random.Random(7)

# name, model, calls, input, cached share of input, output, USD per 1M: in, cached, out
JOBS = [
    ("support-bot", "gpt-4o-2024-08-06", 180, 3000, 0.6, 300, 2.5, 1.25, 10.0),
    ("ticket-tagging", "claude-opus-5-5", 140, 800, 0.0, 20, 4.0, 0.2, 20.0),
    ("docs-search", "gemini-4-hydrogen", 60, 4200, 0.0, 420, 1.5, 0.075, 7.5),
]


def calls():
    out = []
    for name, model, n, tokens_in, cached, tokens_out, p_in, p_cached, p_out in JOBS:
        for i in range(n):
            tin = round(tokens_in * rng.uniform(0.8, 1.2))
            read = round(tin * cached * rng.uniform(0.85, 1.15))
            tout = max(1, round(tokens_out * rng.uniform(0.7, 1.3)))
            cost = ((tin - read) * p_in + read * p_cached + tout * p_out) / 1e6
            at = START + timedelta(seconds=rng.uniform(0, 7 * 86400 - 60))
            out.append((at, name, model, tin, read, tout, cost, i))
    out.sort()
    return out


def iso(at):
    return at.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = calls()
    with open(OUT / "langfuse-sample.csv", "w", newline="") as f:
        w = csv.writer(f, quoting=csv.QUOTE_ALL, lineterminator="\n")
        w.writerow("id traceId type startTime endTime name model inputUsage outputUsage totalUsage usageDetails totalCost level".split())
        for n, (at, name, model, tin, read, tout, cost, _) in enumerate(rows):
            details = {"input": tin - read, "output": tout, "total": tin + tout}
            if read:
                details["input_cached_tokens"] = read
            else:
                details["input_cached_tokens"] = 0
            end = at + timedelta(seconds=1.4)
            # The parent span repeats the usage of the call inside it; importing both doubles it.
            if n % 10 == 0:
                w.writerow([f"span-{n}", f"tr-{n}", "SPAN", iso(at), iso(end), name, "", "", "", "", "{}", "", "DEFAULT"])
            w.writerow([f"obs-{n}", f"tr-{n}", "GENERATION", iso(at), iso(end), name, model, tin, tout, tin + tout, json.dumps(details), f"{cost:.8f}", "DEFAULT"])
    with open(OUT / "helicone-sample.jsonl", "w") as f:
        for n, (at, name, model, tin, read, tout, cost, _) in enumerate(rows):
            f.write(json.dumps({
                "request_id": f"req-{n}",
                "request_created_at": iso(at),
                "request_model": model,
                "prompt_tokens": tin,
                "completion_tokens": tout,
                "prompt_cache_read_tokens": read,
                "cost": round(cost, 8),
                "request_properties": {"Feature": name},
            }) + "\n")
    with open(OUT / "generic-sample.csv", "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow("id timestamp feature model input_tokens cached_tokens output_tokens cost_usd".split())
        for n, (at, name, model, tin, read, tout, cost, _) in enumerate(rows):
            w.writerow([f"call-{n}", iso(at), name, model, tin, read, tout, f"{cost:.8f}"])
    print(f"{len(rows)} calls written to {OUT}")


main()
