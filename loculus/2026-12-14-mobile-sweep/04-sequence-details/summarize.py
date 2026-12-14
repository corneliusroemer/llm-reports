import json,glob,os
D=os.path.dirname(os.path.abspath(__file__))
for f in sorted(glob.glob(D+'/results/*.json')):
    d=json.load(open(f))
    print('==',os.path.basename(f),'tabs',len(d['tabs']),'tips',d['tooltipTriggers'],'showMore',d.get('showMoreButtons'),'hist',d.get('historyButtons'),'errs',len(d['pageErrors']))
    for s in d['steps']:
        if 'docScrollW' in s:
            ext=[]
            if s['docScrollW']>s['iw'] or s['scale']!=1 or s['offCount']: ext.append('!!')
            v=s.get('viewer') or {}
            vs=f"viewer taSW={v.get('taScrollW')}/{v.get('taClientW')} scrollerSW={v.get('scrollerSW')}/{v.get('scrollerCW')}" if v else ''
            t=s.get('tabs') or {}
            ts=f"tabs rows={t.get('rows')} right={t.get('tabRight')}" if t else ''
            dl=f"dialog {s['dialog']['left']}..{s['dialog']['right']} scroll{ s['dialog']['scrollH']}/{s['dialog']['clientH']}" if s.get('dialog') else ''
            print(' ',ext,s['label'][:45],'docW',s['docScrollW'],'iw',s['iw'],'scale',s['scale'],'off',s['offCount'],vs,ts,dl)
            for o in s['offenders'][:3]: print('     off:',o)
        else:
            print(' ',json.dumps(s)[:200])
    for k in ['downloadLinks','longStrings','smallButtons']:
        print(' ',k, json.dumps(d.get(k))[:400])
