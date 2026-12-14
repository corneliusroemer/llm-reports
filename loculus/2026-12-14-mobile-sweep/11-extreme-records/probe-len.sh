#!/bin/bash
# usage: probe-len.sh ORGANISM FIELD MIN  -> count of records whose FIELD has >= MIN chars (server-side regex)
o=$1; f=$2; n=$3
curl -s --max-time 60 --get "https://lapis.pathoplexus.org/$o/sample/aggregated" --data-urlencode "$f.regex=(?s)^.{$n,}$" | python3 -c "import sys,json;d=json.load(sys.stdin);print('$o $f >=$n:', d['data'][0]['count'] if 'data' in d else d)"
