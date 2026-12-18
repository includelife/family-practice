# 生成 app/chars.json：从 hanzi-writer-data 里取出要用到的汉字笔画数据。
# 用法：npm pack hanzi-writer-data@2.0.1 && tar xzf hanzi-writer-data-2.0.1.tgz
#       python3 tools/build-chars.py package
import json, sys, os, re
src = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(here, '..', 'app', 'index.html'), encoding='utf-8').read()
old = json.load(open(os.path.join(here, '..', 'app', 'chars.json'), encoding='utf-8'))
need = set(old)
# 写字题用到的字：W('字',...) 和写字表数据 XZB
need |= set(re.findall(r"W\('(.)'", html))
for m in re.findall(r"XZ\(`([^`]*)`\)", html) + re.findall(r"CU\('[^']*','[^']*',\s*`([^`]*)`", html):
    for line in m.split('|'):
        if line.strip(): need.add(line.strip()[0])
out, miss = {}, []
for c in sorted(need):
    p = os.path.join(src, c + '.json')
    if os.path.exists(p):
        d = json.load(open(p, encoding='utf-8')); out[c] = {'strokes': d['strokes'], 'medians': d['medians']}
    elif c in old: out[c] = old[c]
    else: miss.append(c)
json.dump(out, open(os.path.join(here, '..', 'app', 'chars.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'chars;', 'missing:', ''.join(miss) or 'none')
