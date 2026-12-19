"""Local SMTP server for tests: writes every message to a mailbox file.
python3 tools/smtp_sink.py /tmp/mailbox.txt 2525"""
import sys, time
from aiosmtpd.controller import Controller
BOX = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mailbox.txt'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 2525
class Sink:
    async def handle_DATA(self, server, session, envelope):
        with open(BOX, 'ab') as f: f.write(envelope.content + b'\n=====\n')
        return '250 OK'
Controller(Sink(), hostname='127.0.0.1', port=PORT).start()
print(f'smtp sink on 127.0.0.1:{PORT} -> {BOX}', flush=True)
while True: time.sleep(3600)
