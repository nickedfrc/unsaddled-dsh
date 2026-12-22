"""Add reviewed current model descriptors and the Gemini 4 wire-format fix."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
modules=root/'vendor/dsh/node_modules'
pi=modules/'@earendil-works/pi-ai/dist'
supplement=json.loads((root/'plugins/model-compat/catalog.json').read_text(encoding='utf-8'))
for model in supplement['models']:
 file=pi/'providers/data'/f"{model['provider']}.json"
 catalog=json.loads(file.read_text(encoding='utf-8'))
 catalog.setdefault(model['api'],{})['chat:'+model['id']]={**model,'baseUrl':{'openai':'https://api.openai.com/v1','anthropic':'https://api.anthropic.com','google':'https://generativelanguage.googleapis.com/v1beta'}[model['provider']]}
 file.write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf-8')
file=pi/'api/google-shared.js';text=file.read_text(encoding='utf-8')
marker='/^gemini-4-(?:carbon|neon)$/.test(id) ||'
if marker not in text:
 old='id === "gemini-flash-latest" ||'
 if old not in text:raise RuntimeError('Unsupported Gemini thinking-level implementation')
 text=text.replace(old,marker+'\n        '+old,1);file.write_text(text,encoding='utf-8')
print('Applied reviewed model descriptors and Gemini 4 thinking levels.')
