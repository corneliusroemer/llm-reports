# usage: python3 -I analyze.py  -> per-field outliers from data/details-{zika,cchf,mpox}.tsv
import csv, sys, re, json, collections
csv.field_size_limit(10**9)
DATA = '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/11-extreme-records/data/'
TOKEN_RE = re.compile(r'\S+')
out = {}
for org in ['zika', 'cchf', 'mpox']:
    with open(DATA + f'details-{org}.tsv', newline='', encoding='utf-8') as fh:
        rd = csv.reader(fh, delimiter='\t')
        hdr = next(rd)
        rows = list(rd)
    res = {'rows': len(rows), 'fields': {}}
    ci = {h: i for i, h in enumerate(hdr)}
    for f, i in ci.items():
        vals = [(r[i] if i < len(r) else '') for r in rows]
        lens = [len(v) for v in vals]
        mx = max(lens) if lens else 0
        if mx == 0:
            continue
        top = sorted(range(len(vals)), key=lambda k: -lens[k])[:3]
        tok = [max((len(t) for t in TOKEN_RE.findall(v)), default=0) for v in vals]
        tmax = max(tok)
        ttop = sorted(range(len(vals)), key=lambda k: -tok[k])[:2]
        # accession count: number of tokens separated by comma/semicolon, max
        acc = [len(re.split(r'[,;]\s*', v.strip())) if v.strip() else 0 for v in vals]
        amax = max(acc)
        res['fields'][f] = {
            'maxLen': mx,
            'topLen': [{'acc': rows[k][ci['accessionVersion']] if 'accessionVersion' in ci else k, 'len': lens[k]} for k in top],
            'maxToken': tmax,
            'topToken': [{'acc': rows[k][ci['accessionVersion']], 'len': tok[k], 'tok': max(TOKEN_RE.findall(vals[k]), key=len)[:70]} for k in ttop if tok[k] > 0],
            'maxListItems': amax,
        }
    if 'version' in ci:
        vv = [int(r[ci['version']]) for r in rows if r[ci['version']].isdigit()]
        res['maxVersion'] = max(vv)
        res['versionGt1'] = sum(1 for x in vv if x > 1)
        res['maxVersionAcc'] = [r[ci['accessionVersion']] for r in rows if r[ci['version']].isdigit() and int(r[ci['version']]) == max(vv)][:5]
    if 'versionStatus' in ci:
        res['versionStatus'] = dict(collections.Counter(r[ci['versionStatus']] for r in rows))
    if 'isRevocation' in ci:
        res['isRevocation'] = dict(collections.Counter(r[ci['isRevocation']] for r in rows))
    out[org] = res
json.dump(out, open(DATA + '../outliers.json', 'w'), indent=1)
for org, r in out.items():
    print(org, 'rows', r['rows'], 'maxVersion', r.get('maxVersion'), r.get('maxVersionAcc'), 'versionStatus', r.get('versionStatus'), 'isRevocation', r.get('isRevocation'))
    top = sorted(r['fields'].items(), key=lambda kv: -kv[1]['maxLen'])[:12]
    for f, d in top:
        print(f'  {f}: maxLen={d["maxLen"]} {d["topLen"][0]} | maxToken={d["maxToken"]} | maxListItems={d["maxListItems"]}')
    tk = sorted(r['fields'].items(), key=lambda kv: -kv[1]['maxToken'])[:6]
    for f, d in tk:
        print(f'  TOKEN {f}: {d["maxToken"]} {d["topToken"][:1]}')
