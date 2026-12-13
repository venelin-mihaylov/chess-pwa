"""Local dev server for the app: like `python3 -m http.server`, but tells browsers
not to cache, so every reload picks up edited files.

    python3 tools/serve.py [port]      # default 8765, listens on all interfaces
"""
import functools
import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    handler = functools.partial(NoCacheHandler, directory=root)
    with http.server.ThreadingHTTPServer(("0.0.0.0", port), handler) as httpd:
        print(f"Serving {root} on http://0.0.0.0:{port}", flush=True)
        httpd.serve_forever()
