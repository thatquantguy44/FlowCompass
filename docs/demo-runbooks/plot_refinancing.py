"""Render G02/G03 figures from their independently reconciled saved evidence."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
os.environ.setdefault('MPLCONFIGDIR', str(Path(__file__).resolve().parents[2] / '.data/matplotlib'))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from refinancing_calculations import calculate, HERE

checked = calculate()
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':11,'axes.spines.top':False,'axes.spines.right':False})
blue, teal, amber, navy = '#2563a6','#148780','#ba6c11','#152d47'
parser = argparse.ArgumentParser(description=__doc__); parser.add_argument("--chapter", choices=list(checked)); args=parser.parse_args()
for pack, data in checked.items():
    if args.chapter and pack != args.chapter: continue
    for variant in ['base','stress','failure']:
        assert data['books'][variant] == json.loads((HERE/pack/'evidence/results/calculations.json').read_text())['books'][variant]
    fig, axes = plt.subplots(1,2,figsize=(13,5.8),layout='constrained')
    fig.suptitle('Repo replacement depends on eligible capacity' if pack == 'repo-refinancing' else 'A maturity cliff and its declared replacement',fontsize=19,weight='bold',color=navy)
    if pack == 'repo-refinancing':
        x = list(range(3))
        for offset, variant, color in [(-.2,'base',blue),(.2,'stress',teal)]:
            row=data['books'][variant]; caps=[row['capacity'][s] for s in ['CASH','REPO','FACILITY']]; draws=[row['source_draw'][s] for s in ['CASH','REPO','FACILITY']]
            axes[0].bar([i+offset for i in x],caps,width=.36,color=color,alpha=.22)
            axes[0].bar([i+offset for i in x],draws,width=.36,color=color,label=f'{variant.title()}: draw (pale = capacity)')
            for i,(cap,draw) in enumerate(zip(caps,draws)): axes[0].text(i+offset,cap+2,f'{draw:g}/{cap:g}',ha='center',fontsize=10)
        axes[0].set(xticks=x,xticklabels=['Cash','Repo','Facility'],title='Original books: draw / capacity',ylabel='Fictional USD millions',ylim=(0,108));axes[0].legend(fontsize=9,loc='upper right')
    else:
        buckets=['NEXT_DAY','DAYS_2_7','DAYS_8_30']
        for offset,variant,color in [(-.2,'base',blue),(.2,'stress',teal)]:
            rows=data['companions'][variant]['complete']['ladder']
            axes[0].bar([i+offset for i in range(3)],[rows[k]['capacity'] for k in buckets],width=.36,color=color,alpha=.35,label=variant.title())
            axes[0].bar([i+offset for i in range(3)],[rows[k]['proposed_draw'] for k in buckets],width=.36,color=color)
            for i,k in enumerate(buckets): axes[0].text(i+offset,rows[k]['capacity']+2,f"{rows[k]['proposed_draw']:g}/{rows[k]['capacity']:g}",ha='center',fontsize=10)
        axes[0].set(xticks=range(3),xticklabels=['Repo: day 1','Facility: day 7','Cash: day 30'],title='Maturity ladder: draw / capacity',ylabel='Fictional USD millions',ylim=(0,110));axes[0].legend(fontsize=9)
    # The loss experiment is explicit: only selected REPO changes at a one-day cutoff.
    labels=[]; cash=[]; repo=[]; facility=[]; gaps=[]
    for variant in ['base','stress']:
        for key,retention in [('retention-100','100%'),('retention-50','50%'),('complete','0%')]:
            row=data['companions'][variant][key];labels.append(variant.title()+'\n'+retention)
            cash.append(row['capacity_after']['CASH']);repo.append(row['capacity_after']['REPO']);facility.append(row['capacity_after']['FACILITY']);gaps.append(row['minimum_hard_gap'] or 0)
    positions=list(range(6));axes[1].bar(positions,cash,color=blue,label='Cash');axes[1].bar(positions,repo,bottom=cash,color=teal,label='Retained repo');axes[1].bar(positions,facility,bottom=[a+b for a,b in zip(cash,repo)],color=amber,label='Facility')
    demand=data['books']['base']['demand'];axes[1].axhline(demand,color=navy,ls='--',label=f'Hard demand {demand:g}')
    for i,gap in enumerate(gaps):
        if gap: axes[1].text(i,demand+4,f'Gap {gap:g}',ha='center',color=amber,fontsize=10,weight='bold')
    axes[1].set(xticks=positions,xticklabels=labels,title='1-day scenario: retained REPO capacity',ylabel='Fictional USD millions',ylim=(0,205 if pack=='repo-refinancing' else 225));axes[1].legend(fontsize=9,ncol=2,loc='upper right')
    fig.text(.5,-.025,'Declared capacities are not balances or draw rights. A hard gap withholds allocation and cost; SIM maturity evidence remains unqualified.',ha='center',fontsize=10,color=navy)
    p=HERE/pack/'assets/replacement-bridge.png';p.parent.mkdir(parents=True,exist_ok=True);fig.savefig(p,dpi=160,bbox_inches='tight');plt.close(fig)
    receipt={'environment':{'python':sys.version.split()[0],'matplotlib':matplotlib.__version__},'generator_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'data_sha256':hashlib.sha256((HERE/pack/'evidence/results/calculations.json').read_bytes()).hexdigest(),'figure':{'path':'assets/replacement-bridge.png','sha256':hashlib.sha256(p.read_bytes()).hexdigest()},'interpretation':'Capacity bars; infeasible scenarios have no allocated draws or cost. Accessible values are tabulated in the chapter.'}
    (HERE/pack/'evidence/figures.json').write_text(json.dumps(receipt,indent=2)+'\n')
    print(pack+': replacement-bridge.png generated from checked data')
