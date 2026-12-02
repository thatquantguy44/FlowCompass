"""G06 priority coverage and deadline gaps from independently checked artifacts."""
import hashlib,json,os,platform
from payment_calculations import HERE,calculate
os.environ.setdefault('MPLCONFIGDIR',str(HERE.parents[1]/'.data/matplotlib'))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
chapter=HERE/'payment-day-triage';data=calculate()
assert data==json.loads((chapter/'evidence/results/calculations.json').read_text())
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':11,'axes.spines.top':False,'axes.spines.right':False})
fig,axes=plt.subplots(1,2,figsize=(13,5.8),layout='constrained')
fig.suptitle('Hard coverage survives the squeeze; soft coverage does not',fontsize=18,weight='bold',color='#152d47')
use_ids=['PAYROLL','TAX','MARGIN','SETTLEMENT','SUPPLIER'];positions=list(range(5))
for offset,v,color in [(-.19,'base','#2563a6'),(.19,'stress','#ba6c11')]:
    vals=[data[v]['covered'][u] for u in use_ids]
    axes[0].bar([x+offset for x in positions],vals,width=.36,color=color,label=v.title())
    for x,val in zip(positions,vals):axes[0].text(x+offset,val+1,f'{val:g}',ha='center',fontsize=9)
axes[0].set(xticks=positions,xticklabels=['Payroll\nhard','Tax\nhard','Margin\nhard','Settlement\ntier 2','Supplier\ntier 3'],ylim=(0,75),ylabel='Fictional USD millions',title='Verified amount coverage by use');axes[0].legend(fontsize=9)
rows=data['stress']['timing']['complete']['deadlines'];late=[rows[u]['late'] for u in use_ids];unallocated=[rows[u]['unallocated'] for u in use_ids]
axes[1].bar(positions,late,color='#ba6c11',label='Late assigned funding')
axes[1].bar(positions,unallocated,bottom=late,color='#ad4050',label='Unallocated demand')
for x,a,b in zip(positions,late,unallocated):axes[1].text(x,a+b+1,f'{a+b:g}',ha='center')
axes[1].set(xticks=positions,xticklabels=['Payroll','Tax','Margin','Settlement','Supplier'],ylabel='Fictional USD millions',ylim=(0,45),title='Stress: per-use deadline gaps total 70')
axes[1].text(.04,.93,'Peak simultaneous uncovered = 45\nLate margin gap has closed before soft uses fall due',transform=axes[1].transAxes,fontsize=10,va='top');axes[1].legend(loc='upper left',bbox_to_anchor=(0,.76),fontsize=9)
fig.supxlabel('Fictional SIM · UTC 2026-11-27 · static timing of assigned flows · no payment execution',fontsize=11)
target=chapter/'assets/priority-deadlines.png';fig.savefig(target,dpi=150);plt.close(fig)
(chapter/'evidence/figures.json').write_text(json.dumps({'command':'python3 docs/demo-runbooks/plot_payment.py','environment':{'python':platform.python_version(),'matplotlib':matplotlib.__version__},'figure':str(target.relative_to(chapter)),'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'data':data,'source':'evidence/results/calculations.json'},indent=2)+'\n')
