from pathlib import Path
import json
root=Path(__file__).resolve().parents[1];base=root/'vendor';file=base/'LICENSES/npm-packages.json';records=json.loads(file.read_text(encoding='utf-8'));records=[r for r in records if not r.get('packageRoot','').startswith('portable-images/')]
modules=base/'portable-images/node_modules'
for manifest in list(modules.glob('*/package.json'))+list(modules.glob('@*/*/package.json')):
 m=json.loads(manifest.read_text(encoding='utf-8'));folder=manifest.parent;files=[p for p in folder.iterdir() if p.is_file() and p.name.lower().startswith(('license','copying','notice','copyright'))]
 records.append({'name':m['name'],'version':m['version'],'license':m.get('license'),'repository':m.get('repository'),'packageRoot':str(folder.relative_to(base)),'notice_files':[str(p.relative_to(base)) for p in files]})
file.write_text(json.dumps(records,indent=2)+'\n')
