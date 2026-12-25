"""Convert synthetic documents to Markdown with LLMiser's own converter and count tokens.

    git clone https://github.com/DevBehindYou/LLMiser && git -C LLMiser checkout dfc0196
    pip install -r LLMiser/backendN/requirements.txt python-docx reportlab pypdf tiktoken
    python benchmarks/llmiser/run.py path/to/LLMiser

LLMiser is GPL-3.0. It is run here as a separate program: none of its code is copied into this
repository or shipped with the site. Writes src/data/benchmarks/llmiser.json.

Two baselines, because "saving" depends on what you send today:
  raw markup  the document's own XML/HTML, which some pipelines paste in as is
  plain text  a bare text extraction, which is already small but loses headings and tables
"""

import html
import io
import json
import platform
import re
import subprocess
import sys
import zipfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LLMISER = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(LLMISER / "backendN"))

import tiktoken
from app.converter import NormalConverter
from docx import Document
from pypdf import PdfReader
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table

enc = tiktoken.get_encoding("o200k_base")
tokens = lambda s: len(enc.encode(s))
squash = lambda s: re.sub(r"[\s|*\\]+", "", s).lower()

DOC = {
    "title": "Warehouse safety guide",
    "sections": [
        ("Before you start", "Wear steel-toe boots and a high-visibility vest at all times. Report to the shift lead at gate 4. New starters must finish the 90-minute induction first."),
        ("Lifting limits", "Use a pallet truck for anything above the limits in the table. Two people may lift up to 40 kg together."),
        ("If something goes wrong", "Press the red stop button, then call extension 2214. Write up every incident within 24 hours using form HS-7."),
    ],
    "table": [["Item", "Limit", "Equipment"], ["Single box", "18 kg", "None"], ["Drum", "60 kg", "Drum trolley"], ["Full pallet", "900 kg", "Pallet truck"]],
}
FACTS = ["steel-toe boots", "gate 4", "90-minute", "40 kg", "2214", "24 hours", "HS-7", "18 kg", "Drum trolley", "900 kg"]


def docx_bytes():
    d = Document()
    d.add_heading(DOC["title"], 0)
    for head, body in DOC["sections"]:
        d.add_heading(head, 1)
        d.add_paragraph(body)
    t = d.add_table(rows=0, cols=3)
    for row in DOC["table"]:
        for cell, text in zip(t.add_row().cells, row):
            cell.text = text
    out = io.BytesIO()
    d.save(out)
    return out.getvalue()


def pdf_bytes():
    s, out = getSampleStyleSheet(), io.BytesIO()
    flow = [Paragraph(DOC["title"], s["Title"])]
    for head, body in DOC["sections"]:
        flow += [Paragraph(head, s["Heading1"]), Paragraph(body, s["BodyText"])]
    SimpleDocTemplate(out).build(flow + [Table(DOC["table"])])
    return out.getvalue()


def html_bytes():
    rows = "".join("<tr class='row'>" + "".join(f"<td style='padding:8px 12px;border:1px solid #ddd'>{html.escape(c)}</td>" for c in r) + "</tr>" for r in DOC["table"])
    body = "".join(f"<section class='content-block'><h2 class='heading heading--2'>{h}</h2><p class='body-text'>{b}</p></section>" for h, b in DOC["sections"])
    return f"<!doctype html><html><head><title>{DOC['title']}</title><style>.heading{{font:700 24px sans-serif}}.body-text{{line-height:1.6}}</style></head><body><nav><a href='/'>Home</a><a href='/guides'>Guides</a></nav><h1>{DOC['title']}</h1>{body}<table>{rows}</table></body></html>".encode()


def main():
    conv = NormalConverter()
    d, p, h = docx_bytes(), pdf_bytes(), html_bytes()
    docx_text = "\n".join(x.text for x in Document(io.BytesIO(d)).paragraphs)
    docx_text += "\n" + "\n".join(" ".join(c.text for c in r.cells) for r in Document(io.BytesIO(d)).tables[0].rows)
    inputs = [
        ("Word (.docx)", "docx", d, zipfile.ZipFile(io.BytesIO(d)).read("word/document.xml").decode(), docx_text),
        ("PDF (text layer)", "pdf", p, None, "\n".join(x.extract_text() for x in PdfReader(io.BytesIO(p)).pages)),
        ("Web page (.html)", "html", h, h.decode(), re.sub(r"\s+", " ", re.sub(r"<style.*?</style>|<[^>]+>", " ", h.decode()))),
    ]
    rows = []
    for name, ext, data, markup, plain in inputs:
        md, _note = conv.convert(data, ext, filename=f"guide.{ext}", title=DOC["title"])
        rows.append(
            {
                "name": name,
                "markdown": md,
                "tokensMarkup": tokens(markup) if markup else None,
                "tokensPlain": tokens(plain),
                "tokensMarkdown": tokens(md),
                "headingsKept": sum(bool(re.search(rf"^#+ .*{re.escape(t)}", md, re.M)) for t, _ in DOC["sections"]),
                "headings": len(DOC["sections"]),
                # A row is kept if one line holds all its cells and is still a Markdown table row.
                "tableRowsKept": sum(
                    any(line.count("|") >= 2 and all(squash(c) in squash(line) for c in row) for line in md.split("\n"))
                    for row in DOC["table"]
                ),
                "tableRows": len(DOC["table"]),
                "factsLost": [f for f in FACTS if squash(f) not in squash(md)],
                "facts": len(FACTS),
            }
        )
        print({k: v for k, v in rows[-1].items() if k != "markdown"})
    result = {
        "tool": "LLMiser",
        "version": subprocess.check_output(["git", "-C", str(LLMISER), "rev-parse", "--short=7", "HEAD"], text=True).strip(),
        "license": "GPL-3.0, run as a separate program; no code included here",
        "tokenizer": "o200k_base",
        "ranOn": str(date.today()),
        "machine": f"CPU only, {platform.machine()}, Python {platform.python_version()}",
        "command": "python benchmarks/llmiser/run.py path/to/LLMiser",
        "documents": rows,
    }
    (ROOT / "src/data/benchmarks/llmiser.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")


main()
