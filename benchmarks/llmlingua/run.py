"""Compress the synthetic prompts with Microsoft's LLMLingua-2 and record what survived.

    pip install llmlingua==0.2.2 "transformers<5" torch tiktoken
    python benchmarks/llmlingua/run.py

Writes src/data/benchmarks/llmlingua.json, which the Compression Lab displays. The check is
deterministic: a fact counts as kept only if its exact text is still in the compressed prompt.
It does not measure answer quality; that needs your own prompts and your own model.
"""

import json
import platform
import re
import time
from datetime import date
from importlib.metadata import version
from pathlib import Path

import tiktoken
from llmlingua import PromptCompressor

ROOT = Path(__file__).resolve().parents[2]
MODEL = "microsoft/llmlingua-2-bert-base-multilingual-cased-meetingbank"
RATES = [0.8, 0.65, 0.5, 0.35]

enc = tiktoken.get_encoding("o200k_base")
tokens = lambda s: len(enc.encode(s))
squash = lambda s: re.sub(r"\s+", "", s).lower()


FORCE = ["\n", ".", ":", "?", "!"]
# Dropping one of these can reverse a rule while every fact still survives.
NEGATIONS = ["not", "no", "never", "without", "cannot"]
negations = lambda s: len(re.findall(r"\b(?:" + "|".join(NEGATIONS) + r")\b", s, re.I))


def main():
    tasks = json.loads((ROOT / "benchmarks/workloads/prompts.json").read_text())["tasks"]
    compressor = PromptCompressor(MODEL, use_llmlingua2=True, device_map="cpu")
    runs = []
    for rate, keep_negations in [(r, False) for r in RATES] + [(0.65, True)]:
        rows = []
        for t in tasks:
            start = time.perf_counter()
            out = compressor.compress_prompt(
                t["text"], rate=rate, force_tokens=FORCE + (NEGATIONS if keep_negations else []), force_reserve_digit=True
            )["compressed_prompt"]
            ms = round((time.perf_counter() - start) * 1000)
            lost = [f for f in t["facts"] if squash(f) not in squash(out)]
            rows.append(
                {
                    "id": t["id"],
                    "kind": t["kind"],
                    "original": t["text"],
                    "compressed": out,
                    "tokensBefore": tokens(t["text"]),
                    "tokensAfter": tokens(out),
                    "ms": ms,
                    "facts": len(t["facts"]),
                    "lost": lost,
                    "negations": negations(t["text"]),
                    "negationsKept": negations(out),
                }
            )
        runs.append({"targetRate": rate, "keepNegations": keep_negations, "tasks": rows})
        kept = sum(r["facts"] - len(r["lost"]) for r in rows)
        print(rate, keep_negations, sum(r["negationsKept"] for r in rows), sum(r["negations"] for r in rows), sum(r["tokensBefore"] for r in rows), sum(r["tokensAfter"] for r in rows), kept, sum(r["facts"] for r in rows))
    result = {
        "tool": "LLMLingua-2",
        "version": version("llmlingua"),
        "model": MODEL,
        "tokenizer": "o200k_base",
        "ranOn": str(date.today()),
        "machine": f"CPU only, {platform.machine()}, Python {platform.python_version()}",
        "command": "python benchmarks/llmlingua/run.py",
        "runs": runs,
    }
    (ROOT / "src/data/benchmarks/llmlingua.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")


main()
