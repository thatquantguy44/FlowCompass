"""Render the pilot's figures exclusively from saved, reconciled case artifacts."""
import json
import os
import hashlib
import sys
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", str(Path(__file__).resolve().parents[2] / ".data/matplotlib"))
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
from pilot_calculations import calculate

HERE = Path(__file__).resolve().parent
checked = calculate()
base, stress, failure = checked["cases"]
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11, "axes.spines.top": False, "axes.spines.right": False})
blue, teal, amber, navy = "#2563a6", "#148780", "#ba6c11", "#152d47"

fig, ax = plt.subplots(figsize=(13, 6.5), layout="constrained")
ax.set(xlim=(0, 1), ylim=(0, 1)); ax.axis("off")
fig.suptitle("A dollar needs an eligible route", fontsize=21, fontweight="bold", color=navy)
positions = {"CASH": (.15, .76), "REPO": (.15, .45), "REVOLVER": (.15, .14), "MARGIN": (.84, .70), "BUFFER": (.84, .25)}
colors = {"CASH": blue, "REPO": teal, "REVOLVER": amber}
raw = json.loads((HERE / "daily-funding/evidence/results/base.json").read_text())["solve"]
for flow in raw["flows"]:
    sid, uid = flow["source_id"], flow["use_id"]
    if flow["nominal"] <= 0: continue
    x1, y1 = positions[sid]; x2, y2 = positions[uid]
    ax.annotate("", xy=(x2-.13, y2), xytext=(x1+.14, y1), arrowprops=dict(arrowstyle="->", color=colors[sid], lw=2 + flow["nominal"]/25))
    label = {("CASH", "MARGIN"): (.52, .78), ("CASH", "BUFFER"): (.43, .52), ("REPO", "BUFFER"): (.56, .32)}[(sid, uid)]
    ax.text(*label, f'{flow["nominal"]:g}', color=colors[sid], fontsize=15, weight="bold", bbox=dict(facecolor="white", edgecolor="none", pad=2))
for key, (x, y) in positions.items():
    is_source = key in colors
    color = colors.get(key, navy)
    ax.add_patch(FancyBboxPatch((x-.135, y-.075), .27, .15, boxstyle="round,pad=.015", facecolor="#f3f7fb", edgecolor=color, linewidth=1.5))
    rate = {"CASH": 10, "REPO": 45, "REVOLVER": 120}
    text = (f'{key} · {rate[key]} bp\n{base["capacity"][key]:g} capacity / {base["source_draw"][key]:g} drawn' if is_source
            else f'MARGIN · HARD\n70 demand / {base["hard_coverage"]:g} covered' if key == "MARGIN"
            else f'BUFFER · SOFT, TIER 2\n50 demand / {base["soft_coverage"]:g} covered')
    ax.text(x, y, text, ha="center", va="center", color=color, fontsize=11)
ax.text(.51, .96, "Base case · fictional USD millions · all haircuts = 0%", ha="center", color=navy)
ax.text(.52, .12, "REPO → MARGIN is unspecified and cannot carry flow.\nOnly positive verified flows are drawn.", ha="center", fontsize=11, color=navy)
ax.text(.52, .025, f'120 delivered · annual modeled funding cost {base["funding_cost_annual"]:.3f} USD million/year', ha="center", color=navy)
network = HERE / "funding-model-foundations/assets/funding-network.png"
network.parent.mkdir(parents=True, exist_ok=True)
fig.savefig(network, dpi=160); plt.close(fig)

fig, axes = plt.subplots(1, 2, figsize=(13, 5.8), layout="constrained")
fig.suptitle("Full coverage can become more expensive — or impossible", fontsize=19, color=navy, weight="bold")
eligible = [row["capacity"]["CASH"] + row["capacity"]["REVOLVER"] for row in (base, stress, failure)]
axes[0].bar(["Base", "Stress", "Failure"], eligible, color=[blue, teal, amber], width=.55)
axes[0].axhline(70, color=navy, linestyle="--", label="Hard margin demand = 70")
for i, value in enumerate(eligible): axes[0].text(i, value+3, f"{value:g}", ha="center", weight="bold")
axes[0].annotate(f'{failure["minimum_hard_gap"]:g} hard gap\nNo valid allocation', xy=(2, eligible[2]), xytext=(1.5, 100), arrowprops=dict(arrowstyle="->", color=amber), color=amber)
axes[0].set(title="Capacity eligible for margin", ylabel="Fictional USD millions", ylim=(0, 155))
axes[0].legend(loc="upper right", fontsize=9)
bridge = checked["cost_bridge"]
labels = ["Base", "Less cash", "More repo", "More revolver", "Stress"]
values = [bridge[k] for k in ("base", "less_cash", "more_repo", "more_revolver", "stress")]
current = values[0]
for i, value in enumerate(values):
    bottom = 0 if i in (0, 4) else min(current, current+value)
    color = navy if i in (0, 4) else teal if value < 0 else amber
    axes[1].bar(i, abs(value), bottom=bottom, width=.62, color=color)
    top = value if i in (0, 4) else max(current, current+value)
    axes[1].text(i, top+.025, f"{value:+.3f}" if i not in (0, 4) else f"{value:.3f}", ha="center", weight="bold", fontsize=10)
    if i not in (0, 4): current += value
axes[1].set(xticks=range(5), xticklabels=labels, title="Annual funding-cost bridge", ylabel="Fictional USD millions/year", ylim=(0, .88))
axes[1].tick_params(axis="x", labelsize=9)
fig.text(.5, -.035, "Source draws change; rates and obligations do not. No cost or savings comparison is made against the infeasible case.", ha="center", fontsize=10, color=navy)
cost = HERE / "daily-funding/assets/funding-cost-bridge.png"
cost.parent.mkdir(parents=True, exist_ok=True)
fig.savefig(cost, dpi=160, bbox_inches="tight"); plt.close(fig)
receipt = {"environment": {"python": sys.version.split()[0], "matplotlib": matplotlib.__version__},
           "generator_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
           "figures": [{"path": str(p.relative_to(HERE)), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in (network, cost)]}
(HERE / "daily-funding/evidence/figures.json").write_text(json.dumps(receipt, indent=2) + "\n")
print(json.dumps(receipt))
