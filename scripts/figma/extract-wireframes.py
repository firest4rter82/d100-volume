# Usage: python3 scripts/figma/extract-wireframes.py <saved get_metadata XML of page 0:1> docs/figma/all-niches-wireframes.json
import xml.etree.ElementTree as ET, json, re, sys
s=open(sys.argv[1]).read(); s=s[s.index('<canvas'):s.rindex('</canvas>')+9]
r=ET.fromstring(s)
F=lambda v: round(float(v or 0))
out=[]
for sec in r:
    if sec.tag!='section': continue
    wires=[f for f in sec if f.tag=='frame']; reals=[f for f in sec if f.tag!='frame']
    for w in wires:
        wid=w.attrib['id']
        if wid.startswith('681:') or wid=='33:9201': continue   # stacked duplicate copies / stray fragment
        wx,wy=float(w.attrib['x']),float(w.attrib['y'])
        real=min(reals,key=lambda q:abs(float(q.attrib['x'])-wx)+abs(float(q.attrib['y'])-wy))
        layers=[]
        def walk(n,depth):
            for c in n:
                a=c.attrib; t=c.tag
                L={'type':t,'name':a.get('name','')[:80],'x':F(a['x']),'y':F(a['y']),'w':F(a['width']),'h':F(a['height']),'d':depth}
                if t=='text':
                    lines=max(1,a.get('name','').count(' ')+1)
                    L['est_font_px']=round(L['h']/lines/1.15)
                layers.append(L)
                # keep descending into groups/frames but not into instance internals deeper than 3
                if depth<3: walk(c,depth+1)
        walk(w,0)
        layers.sort(key=lambda L:(L['y'],L['x']))
        # bands: merge top-level vertical extents
        tops=sorted([(L['y'],L['y']+L['h']) for L in layers if L['d']==0 and L['h']>0 and L['w']>0], key=lambda t:t[0])
        bands=[]
        for a,b in tops:
            if bands and a<=bands[-1][1]-2: bands[-1][1]=max(bands[-1][1],b)
            else: bands.append([a,b])
        out.append({'section':sec.attrib['name'],'wire':wid,'real':real.attrib['id'],'w':F(w.attrib['width']),'h':F(w.attrib['height']),
                    'real_h':F(real.attrib['height']),'bands':bands,'layers':layers})
json.dump(out,open(sys.argv[2],'w'),indent=0,ensure_ascii=False)
print(len(out),'wireframes')
