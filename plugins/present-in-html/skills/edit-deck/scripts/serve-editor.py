#!/usr/bin/env python3
"""Local server for the deck editor. Serves only what the editor needs from the deck's folder:
kp-editor.html, the one deck being edited, and media, font and CSS files. Never a folder listing, never a dotfile or
anything under a dot folder, never a path that leaves the folder (symlinks included), never .txt/.json/.csv/.pdf/other
decks: a deck's own scripts run in the editor's origin, so they can only read what this server hands out.
Requests must name 127.0.0.1:<port> or localhost:<port> as Host (no DNS rebinding). Exits after IDLE seconds unused.
  python3 -I serve-editor.py <folder> <deck.html> <port>
"""
import http.server, os, sys, threading, time, urllib.parse

ROOT, DECK, PORT = os.path.realpath(sys.argv[1]), sys.argv[2], int(sys.argv[3])
DECK = os.path.relpath(os.path.realpath(os.path.join(ROOT, DECK)), ROOT)   # the deck itself may be a link inside the folder
IDLE = 4 * 3600
MEDIA = {'.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg', '.ico', '.mp3', '.m4a', '.wav', '.ogg', '.oga',
         '.mp4', '.webm', '.mov', '.vtt', '.woff', '.woff2', '.ttf', '.otf', '.css'}
HOSTS = {f'127.0.0.1:{PORT}', f'localhost:{PORT}'}
last = [time.time()]

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer'); super().end_headers()
    def allowed(self):
        """Decide on the REAL path (symlinks resolved): the dot, folder and type rules apply to the file that would be
        sent, and that exact file is what translate_path then serves."""
        self._full = None
        if self.headers.get('Host', '') not in HOSTS: return False
        rel = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if '\\' in rel or '\0' in rel: return False
        rel = rel.lstrip('/')
        if not rel or any(p.startswith('.') or p == '' for p in rel.split('/')): return False
        full = os.path.realpath(os.path.join(ROOT, rel))
        if not full.startswith(ROOT + os.sep) or not os.path.isfile(full): return False
        real = os.path.relpath(full, ROOT)
        if any(p.startswith('.') for p in real.split(os.sep)): return False
        if real in ('kp-editor.html', DECK) or os.path.splitext(real)[1].lower() in MEDIA:
            self._full = full; return True
        return False
    def translate_path(self, path): return self._full or os.path.join(ROOT, '.nothing')
    def do_GET(self):
        last[0] = time.time()
        if not self.allowed(): return self.send_error(404)
        super().do_GET()
    def do_HEAD(self):
        if not self.allowed(): return self.send_error(404)
        super().do_HEAD()
    def list_directory(self, path): self.send_error(404); return None
    def do_POST(self): self.send_error(405)
    do_PUT = do_DELETE = do_PATCH = do_OPTIONS = do_POST

srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H)
def watch():
    while time.time() - last[0] < IDLE: time.sleep(60)
    srv.shutdown()
threading.Thread(target=watch, daemon=True).start()
srv.serve_forever()
