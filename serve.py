"""Small local web server for Wrench Bay 3D. Needs only Python 3, no installs.
  python serve.py          play on this computer
  python serve.py phone    also let phones on the same Wi-Fi connect"""
import functools, http.server, os, socket, sys, webbrowser
ROOT, PORT, PHONE = os.path.dirname(os.path.abspath(__file__)), 8000, 'phone' in sys.argv[1:]

class Handler(http.server.SimpleHTTPRequestHandler):
    # Some Windows setups report .js as plain text, which browsers refuse to run as a module.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream'}
    def log_message(self, *a): pass

for port in range(PORT, PORT + 20):
    try:
        server = http.server.ThreadingHTTPServer(('0.0.0.0' if PHONE else '127.0.0.1', port), functools.partial(Handler, directory=ROOT)); break
    except OSError: continue
else: sys.exit('No free port found between 8000 and 8019.')
print(f'\n  Wrench Bay 3D is running.\n\n  On this computer:  http://localhost:{port}')
if PHONE:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('192.0.2.1', 9)); print(f'  On your phone:     http://{s.getsockname()[0]}:{port}   (same Wi-Fi)')
    except OSError: print("  On your phone:     http://YOUR-COMPUTER-IP:%d   (same Wi-Fi)" % port)
    finally: s.close()
print('\n  Keep this window open while you play. Press Ctrl+C to stop.\n', flush=True)
if '--no-browser' not in sys.argv: webbrowser.open(f'http://localhost:{port}')
try: server.serve_forever()
except KeyboardInterrupt: pass
