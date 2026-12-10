#!/usr/bin/env python3
"""Check the standards checklist and this repository's own evidence (WS12 v1).

Usage:
    python scripts/check_standards_evidence.py [--phase P1] [--report-only] [--root .]

Standard library only. The same file is used in builder-agent-backend and
builder-agent-frontend, so both repositories apply the same rules and print
the same checklist digest. It checks:

- standards/checklist.json: the item schema (standards-item/1), unique ids,
  every required family, known source ids, and quotes of at most 25 words
  that are marked in the licence note;
- standards/sources.json: a seen date and a read/snippet tag for every
  source; sources older than the re-check interval are listed as warnings,
  with the items that cite them;
- standards/builder-self.json: no certification words, the digest of the
  checklist it was written for, resolvable evidence references, and the phase
  gate: every must item of the phase that is not "not applicable" needs met
  or partial evidence with a resolvable reference, or an approved waiver for
  that phase.

The phase gates are not defined by the file they check. This script pins, per
repository (``REVIEWED_GATES``), the plan's must list of each phase, the items
the repository may mark not applicable, and the approved waivers: a
builder-self.json may add must items but never drop a pinned one, may mark only
the pinned items not applicable (with a real reason), and may waive only a
pinned waiver, whose ADR names the item and its phases and which closes in the
next phase. Changing these lists is a change to this reviewed script; the gate
line prints their sha256. A --phase earlier than builder-self.json's
current_phase is refused, so a CI pin cannot keep checking an old phase.

The first four output lines are fixed (the PR template copies them). Exit
code 1 on any problem; 0 with --report-only, which still prints every problem.

This is checklist evidence, not certification. A resolvable reference proves
that the cited test, file, CI step or ADR exists, not that it supports the
claim. The checklist digest is taken over the file with line endings
normalised to LF, so a Windows checkout and a Linux CI runner agree.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
from pathlib import Path, PurePosixPath

CHECKLIST = "standards/checklist.json"
SOURCES = "standards/sources.json"
BUILDER_SELF = "standards/builder-self.json"
WORKFLOW = ".github/workflows/verify.yml"
ADR_DIR = "docs/adr"

PHASES = ("P0", "P1", "P2", "P3", "P4")
GATE_PHASES = ("P1", "P2", "P3", "P4")
FIXED_FAMILIES = {
    "WA": ["WA-%02d" % n for n in range(1, 39)],
    "IBM-I": ["IBM-I%02d" % n for n in range(1, 19)],
    "IBM-EDT": ["IBM-EDT-01"],
    "IBM-AI": ["IBM-AI-01"],
    "OWASP-WEB": ["OWASP-WEB-A%02d" % n for n in range(1, 11)],
    "OWASP-LLM": ["OWASP-LLM%02d" % n for n in range(1, 11)],
    "MCP": ["MCP-%02d" % n for n in range(1, 9)],
    "FE": ["FE-%02d" % n for n in range(1, 11)],
    "API": ["API-%02d" % n for n in range(1, 15)],
}
# One item per entry of the OWASP agentic list read, numbered from 01.
OPEN_FAMILIES = {"OWASP-AGENT": "OWASP-AGENT-%02d"}
ITEM_KEYS = (
    "id",
    "family",
    "title",
    "check_question",
    "applies_to",
    "stages",
    "level",
    "method",
    "evidence_types",
    "builder_controls",
    "sources",
    "source_ref",
    "licence_note",
)
OPTIONAL_ITEM_KEYS = ("source_status",)
APPLIES_TO = ("builder_self", "built_systems", "both")
STAGES = ("plan", "design", "build", "review", "release", "operate")
LEVELS = ("must", "should")
METHODS = ("automated", "agent_judged", "human")
EVIDENCE_TYPES = (
    "test_id",
    "runner_evidence_id",
    "file_ref",
    "adr_id",
    "decision_record_id",
    "artifact_id",
    "metric",
)
EVIDENCE_STATUSES = ("met", "partial", "not_met", "not_assessed")
SOURCE_KEYS = ("id", "title", "url", "publisher", "licence", "seen", "status", "notes")
SOURCE_STATUSES = ("read", "snippet")
QUOTE_PREFIX = "quote ≤25 words: "
MAX_QUOTE_WORDS = 25
QUOTE_MARKS = ('"', "“", "”")
BANNED_WORDS = (
    "compliant",
    "compliance",
    "certified",
    "production-ready",
    "Well-Architected certified",
    "IBM-approved",
)
TEST_SUFFIXES = (".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")
# A test reference names a test function of a test file: tests/test_*.py
# (backend) or a *.test.* / *.spec.* file (frontend), never other code.
PYTHON_TEST_FILE = re.compile(r"test_[A-Za-z0-9_]*\.py")
SCRIPT_TEST_FILE = re.compile(r".+\.(?:test|spec)\.(?:ts|tsx|js|jsx|mjs|cjs)")
HEX64 = re.compile(r"[0-9a-f]{64}")
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
ADR_ID = re.compile(r"ADR-\d{4}")
SOURCE_ID = re.compile(r"[a-z0-9][a-z0-9-]{1,79}")
MIN_REASON_CHARS = 20
MIN_REASON_WORDS = 3

# The reviewed gates (docs/DEFINITION_OF_DONE.md; plan WS12, "Builder's own
# definition of done"). builder-self.json cannot change them: it may add must
# items, never drop these; mark only these items not applicable; and waive only
# these waivers ((item, phase) -> (ADR, closes in)). A phase without a pinned
# list here cannot be gated until this reviewed script adds one.
_BACKEND_P1 = [
    "WA-07", "WA-12", "WA-13", "WA-19", "WA-22", "WA-24", "WA-26", "WA-27",
    "WA-33", "WA-36", "WA-37", "IBM-I13", "IBM-I14", "OWASP-LLM01",
    "OWASP-LLM06", "API-01",
]
_BACKEND_P2 = _BACKEND_P1 + [
    "WA-09", "IBM-I02", "WA-10", "IBM-I03", "IBM-I06", "IBM-I08", "WA-14", "WA-21",
]
_BACKEND_P3 = _BACKEND_P2 + ["WA-15", "WA-16", "IBM-I18"]
_BACKEND_P4 = _BACKEND_P3 + ["MCP-%02d" % n for n in range(1, 9)] + [
    "WA-28", "WA-30", "WA-38", "IBM-I15",
]
_FRONTEND_ITEMS = ["FE-%02d" % n for n in range(1, 11)]
_BACKEND_ONLY = [
    "WA-07", "WA-19", "WA-22", "WA-24", "WA-26", "WA-27", "WA-33", "IBM-I14",
    "OWASP-LLM06", "API-01",
]
REVIEWED_GATES = {
    "builder-agent-backend": {
        "must": {"P1": _BACKEND_P1, "P2": _BACKEND_P2, "P3": _BACKEND_P3, "P4": _BACKEND_P4},
        "not_applicable": _FRONTEND_ITEMS,
        "waivers": {
            "WA-26@P1": ["ADR-0001", "P2"],
            "WA-33@P1": ["ADR-0002", "P2"],
        },
    },
    "builder-agent-frontend": {
        "must": {
            "P1": ["WA-12", "WA-13", "WA-36", "WA-37", "IBM-I13", "OWASP-LLM01"]
            + _FRONTEND_ITEMS,
        },
        "not_applicable": _BACKEND_ONLY,
        "waivers": {},
    },
}
REVIEWED_GATES_SHA256 = hashlib.sha256(
    json.dumps(REVIEWED_GATES, sort_keys=True, separators=(",", ":")).encode("utf-8")
).hexdigest()


class Report:
    def __init__(self):
        self.problems = []
        self.warnings = []
        self.lines = []

    def problem(self, text):
        self.problems.append(text)

    def warning(self, text):
        self.warnings.append(text)


def normalised_bytes(path):
    return path.read_bytes().replace(b"\r\n", b"\n")


def file_sha256(path):
    return hashlib.sha256(normalised_bytes(path)).hexdigest()


class DuplicateKey(ValueError):
    pass


def unique_keys(pairs):
    """object_pairs_hook: a repeated key would silently keep only its last
    value, so what a reviewer reads first would not be what is gated."""
    value = {}
    for key, item in pairs:
        if key in value:
            raise DuplicateKey(key)
        value[key] = item
    return value


def load_json(root, name, report):
    path = root / name
    try:
        return json.loads(normalised_bytes(path).decode("utf-8"), object_pairs_hook=unique_keys)
    except FileNotFoundError:
        report.problem("%s is missing" % name)
    except DuplicateKey as error:
        report.problem("%s repeats the key %r" % (name, error.args[0]))
    except (OSError, UnicodeDecodeError, ValueError) as error:
        report.problem("%s is not valid UTF-8 JSON (%s)" % (name, error))
    return None


def plain_words(text):
    """Lower case with hyphens and underscores as spaces and single spaces, so
    "Production ready", "IBM approved" and "production-ready" read alike."""
    return " ".join(re.sub(r"[-_]+", " ", text.lower()).split())


def real_reason(text):
    return (
        is_text(text, 300)
        and len(text.strip()) >= MIN_REASON_CHARS
        and len(re.findall(r"[A-Za-z]{2,}", text)) >= MIN_REASON_WORDS
    )


def phase_number(phase):
    return PHASES.index(phase)


def is_text(value, limit=None):
    if not isinstance(value, str) or not value.strip():
        return False
    return limit is None or len(value) <= limit


def check_sources(data, today, report):
    """Known sources by id; problems and stale-source warnings are recorded."""
    sources = {}
    if not isinstance(data, dict) or data.get("schema") != "standards-sources/1":
        report.problem("sources.json is not standards-sources/1")
        return sources, 0
    recheck = data.get("recheck_days")
    if type(recheck) is not int or recheck < 1:
        report.problem("sources.json recheck_days must be a positive whole number")
        recheck = 0
    entries = data.get("sources")
    if not isinstance(entries, list) or not entries:
        report.problem("sources.json lists no sources")
        return sources, recheck
    for entry in entries:
        if not isinstance(entry, dict):
            report.problem("sources.json has an entry that is not an object")
            continue
        source_id = entry.get("id")
        if not isinstance(source_id, str) or not SOURCE_ID.fullmatch(source_id):
            report.problem("sources.json has an entry with an invalid id: %r" % (source_id,))
            continue
        if source_id in sources:
            report.problem("sources.json repeats source %s" % source_id)
            continue
        sources[source_id] = entry
        if set(entry) != set(SOURCE_KEYS):
            report.problem(
                "source %s must have exactly the keys %s" % (source_id, ", ".join(SOURCE_KEYS))
            )
        for key in ("title", "publisher", "licence"):
            if not is_text(entry.get(key), 300):
                report.problem("source %s has no %s" % (source_id, key))
        url = entry.get("url")
        if not isinstance(url, str) or not (url.startswith("https://") or url.startswith("repo:")):
            report.problem("source %s needs an https:// or repo: url" % source_id)
        if entry.get("status") not in SOURCE_STATUSES:
            report.problem("source %s needs the tag read or snippet" % source_id)
        if not isinstance(entry.get("notes"), str):
            report.problem("source %s needs a notes text (it may be empty)" % source_id)
        seen = entry.get("seen")
        if not isinstance(seen, str) or not DATE.fullmatch(seen):
            report.problem("source %s needs a seen date as YYYY-MM-DD" % source_id)
            continue
        try:
            seen_date = dt.date.fromisoformat(seen)
        except ValueError:
            report.problem("source %s has an impossible seen date %s" % (source_id, seen))
            continue
        if seen_date > today + dt.timedelta(days=1):
            report.problem("source %s has a seen date in the future (%s)" % (source_id, seen))
    return sources, recheck


def stale_source_warnings(sources, items, recheck, today):
    """Sources seen more than ``recheck`` days ago, with the items citing them."""
    warnings = []
    if not recheck:
        return warnings
    for source_id, entry in sources.items():
        seen = entry.get("seen")
        try:
            age = (today - dt.date.fromisoformat(seen)).days
        except (TypeError, ValueError):
            continue
        if age > recheck:
            citing = sorted(
                item_id
                for item_id, item in items.items()
                if source_id in (item.get("sources") or [])
            )
            warnings.append(
                "source %s was seen %s, %d days ago (re-check every %d days); items: %s"
                % (source_id, seen, age, recheck, ", ".join(citing) or "none")
            )
    return warnings


def expected_family_ids(family, present):
    if family in FIXED_FAMILIES:
        return FIXED_FAMILIES[family]
    count = len(present)
    return [OPEN_FAMILIES[family] % n for n in range(1, count + 1)]


def check_item(item, sources, report):
    item_id = item.get("id")
    keys = set(item)
    missing = [key for key in ITEM_KEYS if key not in keys]
    extra = sorted(keys - set(ITEM_KEYS) - set(OPTIONAL_ITEM_KEYS))
    if missing:
        report.problem("%s misses %s" % (item_id, ", ".join(missing)))
    if extra:
        report.problem("%s has unknown keys %s" % (item_id, ", ".join(extra)))
    for key, limit in (("title", 120), ("check_question", 400)):
        value = item.get(key)
        if not is_text(value, limit) or "\n" in value or "\r" in value:
            report.problem("%s needs a one-line %s of at most %d characters" % (item_id, key, limit))
        elif any(mark in value for mark in QUOTE_MARKS):
            report.problem(
                "%s %s contains quotation marks: quoted text belongs in licence_note"
                % (item_id, key)
            )
    question = item.get("check_question")
    if isinstance(question, str) and not question.rstrip().endswith("?"):
        report.problem("%s check_question must end with a question mark" % item_id)
    if item.get("applies_to") not in APPLIES_TO:
        report.problem("%s applies_to must be one of %s" % (item_id, ", ".join(APPLIES_TO)))
    for key, allowed in (("stages", STAGES), ("evidence_types", EVIDENCE_TYPES)):
        values = item.get(key)
        if (
            not isinstance(values, list)
            or not values
            or len(values) != len(set(map(str, values)))
            or any(value not in allowed for value in values)
        ):
            report.problem("%s %s must be a non-empty subset of %s" % (item_id, key, ", ".join(allowed)))
    if item.get("level") not in LEVELS:
        report.problem("%s level must be must or should" % item_id)
    if item.get("method") not in METHODS:
        report.problem("%s method must be one of %s" % (item_id, ", ".join(METHODS)))
    controls = item.get("builder_controls")
    if not isinstance(controls, list) or not all(is_text(c, 300) for c in controls):
        report.problem("%s builder_controls must be a list of short texts" % item_id)
    cited = item.get("sources")
    if not isinstance(cited, list) or not cited or not all(isinstance(s, str) for s in cited):
        report.problem("%s needs at least one source id" % item_id)
        cited = []
    for source_id in cited:
        if source_id not in sources:
            report.problem("%s cites unknown source %s" % (item_id, source_id))
    reference = item.get("source_ref")
    if reference is not None and not is_text(reference, 120):
        report.problem("%s source_ref must be a short label or null" % item_id)
    note = item.get("licence_note")
    if note == "paraphrase":
        pass
    elif isinstance(note, str) and note.startswith(QUOTE_PREFIX):
        words = note[len(QUOTE_PREFIX):].split()
        if not words or len(words) > MAX_QUOTE_WORDS:
            report.problem(
                "%s quotes %d words; a marked quote has 1 to %d words"
                % (item_id, len(words), MAX_QUOTE_WORDS)
            )
    else:
        report.problem(
            "%s licence_note must be 'paraphrase' or a marked quote of at most %d words"
            % (item_id, MAX_QUOTE_WORDS)
        )
    status = item.get("source_status", None)
    if "source_status" in item and status != "snippet":
        report.problem("%s source_status may only be snippet" % item_id)
    known = [sources[s] for s in cited if s in sources]
    if known and all(s.get("status") == "snippet" for s in known) and status != "snippet":
        report.problem(
            "%s rests only on snippet sources but is presented as read; mark it source_status snippet"
            % item_id
        )


def check_checklist(data, sources, report):
    items = {}
    if not isinstance(data, dict) or data.get("schema") != "standards-checklist/1":
        report.problem("checklist.json is not standards-checklist/1")
        return items
    if not is_text(data.get("version"), 80):
        report.problem("checklist.json has no version")
    raw = data.get("items")
    if not isinstance(raw, list) or not raw:
        report.problem("checklist.json lists no items")
        return items
    by_family = {}
    for item in raw:
        if not isinstance(item, dict) or not is_text(item.get("id"), 40):
            report.problem("checklist.json has an item without an id")
            continue
        item_id = item["id"]
        if item_id in items:
            report.problem("checklist.json repeats item %s" % item_id)
            continue
        items[item_id] = item
        check_item(item, sources, report)
        family = item.get("family")
        if family not in FIXED_FAMILIES and family not in OPEN_FAMILIES:
            report.problem("%s has unknown family %r" % (item_id, family))
            continue
        by_family.setdefault(family, []).append(item_id)
    for family in list(FIXED_FAMILIES) + list(OPEN_FAMILIES):
        present = by_family.get(family, [])
        expected = expected_family_ids(family, present)
        if not present:
            report.problem("required family %s is missing" % family)
            continue
        lost = [i for i in expected if i not in present]
        stray = [i for i in present if i not in expected]
        if lost:
            report.problem("family %s misses %s" % (family, ", ".join(lost)))
        if stray:
            report.problem("family %s has unexpected ids %s" % (family, ", ".join(stray)))
    return items


def workflow_step_names(root):
    """The names of the steps in the workflow's ``steps:`` lists: the ``name``
    key of a step item, never the workflow title, a job name or an input such
    as an uploaded artifact's ``name``."""
    path = root / WORKFLOW
    try:
        text = normalised_bytes(path).decode("utf-8")
    except (OSError, UnicodeDecodeError):
        return set()
    names = set()
    steps_indent = item_indent = None
    for line in text.split("\n"):
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(line) - len(line.lstrip(" \t"))
        if steps_indent is not None and indent <= steps_indent and not (
            stripped.startswith("-") and indent == steps_indent
        ):
            steps_indent = item_indent = None
        if re.fullmatch(r"steps:", stripped):
            steps_indent, item_indent = indent, None
            continue
        if steps_indent is None:
            continue
        if stripped.startswith("- ") and item_indent is None:
            item_indent = indent
        match = None
        if indent == item_indent:
            match = re.fullmatch(r"-[ \t]+name:[ \t]*(.+?)", stripped)
        elif item_indent is not None and indent == item_indent + 2:
            match = re.fullmatch(r"name:[ \t]*(.+?)", stripped)
        if match:
            name = match.group(1)
            if len(name) >= 2 and name[0] == name[-1] and name[0] in "'\"":
                name = name[1:-1]
            names.add(name)
    return names


