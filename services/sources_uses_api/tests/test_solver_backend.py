"""Analytical checks for the shared HiGHS sparse ranged-row adapter."""
import pytest

from optimization_core.builder import SparseProblemBuilder
from optimization_core.solver import HighsBackend
from optimization_core.verify import verify_solution


def problem(sense, bound=3.0, upper=7.0):
    b = SparseProblemBuilder(objective_sense=sense)
    x = b.add_variable("draw", objective=2)
    y = b.add_variable("fixed", objective=1)
    b.add_row("ranged", {x: 1}, lower=bound, upper=upper)
    b.add_row("equality", {y: 1}, lower=2, upper=2)
    b.add_row("free", {x: 1, y: 1})
    b.add_row("upper", {x: 1}, upper=9)
    b.add_row("lower", {y: 1}, lower=1)
    return b.build()


@pytest.mark.parametrize("sense,objective,side,marginal", [
    ("minimize", 8, "lower", 2), ("maximize", 16, "upper", 2),
])
def test_ranged_row_conversion_preserves_objective_and_marginal(sense, objective, side, marginal):
    p = problem(sense)
    result = HighsBackend().solve(p)
    assert result.status == "optimal"
    assert verify_solution(p, result).passed
    assert result.objective_value == pytest.approx(objective)
    assert result.row_marginals[0] == (side, marginal)
    assert result.row_marginals[1] == ("equality", 1)
    assert result.row_marginals[2] is None
    changed = HighsBackend().solve(problem(sense, 3.01) if sense == "minimize" else problem(sense, upper=7.01))
    assert changed.objective_value - result.objective_value == pytest.approx(0.02)


def test_equality_only_and_conflicting_rows():
    b = SparseProblemBuilder()
    x = b.add_variable("x", objective=1)
    b.add_row("fixed", {x: 1}, lower=2, upper=2)
    result = HighsBackend().solve(b.build())
    assert verify_solution(b.build(), result).passed
    assert result.objective_value == pytest.approx(2)
    b.add_row("conflict", {x: 1}, lower=3)
    result = HighsBackend().solve(b.build())
    assert result.status == "infeasible" and result.primal is None
