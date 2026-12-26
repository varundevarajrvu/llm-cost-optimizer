"""Replay 50 labelled questions through GPTCache at several similarity thresholds.

    pip install gptcache==0.1.44 onnxruntime faiss-cpu "transformers<5" sqlalchemy
    python benchmarks/gptcache/replay.py

Each question is looked up first. On a miss, its correct answer (the intent label) is stored,
as a real cache would store the model's reply. A hit is false when the stored answer belongs to
a different intent. Writes src/data/benchmarks/gptcache.json for the Cache Lab.
"""

import json
import platform
import tempfile
import time
from datetime import date
from importlib.metadata import version
from pathlib import Path

from gptcache import Cache, Config
from gptcache.adapter.api import get, put
from gptcache.embedding import Onnx
from gptcache.manager import CacheBase, VectorBase, get_data_manager
from gptcache.processor.pre import get_prompt
from gptcache.similarity_evaluation.distance import SearchDistanceEvaluation

ROOT = Path(__file__).resolve().parents[2]
THRESHOLDS = [0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 0.98]


def replay(questions, onnx, threshold):
    # Not a TemporaryDirectory: GPTCache writes its index again when Python exits.
    d = tempfile.mkdtemp()
    store = Cache()
    store.init(
        pre_embedding_func=get_prompt,
        embedding_func=onnx.to_embeddings,
        data_manager=get_data_manager(
            CacheBase("sqlite", sql_url=f"sqlite:///{d}/c.db"),
            VectorBase("faiss", dimension=onnx.dimension, index_path=f"{d}/f.index"),
        ),
        similarity_evaluation=SearchDistanceEvaluation(),
        config=Config(similarity_threshold=threshold),
    )
    rows, times = [], []
    for intent, text, *_ in questions:
        start = time.perf_counter()
        answer = get(text, cache_obj=store)
        times.append((time.perf_counter() - start) * 1000)
        if answer is None:
            put(text, intent, cache_obj=store)
            rows.append("miss")
        else:
            rows.append("hit" if answer == intent else f"false:{answer}")
    store.data_manager.close()
    times.sort()
    return {
        "threshold": threshold,
        "outcomes": rows,
        "hits": sum(r != "miss" for r in rows),
        "falseHits": sum(r.startswith("false") for r in rows),
        "lookupMsP50": round(times[len(times) // 2], 1),
    }


def main():
    raw = json.loads((ROOT / "benchmarks/workloads/questions.json").read_text())["questions"]
    onnx = Onnx()
    onnx.to_embeddings("warm up")
    seen, exact = set(), 0
    for _, text, *_ in raw:
        key = " ".join(text.lower().split())
        exact += key in seen
        seen.add(key)
    sweep = [replay(raw, onnx, t) for t in THRESHOLDS]
    for s in sweep:
        print(s["threshold"], s["hits"], s["falseHits"], s["lookupMsP50"])
    result = {
        "tool": "GPTCache",
        "version": version("gptcache"),
        "model": "GPTCache/paraphrase-albert-onnx",
        "store": f"SQLite + FAISS {version('faiss-cpu')}",
        "ranOn": str(date.today()),
        "machine": f"CPU only, {platform.machine()}, Python {platform.python_version()}",
        "command": "python benchmarks/gptcache/replay.py",
        "exactHits": exact,
        "questions": [{"intent": q[0], "text": q[1], "trap": len(q) > 2} for q in raw],
        "sweep": sweep,
    }
    (ROOT / "src/data/benchmarks/gptcache.json").write_text(json.dumps(result, indent=2) + "\n")


main()
