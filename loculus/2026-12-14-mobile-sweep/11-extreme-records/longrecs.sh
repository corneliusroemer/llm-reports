#!/bin/bash
# usage: longrecs.sh ORG FIELD MIN [LIMIT] -> accessions whose FIELD has >= MIN chars (RE2 repetition workaround)
o=$1; f=$2; n=$3; lim=${4:-5}
re="(?s)^"; k=$((n/1000)); r=$((n%1000)); for ((i=0;i<k;i++)); do re+=".{1000}"; done; re+=".{$r,}\$"
curl -s --max-time 60 --get "https://lapis.pathoplexus.org/$o/sample/details" --data-urlencode "$f.regex=$re" --data-urlencode "fields=accessionVersion,version,versionStatus,isRevocation,authors,authorAffiliations" --data-urlencode "limit=$lim" | python3 -c "
import sys,json
d=json.load(sys.stdin)
if 'data' not in d: print('ERR', str(d)[:200]); sys.exit()
for r in d['data']: print({k:(v if not isinstance(v,str) else (len(v),v[:50])) for k,v in r.items()})"
