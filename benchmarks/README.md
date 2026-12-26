# Benchmarks

Offline experiments with the open-source tools the site talks about. They run on your machine, never on the website, which only displays the JSON they write to `src/data/benchmarks/`.

| Script                   | Tool                                                                 | Licence | Result shown in     |
| ------------------------ | -------------------------------------------------------------------- | ------- | ------------------- |
| `llmlingua/run.py`       | [LLMLingua-2](https://github.com/microsoft/LLMLingua) 0.2.2          | MIT     | Shorter prompts lab |
| `llmiser/run.py`         | [LLMiser](https://github.com/DevBehindYou/LLMiser), commit `dfc0196` | GPL-3.0 | Shorter prompts lab |
| `gptcache/replay.py`     | [GPTCache](https://github.com/zilliztech/GPTCache) 0.1.44            | MIT     | Response cache lab  |
| `traces/make_samples.py` | none: writes made-up exports in the Langfuse and Helicone formats    | –       | Import usage        |

## Run them

Give each tool its own virtual environment; their dependencies conflict. The exact install line is at the top of each script.

```bash
python -m venv .venv-lingua && . .venv-lingua/bin/activate
pip install llmlingua==0.2.2 "transformers<5" torch tiktoken
python benchmarks/llmlingua/run.py
```

LLMLingua and GPTCache download model weights the first time. The GPTCache sweep takes about two minutes on a CPU.

## What they found (25 December 2026)

**LLMLingua-2**, six prompts, 1,292 tokens:

| Target kept                 | Tokens | Facts kept | Negations kept |
| --------------------------- | ------ | ---------- | -------------- |
| 80%                         | 1,049  | 51 of 51   | 13 of 13       |
| 65%                         | 842    | 51 of 51   | 10 of 13       |
| 50%                         | 651    | 46 of 51   | 7 of 13        |
| 35%                         | 469    | 42 of 51   | 2 of 13        |
| 65%, told to keep negations | 842    | 51 of 51   | 13 of 13       |

The first version of this test only checked facts, and 65% looked perfect. It had turned "do not make something up" into "make something up". Count the negations.

**GPTCache**, 50 labelled questions replayed in order:

| Similarity threshold | Hits | Wrong hits |
| -------------------- | ---- | ---------- |
| 0.6                  | 47   | 38         |
| 0.7                  | 37   | 19         |
| 0.8                  | 31   | 9          |
| 0.85                 | 26   | 6          |
| 0.9                  | 20   | 1          |
| 0.95                 | 13   | 0          |
| 0.98                 | 8    | 0          |

Exact matching alone gets 8. A lookup took about 175 ms on a CPU.

**LLMiser**, one refund policy in three formats: Word went from 1,602 tokens of markup to 160, HTML from 572 to 173, with headings and table intact. The PDF kept every fact and lost its headings and table.

## Limits

- The prompts, questions and traces were written for this project. They are small and synthetic, so they show how each tool fails, not how often it will on your data.
- "Kept" means the exact text is still there. None of this measures answer quality.
- LLMiser is GPL-3.0. We run it as a separate program and include none of its code.