def safe_path(root, relative):
    """The file a reference names, if it is a plain relative path inside root."""
    if not isinstance(relative, str) or not relative or "\\" in relative:
        return None
    pure = PurePosixPath(relative)
    if pure.is_absolute() or ".." in pure.parts or re.match(r"^[A-Za-z]:", relative):
        return None
    target = (root / relative).resolve()
    try:
        target.relative_to(root.resolve())
    except ValueError:
        return None
    return target if target.is_file() else None


def unresolved(root, ref, step_names):
    """None when ``ref`` resolves; otherwise the reason it does not."""
    if not isinstance(ref, str) or not ref or len(ref) > 300:
        return "is not a reference text"
    kind, sep, value = ref.partition(":")
    if not sep or not value:
        return "has no kind (test:, file:, ci:, adr: or doc:)"
    if kind == "test":
        path, sep, name = value.partition("::")
        if not sep or not name.strip():
            return "must read test:<path>::<name>"
        target = safe_path(root, path)
        if target is None:
            return "names a file that does not exist: %s" % path
        if target.suffix.lower() not in TEST_SUFFIXES:
            return "must point at a Python, TypeScript or JavaScript test file"
        parts = PurePosixPath(path).parts
        if target.suffix.lower() == ".py":
            if not (
                len(parts) >= 2
                and parts[0] == "tests"
                and PYTHON_TEST_FILE.fullmatch(parts[-1])
                and name.startswith("test")
            ):
                return "must name a test function in a tests/test_*.py file"
        elif not SCRIPT_TEST_FILE.fullmatch(parts[-1]):
            return "must name a test in a *.test.* or *.spec.* file"
        text = normalised_bytes(target).decode("utf-8", errors="replace")
        if target.suffix.lower() == ".py":
            pattern = r"^[ \t]*(?:async[ \t]+)?def[ \t]+" + re.escape(name) + r"[ \t]*\("
            found = re.search(pattern, text, re.M)
        else:
            pattern = r"\b(?:it|test)[ \t]*\([ \t]*(['\"`])" + re.escape(name) + r"\1"
            found = re.search(pattern, text)
        return None if found else "names a test that %s does not contain" % path
    if kind in ("file", "doc"):
        return None if safe_path(root, value) is not None else "names a missing file"
    if kind == "ci":
        return None if value in step_names else "names no step in %s" % WORKFLOW
    if kind == "adr":
        if not ADR_ID.fullmatch(value):
            return "must read adr:ADR-NNNN"
        found = sorted((root / ADR_DIR).glob(value + "-*.md"))
        return None if found else "names an ADR with no file in %s" % ADR_DIR
    return "has an unknown kind %r" % kind


