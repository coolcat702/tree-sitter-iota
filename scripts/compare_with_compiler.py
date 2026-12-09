#!/usr/bin/env python3
"""Check this grammar against the real Iota compiler.

For every .iota file under the given paths, ask the compiler (`iota FILE --emit check`) whether it
gets past parsing and ask tree-sitter whether the file parses without ERROR nodes. Any file where
the two disagree means the grammar is out of date (or the compiler changed).

    python3 scripts/compare_with_compiler.py --iota ../iota/target/release/iota ../iota/std ../iota/examples

The compiler has no parse-only mode, so a syntax error is recognised from its message
(`Expected ...`, `Unexpected ...`); type errors count as "parsed fine". Build the compiler without
LLVM for this: `cargo build --release --no-default-features`.
"""
import argparse
import os
import re
import subprocess
import sys

SYNTAX = re.compile(r"(Expected |Unexpected |could not be parsed|Unterminated|Invalid token)")


def files_under(paths):
    for p in paths:
        if os.path.isdir(p):
            for root, _, names in os.walk(p):
                for n in sorted(names):
                    if n.endswith(".iota"):
                        yield os.path.join(root, n)
        else:
            yield p


def compiler_rejects_syntax(iota, path):
    env = dict(os.environ, NO_COLOR="1")
    try:
        r = subprocess.run([iota, path, "--emit", "check", "-o", os.devnull],
                           capture_output=True, text=True, timeout=120, env=env)
    except subprocess.TimeoutExpired:
        return False, "timeout (assumed to have parsed)"
    text = r.stdout + r.stderr
    first = next((l.strip() for l in text.splitlines() if "rror" in l), "")
    return bool(SYNTAX.search(first)), first


def treesitter_rejects(path):
    r = subprocess.run(["npx", "--no-install", "tree-sitter", "parse", "--quiet", path],
                       capture_output=True, text=True)
    out = r.stdout + r.stderr
    return "(ERROR" in out or "(MISSING" in out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--iota", required=True, help="path to the iota compiler binary")
    ap.add_argument("paths", nargs="+")
    args = ap.parse_args()

    bad = total = 0
    for f in files_under(args.paths):
        total += 1
        c_bad, msg = compiler_rejects_syntax(args.iota, f)
        t_bad = treesitter_rejects(f)
        if c_bad != t_bad:
            bad += 1
            who = "tree-sitter REJECTS what the compiler accepts" if t_bad else \
                  "tree-sitter ACCEPTS what the compiler rejects"
            print(f"{f}: {who}\n    compiler: {msg or 'ok'}")
    print(f"{total} files, {bad} disagreements")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
