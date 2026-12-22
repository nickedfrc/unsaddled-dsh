"""Add one explicit skill seat immediately after the pinned permission seat."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
target=root/'vendor/dsh/node_modules/@deepseek-ai/dsh-client-ui-conversation/lib/client.js'
text=target.read_text(encoding='utf-8')
marker='renderSlot("conversation.input.skills", {})'
if marker not in text:
    anchor='renderSlot("conversation.input.permission", { locked }),'
    declaration='"conversation.input.left": {\n'
    if text.count(anchor)!=1 or text.count(declaration)!=1:
        raise RuntimeError('Unsupported pinned composer layout; skill seat was not patched.')
    text=text.replace(anchor,anchor+' sessionId === void 0 ? null : '+marker+',',1)
    text=text.replace(declaration,'"conversation.input.skills": { kind: "list", scope: "session" },\n\t\t\t\t\t'+declaration,1)
if marker in text and 'sessionId === void 0 ? null : '+marker not in text:
    text=text.replace(marker,'sessionId === void 0 ? null : '+marker,1)
target.write_text(text,encoding='utf-8')
print('Composer skill seat is directly beside the permission control.')
