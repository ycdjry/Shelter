#!/usr/bin/env python3
"""The acceptance table keeps itself honest: conditions are locked before the work, a tick needs evidence, and a tick goes
stale when the level changes after it. An item with "files": ["zone_lake.js"] goes stale only when those files change.

  accept.py lock  docs/accept.json                                  once, before building
  accept.py show  docs/accept.json --work game/                     how things stand; ends with 0 only when all passed
  accept.py pass  docs/accept.json ID --evidence FILE --by WHO --says "what is seen in it"
  accept.py fail  docs/accept.json ID --by WHO --says "what is wrong, as a noun"
  accept.py add   docs/accept.json --id ID --words "..." --must "..." --how "..."   new wishes are welcome, old ones stay as they are
"""
import argparse, hashlib, json, os, sys, time
KEYS = ('id', 'words', 'must', 'how', 'who')
def seal(it): return hashlib.sha256(json.dumps([it.get(k, '') for k in KEYS], ensure_ascii=False).encode()).hexdigest()[:12]
def newest(work, only=()):
    t, name = 0, ''
    for root, dirs, files in os.walk(work):
        dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', 'vendor', 'shots')]
        for f in files:
            if f.endswith(('.js', '.html', '.json', '.glb', '.css')) and (not only or f in only):
                m = os.path.getmtime(os.path.join(root, f))
                if m > t: t, name = m, os.path.join(root, f)
    return t, name
def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('do', choices=['lock', 'show', 'pass', 'fail', 'add']); p.add_argument('file'); p.add_argument('item', nargs='?')
    for a in ('work', 'evidence', 'by', 'says', 'id', 'words', 'must', 'how'): p.add_argument('--' + a, default='')
    p.add_argument('--who', default='eye'); a = p.parse_args(); d = json.load(open(a.file, encoding='utf8')); L = d['items']
    if a.do == 'lock':
        if d.get('locked'): sys.exit('already locked; use "add" for new wishes')
        for it in L: it.update(seal=seal(it), state='open')
        d['locked'] = time.strftime('%F %T')
    else:
        if not d.get('locked'): sys.exit('lock it first')
        moved = [it['id'] for it in L if it.get('seal') != seal(it)]
        if moved: sys.exit('CONDITIONS WERE CHANGED after the lock: ' + ', '.join(moved) + '. Put them back; only the person may change them.')
        if a.do == 'add':
            if not (a.id and a.words and a.must and a.how) or any(i['id'] == a.id for i in L): sys.exit('needs a new --id, --words, --must, --how')
            it = dict(id=a.id, words=a.words, must=a.must, how=a.how, who=a.who, state='open'); it['seal'] = seal(it); L.append(it)
        if a.do in ('pass', 'fail'):
            it = next((i for i in L if i['id'] == a.item), None) or sys.exit('no such item')
            if not (a.by and a.says): sys.exit('needs --by and --says')
            if a.do == 'pass':
                if it['who'] == 'person': sys.exit('only the person can pass this one: put it in the morning report')
                if it['who'] == 'eye' and a.by == d.get('maker', 'maker'): sys.exit('the maker does not pass their own picture; ask the reviewer')
                if not (a.evidence and os.path.isfile(a.evidence) and os.path.getsize(a.evidence)): sys.exit('needs --evidence, a file that is there')
            it.setdefault('log', []).append([time.strftime('%F %T'), a.do, a.by, a.says, a.evidence]); it.update(state=a.do, at=time.time(), evidence=a.evidence)
    json.dump(d, open(a.file, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    t, name = newest(a.work) if a.work else (0, ''); n = dict(passed=0, stale=0, failed=0, open=0, person=0)
    for it in L:
        s = 'person' if it['who'] == 'person' else {'pass': 'passed', 'fail': 'failed'}.get(it['state'], 'open')
        if s == 'passed' and ((a.work and it.get('at', 0) < newest(a.work, it.get('files', ()))[0]) or not os.path.isfile(it.get('evidence', ''))): s = 'stale'
        n[s] += 1; last = it['log'][-1][3] if it.get('log') else ''
        if a.do == 'show' and s != 'passed': print(f"{s:7} {it['id']:16} {it['must']}" + (f'   <- {last}' if last else ''))
    print(', '.join(f'{v} {k}' for k, v in n.items()) + (f'   (level last changed: {name})' if n['stale'] else ''))
    sys.exit(0 if a.do != 'show' or not (n['stale'] + n['failed'] + n['open']) else 1)
main()