def check_builder_self(data, root, items, checklist_hash, report):
    """Validated parts of builder-self.json (empty parts when invalid)."""
    view = {
        "repository": "unknown",
        "current_phase": None,
        "gates": {},
        "not_applicable": {},
        "evidence": {},
        "waivers": [],
    }
    if not isinstance(data, dict) or data.get("schema") != "builder-self/1":
        report.problem("builder-self.json is not builder-self/1")
        return view
    if is_text(data.get("repository"), 120):
        view["repository"] = data["repository"]
        if data["repository"] not in REVIEWED_GATES:
            report.problem(
                "builder-self.json names repository %r, which has no reviewed gates "
                "in this script (%s)" % (data["repository"], ", ".join(sorted(REVIEWED_GATES)))
            )
    else:
        report.problem("builder-self.json has no repository name")
    reviewed = REVIEWED_GATES.get(view["repository"], {})
    if data.get("current_phase") in PHASES:
        view["current_phase"] = data["current_phase"]
    else:
        report.problem("builder-self.json current_phase must be one of %s" % ", ".join(PHASES))
    recorded = data.get("checklist_sha256")
    if not isinstance(recorded, str) or not HEX64.fullmatch(recorded):
        report.problem("builder-self.json checklist_sha256 must be 64 hex characters")
    elif checklist_hash and recorded != checklist_hash:
        report.problem(
            "builder-self.json was written for checklist sha256 %s, not %s"
            % (recorded, checklist_hash)
        )
    gates = data.get("phase_gates")
    if not isinstance(gates, dict):
        report.problem("builder-self.json phase_gates must be an object")
        gates = {}
    for phase, gate in gates.items():
        if phase not in GATE_PHASES:
            report.problem("phase_gates has an unknown phase %r" % phase)
            continue
        must = gate.get("must") if isinstance(gate, dict) else None
        if not isinstance(must, list) or len(must) != len(set(map(str, must))):
            report.problem("phase_gates %s must hold a list of distinct item ids" % phase)
            continue
        unknown = [i for i in must if i not in items]
        if unknown:
            report.problem("phase_gates %s names unknown items %s" % (phase, ", ".join(map(str, unknown))))
        view["gates"][phase] = [i for i in must if i in items]
    skippable = set(reviewed.get("not_applicable") or ())
    for entry in data.get("not_applicable") or []:
        item_id = entry.get("item") if isinstance(entry, dict) else None
        if item_id not in items:
            report.problem("not_applicable names an unknown item %r" % (item_id,))
        elif not real_reason(entry.get("reason")):
            report.problem(
                "not_applicable %s needs a reason (at least %d characters and %d words)"
                % (item_id, MIN_REASON_CHARS, MIN_REASON_WORDS)
            )
        elif item_id in view["not_applicable"]:
            report.problem("not_applicable repeats %s" % item_id)
        elif item_id not in skippable:
            report.problem(
                "not_applicable %s is not an item the reviewed gates let %s skip"
                % (item_id, view["repository"])
            )
        else:
            view["not_applicable"][item_id] = entry["reason"]
    step_names = workflow_step_names(root)
    evidence = data.get("evidence")
    if not isinstance(evidence, dict):
        report.problem("builder-self.json evidence must be an object")
        evidence = {}
    for item_id, entry in evidence.items():
        if item_id not in items:
            report.problem("evidence names an unknown item %s" % item_id)
            continue
        if item_id in view["not_applicable"]:
            report.problem("%s is listed as not applicable and also has evidence" % item_id)
        if not isinstance(entry, dict) or not set(entry) <= {"status", "refs", "note"}:
            report.problem("evidence %s may hold only status, refs and note" % item_id)
            continue
        status = entry.get("status")
        refs = entry.get("refs")
        if status not in EVIDENCE_STATUSES:
            report.problem("evidence %s status must be one of %s" % (item_id, ", ".join(EVIDENCE_STATUSES)))
            continue
        if not isinstance(refs, list):
            report.problem("evidence %s refs must be a list" % item_id)
            continue
        if "note" in entry and not is_text(entry["note"], 400):
            report.problem("evidence %s note must be a text of at most 400 characters" % item_id)
        resolved = []
        for ref in refs:
            reason = unresolved(root, ref, step_names)
            if reason:
                report.problem("evidence %s reference %r %s" % (item_id, ref, reason))
            else:
                resolved.append(ref)
        if status in ("met", "partial") and not refs:
            report.problem("evidence %s is %s but cites no reference" % (item_id, status))
        if items[item_id].get("applies_to") == "built_systems":
            report.warning("evidence %s is for an item that applies only to built systems" % item_id)
        view["evidence"][item_id] = {
            "status": status,
            "resolved": bool(resolved) and len(resolved) == len(refs),
        }
    for waiver in data.get("waivers") or []:
        if not isinstance(waiver, dict):
            report.problem("waivers has an entry that is not an object")
            continue
        item_id = waiver.get("item")
        phase, closes = waiver.get("phase"), waiver.get("closes_in")
        adr = waiver.get("adr")
        if item_id not in items:
            report.problem("waiver names an unknown item %r" % (item_id,))
            continue
        if phase not in GATE_PHASES or closes not in GATE_PHASES:
            report.problem("waiver %s needs phase and closes_in among %s" % (item_id, ", ".join(GATE_PHASES)))
            continue
        valid = True
        if phase_number(closes) <= phase_number(phase):
            report.problem("waiver %s must close in a phase after %s" % (item_id, phase))
            valid = False
        elif phase_number(closes) != phase_number(phase) + 1:
            report.problem(
                "waiver %s must close in %s, the phase after %s, not %s"
                % (item_id, PHASES[phase_number(phase) + 1], phase, closes)
            )
            valid = False
        if not is_text(waiver.get("approved"), 300):
            report.problem("waiver %s must say who approved it and when" % item_id)
            valid = False
        pinned = (reviewed.get("waivers") or {}).get("%s@%s" % (item_id, phase))
        if pinned is None:
            report.problem(
                "waiver %s for %s is not an approved waiver in the reviewed gates"
                % (item_id, phase)
            )
            valid = False
        elif pinned != [adr, closes]:
            report.problem(
                "waiver %s for %s must cite %s and close in %s (the reviewed gates)"
                % (item_id, phase, pinned[0], pinned[1])
            )
            valid = False
        reason = unresolved(root, "adr:%s" % adr, step_names) if isinstance(adr, str) else "has no ADR"
        if reason:
            report.problem("waiver %s ADR %r %s" % (item_id, adr, reason))
            valid = False
        elif not adr_names_waiver(root, adr, item_id, phase, closes):
            report.problem(
                "waiver %s ADR %s does not name the item, its phase %s and 'closes in %s'"
                % (item_id, adr, phase, closes)
            )
            valid = False
        view["waivers"].append(
            {"item": item_id, "phase": phase, "closes_in": closes, "adr": adr, "valid": valid}
        )
    text = plain_words(json.dumps(data, ensure_ascii=False))
    for word in BANNED_WORDS:
        if plain_words(word) in text:
            report.problem("builder-self.json uses the word %r: report evidence, never certification" % word)
    return view


