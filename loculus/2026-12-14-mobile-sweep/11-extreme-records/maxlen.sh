#!/bin/bash
# usage: maxlen.sh ORG FIELD [CAP]  -> binary-search the longest value length via server-side regex.
# RE2 caps one repetition at 1000, so n is written as k copies of .{1000} followed by .{r,}.
o=$1; f=$2; cap=${3:-8000}
cnt(){ local n=$1 re="(?s)^" k=$(( $1 / 1000 )) r=$(( $1 % 1000 )) i
  for ((i=0;i<k;i++)); do re+=".{1000}"; done; re+=".{$r,}\$"
  curl -s --max-time 60 --get "https://lapis.pathoplexus.org/$o/sample/aggregated" --data-urlencode "$f.regex=$re" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d['data'][0]['count'] if 'data' in d else 'ERR')"; }
lo=0; hi=$cap
[ "$(cnt 1)" = 0 ] && { echo "$o $f max=0"; exit; }
[ "$(cnt $hi)" != 0 ] && { echo "$o $f max>=$cap"; exit; }
while [ $((hi-lo)) -gt 1 ]; do mid=$(((lo+hi)/2)); c=$(cnt $mid); if [ "$c" = ERR ]; then echo ERR >&2; exit 1; fi; if [ "$c" -gt 0 ]; then lo=$mid; else hi=$mid; fi; done
echo "$o $f max=$lo  (records with >=$lo chars: $(cnt $lo))"
