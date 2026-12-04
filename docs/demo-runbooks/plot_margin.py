"""Render a G04 figure only from independently reconciled saved inputs/results."""
import hashlib,json,os,platform
from pathlib import Path
from margin_calculations import HERE,calculate
os.environ.setdefault('MPLCONFIGDIR',str(HERE.parents[1]/'.data/matplotlib'))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
chapter=HERE/'margin-call';data=calculate()
assert data==json.loads((chapter/'evidence/results/calculations.json').read_text())
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':11,'axes.spines.top':False,'axes.spines.right':False})
fig,axes=plt.subplots(1,2,figsize=(13,5.8),layout='constrained');fig.suptitle('Amount coverage can still miss a margin deadline',fontsize=19,weight='bold',color='#152d47')
labels=['Base','Stress'];x=[0,1]
axes[0].bar(x,[80,80],color='#2563a6',label='Cash drawn')
axes[0].bar(x,[data[v]['draw']['FACILITY'] for v in ['base','stress']],bottom=[80,80],color='#ba6c11',label='Facility drawn (late)')
for i,v in enumerate(['base','stress']):axes[0].text(i,data[v]['demand']+3,f"Full amount: {data[v]['demand']:g}\nAnnual cost: {data[v]['annual_cost']:.2f}",ha='center')
axes[0].set(xticks=x,xticklabels=labels,ylabel='Fictional USD millions',ylim=(0,175),title='Verified amount plans; costs in USD millions/year');axes[0].legend(loc='upper left',fontsize=9)
for v,color in [('base','#2563a6'),('stress','#ba6c11')]:
    rows=data[v]['timing']['complete']['events'];axes[1].step(range(len(rows)),[r['uncovered'] for r in rows],where='post',label=v.title(),color=color,lw=3)
    axes[1].scatter(range(len(rows)),[r['uncovered'] for r in rows],color=color)
axes[1].set(xticks=range(4),xticklabels=['09:30\nCash','10:00\nSettlement','10:30\nMargin','11:00\nFacility'],ylabel='Uncovered assigned obligations · USD millions',ylim=(-3,75),title='Fixed-flow timing: facility arrives after margin is due');axes[1].legend()
fig.supxlabel('Fictional SIM · UTC 2026-11-27 · no timing reoptimization or payment instruction',fontsize=11)
target=chapter/'assets/coverage-timeline.png';fig.savefig(target,dpi=150);plt.close(fig)
(chapter/'evidence/figures.json').write_text(json.dumps({'command':'python3 docs/demo-runbooks/plot_margin.py','environment':{'python':platform.python_version(),'matplotlib':matplotlib.__version__},'figure':str(target.relative_to(chapter)),'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'data':data,'source':'evidence/results/calculations.json'},indent=2)+'\n')
