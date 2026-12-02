"""Architectural regression guard, not a security sandbox or proof of authorship."""

import ast
from pathlib import Path

PROTECTED = ("reference.py", "checks.py", "exact.py")
ALLOWED = {"copy", "datetime", "math", "fractions", "numpy", "scipy.optimize"}
FORBIDDEN_CALLS = {"__import__", "eval", "exec", "compile", "open", "getattr", "globals", "locals"}


def inspect_source(source, filename):
    findings, imports = [], []
    tree = ast.parse(source, filename=filename)
    for node in ast.walk(tree):
        names = []
        if isinstance(node, ast.Import):
            names = [n.name for n in node.names]
        elif isinstance(node, ast.ImportFrom):
            names = [node.module or ""] if not node.level else ["relative import"]
        for name in names:
            imports.append(name)
            if name not in ALLOWED:
                findings.append(
                    dict(
                        path=f"{filename}:{node.lineno}",
                        classification="reference_defect",
                        message=f"Import outside reference allowlist: {name}",
                    )
                )
        if (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Name)
            and node.func.id in FORBIDDEN_CALLS
        ):
            findings.append(
                dict(
                    path=f"{filename}:{node.lineno}",
                    classification="reference_defect",
                    message=f"Forbidden dynamic access/execution: {node.func.id}",
                )
            )
    return dict(imports=sorted(set(imports)), findings=findings)


def check_boundary():
    files = {
        name: inspect_source(Path(__file__).with_name(name).read_text(), name) for name in PROTECTED
    }
    findings = [f for result in files.values() for f in result["findings"]]
    return dict(passed=not findings, files=files, findings=findings)
