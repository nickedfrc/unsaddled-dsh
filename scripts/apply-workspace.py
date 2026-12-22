"""Use the selected Unsaddled workspace for first-use initialization."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
file=root/'vendor/dsh/node_modules/@deepseek-ai/dsh-api-workspace-controller/lib/index.js'
text=file.read_text(encoding='utf-8')
marker='if (process.env.UNSADDLED_WORKSPACE_ROOT) return validateDocumentsDirectory(process.env.UNSADDLED_WORKSPACE_ROOT, platform);'
if marker not in text:
 old='signal.throwIfAborted();\n\tlet directory = documentsDirectory;'
 if old not in text:raise RuntimeError('Unsupported DSH default-workspace implementation')
 text=text.replace(old,'signal.throwIfAborted();\n\t'+marker+'\n\tlet directory = documentsDirectory;',1)
 file.write_text(text,encoding='utf-8')
print('Applied the first-use workspace override.')