def adr_names_waiver(root, adr, item_id, phase, closes):
    """Whether the ADR file says which item it waives, for which phase, and
    that it closes in the stated phase."""
    found = sorted((root / ADR_DIR).glob(adr + "-*.md"))
    try:
        text = normalised_bytes(found[0]).decode("utf-8")
    except (IndexError, OSError, UnicodeDecodeError):
        return False
    return (
        re.search(r"(?<![\w-])%s(?![\w-])" % re.escape(item_id), text) is not None
        and re.search(r"\b%s\b" % re.escape(phase), text) is not None
        and re.search(r"closes in %s\b" % re.escape(closes), text, re.I) is not None
    )


def evaluate(root, phase=None, today=None):
    """Run every check; the Report holds the output lines, problems and warnings."""
    root = Path(root)
    today = today or dt.date.today()
    report = Report()
    try:
        checklist_hash = file_sha256(root / CHECKLIST)
    except OSError:
        checklist_hash = None
    sources, recheck = check_sources(load_json(root, SOURCES, report), today, report)
    checklist = load_json(root, CHECKLIST, report)
    items = check_checklist(checklist, sources, report) if checklist is not None else {}
    view = check_builder_self(
        load_json(root, BUILDER_SELF, report), root, items, checklist_hash, report
    )
    current_phase = view["current_phase"]
    if phase and current_phase and phase_number(phase) < phase_number(current_phase):
        report.problem(
            "this run checks %s, but builder-self.json declares current_phase %s: check "
            "the current phase (run without --phase, or with --phase %s)"
            % (phase, current_phase, current_phase)
        )
    phase = phase or current_phase or "P1"
    for text in stale_source_warnings(sources, items, recheck, today):
        report.warning(text)
    n_phase = phase_number(phase)
    current = {
        w["item"]
        for w in view["waivers"]
        if w["valid"] and w["phase"] == phase and phase_number(w["closes_in"]) > n_phase
    }
    counts = {"met": 0, "partial": 0, "not_met": 0, "not_assessed": 0, "waived": 0}
    applicable = [
        item_id
        for item_id, item in items.items()
        if item.get("applies_to") in ("builder_self", "both") and item_id not in view["not_applicable"]
    ]
    for item_id in applicable:
        entry = view["evidence"].get(item_id)
        if item_id in current:
            counts["waived"] += 1
        elif entry is None:
            counts["not_assessed"] += 1
        elif entry["status"] in ("met", "partial") and not entry["resolved"]:
            counts["not_assessed"] += 1
        else:
            counts[entry["status"]] += 1
    gate_line = "gate %s: no standards gate in P0" % phase
    if phase in GATE_PHASES:
        must = view["gates"].get(phase)
        if must is None:
            report.problem("builder-self.json has no must list for %s" % phase)
            must = []
        reviewed = REVIEWED_GATES.get(view["repository"])
        pinned = (reviewed or {}).get("must", {}).get(phase)
        if reviewed is not None and pinned is None:
            report.problem(
                "the reviewed gates in this script have no %s must list for %s; add "
                "one there before gating %s" % (phase, view["repository"], phase)
            )
        dropped = [item_id for item_id in pinned or () if item_id not in must]
        if dropped:
            report.problem(
                "phase_gates %s drops the reviewed must items %s"
                % (phase, ", ".join(dropped))
            )
            # They stay must items: each still needs evidence or a waiver.
            must = list(must) + dropped
        expired = {}
        for waiver in view["waivers"]:
            if phase_number(waiver["closes_in"]) <= n_phase:
                expired.setdefault(waiver["item"], waiver)
        with_evidence = waived = not_applicable = missing = 0
        for item_id in must:
            entry = view["evidence"].get(item_id)
            evidenced = bool(entry) and entry["status"] in ("met", "partial") and entry["resolved"]
            if item_id in view["not_applicable"]:
                not_applicable += 1
            elif item_id in expired:
                missing += 0 if evidenced else 1
                with_evidence += 1 if evidenced else 0
            elif item_id in current:
                waived += 1
            elif evidenced:
                with_evidence += 1
            else:
                missing += 1
                report.problem(
                    "%s is a %s must item with no met or partial evidence and no waiver for %s"
                    % (item_id, phase, phase)
                )
        for item_id, waiver in sorted(expired.items()):
            entry = view["evidence"].get(item_id)
            if entry and entry["status"] in ("met", "partial") and entry["resolved"]:
                report.problem(
                    "%s: waiver %s closed in %s; remove it now that evidence exists"
                    % (item_id, waiver["adr"], waiver["closes_in"])
                )
            else:
                report.problem(
                    "%s is still only waived (%s closes in %s); the %s gate needs met or partial evidence"
                    % (item_id, waiver["adr"], waiver["closes_in"], phase)
                )
        gate_line = (
            "gate %s: %d must items: %d with evidence, %d waived, %d not applicable, "
            "%d missing; reviewed gate lists sha256 %s"
            % (
                phase,
                len(must),
                with_evidence,
                waived,
                not_applicable,
                missing,
                REVIEWED_GATES_SHA256,
            )
        )
    waiver_text = ", ".join(
        "%s (%s, closes in %s)" % (w["item"], w["adr"], w["closes_in"]) for w in view["waivers"]
    )
    report.lines = [
        "checklist sha256: %s" % (checklist_hash or "missing"),
        "Checklist evidence for %s phase %s: %d met with evidence, %d partial, %d not met, "
        "%d not assessed, %d waived, of %d applicable items"
        % (
            view["repository"],
            phase,
            counts["met"],
            counts["partial"],
            counts["not_met"],
            counts["not_assessed"],
            counts["waived"],
            len(applicable),
        ),
        "waivers: %s" % (waiver_text or "none"),
        gate_line,
    ]
    report.lines += ["warning: %s" % text for text in report.warnings]
    report.lines += ["problem: %s" % text for text in report.problems]
    report.lines.append(
        "result: %s" % ("failed (%d problems)" % len(report.problems) if report.problems else "passed")
    )
    report.lines.append("This is checklist evidence, not certification.")
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Check the standards checklist and this repository's own evidence (WS12 v1)."
    )
    parser.add_argument("--phase", choices=PHASES, help="phase gate to check (default: current_phase)")
    parser.add_argument(
        "--report-only", action="store_true", help="print every problem but exit 0"
    )
    parser.add_argument("--root", default=".", help="repository root (default: .)")
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    report = evaluate(Path(args.root), phase=args.phase)
    print("\n".join(report.lines))
    return 1 if report.problems and not args.report_only else 0


if __name__ == "__main__":
    sys.exit(main())
