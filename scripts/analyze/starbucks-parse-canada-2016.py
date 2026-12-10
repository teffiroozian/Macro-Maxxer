import re,json,sys
rows=[]
for ln in open(sys.argv[1],encoding='utf-8'):
    parts=[p for p in re.split(r'\s{2,}',ln.strip()) if p]
    if len(parts)<20: continue
    tail=parts[-15:]; head=parts[:-15]
    if len(head)<5: continue
    name,size,milk,whip,serving=head[0],head[1],head[2],head[3],head[4]
    def num(x):
        x=x.replace('%','')
        try: return float(x)
        except: return None
    v=[num(t) for t in tail]
    keys=['calories','totalFat','satFat','transFat','cholesterol','sodium','carbs','fiber','sugars','protein','vitA','vitC','calcium','iron','caffeine']
    rows.append(dict(name=name,size=size.replace('®',''),milk=milk,whip=whip,serving=serving,**{k:v[i] for i,k in enumerate(keys)}))
json.dump(rows,open(sys.argv[2],'w'),indent=0,ensure_ascii=False)
print(len(rows))
from collections import Counter
print(Counter(r['milk'] for r in rows)); print(Counter(r['whip'] for r in rows))
