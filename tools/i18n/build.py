import json,re,glob,pathlib
H=str(pathlib.Path(__file__).resolve().parent)+'/'
keys=json.load(open(H+'keys.json'))
tr={}
for f in sorted(glob.glob(H+'t0*.txt')):
    for line in open(f):
        line=line.rstrip('\n')
        if not line: continue
        i,t=line.split('\t',1); tr[int(i)]=t
assert len(tr)==len(keys),(len(tr),len(keys))
D={}
for i,k in enumerate(keys):
    kk=k
    if re.match(r'^n[Ⴀ-ჿ—]',kk): kk=kk[1:]
    D[kk]=tr[i]
D['ანა']='Anna'; D['ნინო']='Nino'
for line in open(H+'extra.tsv'):
    line=line.rstrip('\n')
    if '\t' in line:
        a,b=line.split('\t',1); D[a]=b
rt=open(H+'runtime.js').read()
P=str(pathlib.Path(__file__).resolve().parents[2]/'src')+'/'
for name in ['December','Order']+[f'Day{d}' for d in range(1,11)]:
    p=P+name+'.dc.html'; s=open(p).read()
    s=re.sub(r'/\*I18N-START\*/.*?/\*I18N-END\*/\n','',s,flags=re.S)
    sub={k:v for k,v in D.items() if k in s or k in ('ანა','ნინო')}
    block=rt.replace('__DICT__',json.dumps(sub,ensure_ascii=False)).replace('__DAY__', str({1:1,2:2,3:3,6:4,4:4,7:5,5:5,9:6,8:6,10:7}[int(name[3:])]) if name.startswith('Day') else '0')
    m=re.search(r'<script type="text/x-dc" data-dc-script[^>]*>\n',s); assert m,name
    s=s[:m.end()]+block+s[m.end():]
    if name in ('Day1','December'):
        s=s.replace("(this.state || {}).ed === 'en'","((this.state || {}).ed || window.__ED) === 'en'")
        s=s.replace("st.ed === 'en'","(st.ed || window.__ED) === 'en'")
        s=s.replace("= (this.state || {}).ed, id = ed === 'en'","= ((this.state || {}).ed || window.__ED), id = ed === 'en'")
        for v in ('ka','en'):
            s=s.replace("pick: () => this.setState({ ed: '%s', ...reset })"%v,"pick: () => { window.__setED && window.__setED('%s'); this.setState({ ed: '%s', ...reset }); }"%(v,v))
    if name=='Day2':
        s=s.replace("const LANG2 = 'ka';","const LANG2 = (window.__ED === 'en' ? 'en' : 'ka');")
    open(p,'w').write(s); print(name,len(sub))
