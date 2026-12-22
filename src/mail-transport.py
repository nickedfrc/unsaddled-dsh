"""Authenticate or send outgoing mail over verified TLS; request arrives on stdin."""
import email.message
import json
import smtplib
import ssl
import sys


def execute(request):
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
            message.set_content(request['text'])
            refused = client.send_message(message)
            if refused:
                raise RuntimeError('Some recipients were refused')


if __name__ == '__main__':
    try:
        execute(json.load(sys.stdin))
        print(json.dumps({'ok': True}))
    except Exception:
        # SMTP replies may contain account data. Keep those replies out of logs and UI.
        print(json.dumps({'ok': False, 'error': 'Mail operation failed. Check the server, app password and recipients.'}))
        sys.exit(1)
