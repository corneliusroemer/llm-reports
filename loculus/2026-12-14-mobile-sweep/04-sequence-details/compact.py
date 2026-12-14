import json,glob,os
D=os.path.dirname(os.path.abspath(__file__))
for f in sorted(glob.glob(D+'/results/*.json')):
    d=json.load(open(f))
    steps=[s for s in d['steps'] if 'docScrollW' in s]
    maxdoc=max(s['docScrollW'] for s in steps); minscale=min(s.get('scale',1) for s in steps)
    maxiw=max(s.get('iw',0) for s in steps)
    print(os.path.basename(f), 'maxDocW',maxdoc,'maxInnerW',maxiw,'minScale',minscale,'errs',len(d['pageErrors']),'menus',d.get('menuButtons'),'showMore',d.get('showMoreButtons'),'hist',d.get('historyButtons'))
    for s in d['steps']:
        if 'panel' in s: print('   MENU',s['label'][:60],s['panel'],'docW',s['docScrollW'])
        if 'error' in s: print('   ERR',s['label'],s['error'][:120])
        if 'dialog' in s and s.get('dialog') and 'tableRight' in (s['dialog'] or {}): print('   DIALOG',s['label'][:40],s['dialog'])
        if 'label' in s and s['label'].startswith('tab') and 'select=' in s['label']:
            print('   ',s['label'][:60],'viewer',s['viewer'] and (s['viewer']['taScrollW'],s['viewer']['taClientW'],s['viewer']['scrollerSW'],s['viewer']['scrollerCW']), 'docW', s['docScrollW'])
    print('   tabs rows', [s['tabs']['rows'] for s in steps if s.get('tabs')][:1], 'tabRight', max([s['tabs']['tabRight'] for s in steps if s.get('tabs')] or [0]))
    print('   clippedSample', [ (c['text'][:30], c['sw'], c['cw']) for c in steps[0]['clipped'] if 'hamburger' not in c['text']][:4])
    print('   downloads', d['downloadLinks']); print('   smallBtns', d['smallButtons'][:12]); print('   longStr', d['longStrings'][:3])
    print('   offenders max count', max(s.get('offCount',0) for s in steps))
