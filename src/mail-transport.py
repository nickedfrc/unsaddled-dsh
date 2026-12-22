"""Authenticate or send outgoing mail over verified TLS; request arrives on stdin."""
import email.message
import email.parser
import email.policy
import email.utils
import imaplib
import re
import json
import smtplib
import ssl
import sys


def execute(request):
    if request['action'] == 'inbox':
        return read_inbox(request)
    account = request['account']
    context = ssl.create_default_context()
    if account['security'] == 'tls':
        client = smtplib.SMTP_SSL(account['host'], account['port'], timeout=15, context=context)
    else:
        client = smtplib.SMTP(account['host'], account['port'], timeout=15)
    with client:
        client.ehlo()
        if account['security'] == 'starttls':
            client.starttls(context=context)
            client.ehlo()
        client.login(account['username'], account['password'])
        if request['action'] == 'send':
            message = email.message.EmailMessage()
            message['From'] = account['from']
            message['To'] = ', '.join(request['to'])
            message['Subject'] = request['subject']
            if request.get('messageId'):
                message['Message-ID'] = request['messageId']
            message.set_content(request['text'])
            refused = client.send_message(message)
            if refused:
                raise RuntimeError('Some recipients were refused')


def read_inbox(request):
    account, inbox, cursor = request['account'], request['inbox'], request.get('cursor')
    context = ssl.create_default_context()
    # Read-only EXAMINE and BODY.PEEK never mark, move, delete or expunge mail.
    with imaplib.IMAP4_SSL(inbox['host'], inbox['port'], ssl_context=context, timeout=15) as client:
        client.login(account['username'], account['password'])
        if client.select('INBOX', readonly=True)[0] != 'OK':
            raise RuntimeError('Inbox unavailable')
        validity = client.response('UIDVALIDITY')[1][0].decode('ascii')
        uid_next = int(client.response('UIDNEXT')[1][0])
        if not cursor or cursor['validity'] != validity:
            return {'cursor': {'validity': validity, 'next': uid_next}, 'messages': []}
        start = cursor['next']
        if start >= uid_next:
            return {'cursor': {'validity': validity, 'next': uid_next}, 'messages': []}
        # Bound scanning even when a busy mailbox receives many unrelated messages.
        end = min(uid_next - 1, start + 49)
        status, entries = client.uid('fetch', f'{start}:{end}', '(UID BODY.PEEK[]<0.131073>)')
        if status != 'OK':
            raise RuntimeError('Inbox unavailable')
        messages = []
        for entry in entries:
            if not isinstance(entry, tuple) or len(entry) != 2 or len(entry[1]) > 131072:
                continue
            parsed = email.parser.BytesParser(policy=email.policy.default).parsebytes(entry[1])
            if parsed.defects or len(parsed.get_all('From', [])) != 1 or len(parsed.get_all('In-Reply-To', [])) != 1:
                continue
            part = parsed.get_body(preferencelist=('plain',))
            if part is None or part.get_content_disposition() == 'attachment':
                continue
            text = part.get_content()
            if not isinstance(text, str) or len(text) > 4096:
                continue
            reference = str(parsed['In-Reply-To']).strip()
            if not re.fullmatch(r'<unsaddled-[a-f0-9]{64}@[a-zA-Z0-9.-]+>', reference):
                continue
            messages.append({
                'from': [address for _, address in email.utils.getaddresses(parsed.get_all('From', []))],
                'to': [address for _, address in email.utils.getaddresses(parsed.get_all('To', []))],
                'replyTo': reference, 'text': text,
                'automatic': str(parsed.get('Auto-Submitted', 'no')).lower() != 'no' or bool(parsed.get('List-Id')) or str(parsed.get('Precedence', '')).lower() in ('bulk', 'list', 'junk'),
            })
        return {'cursor': {'validity': validity, 'next': end + 1}, 'messages': messages}


if __name__ == '__main__':
    try:
        result = execute(json.load(sys.stdin))
        print(json.dumps({'ok': True, 'result': result}))
    except Exception:
        # SMTP replies may contain account data. Keep those replies out of logs and UI.
        print(json.dumps({'ok': False, 'error': 'Mail operation failed. Check the server, app password and recipients.'}))
        sys.exit(1)
