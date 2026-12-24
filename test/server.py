import http.server, sys, functools, threading
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
H.extensions_map['.wasm']='application/wasm'; H.extensions_map['.js']='text/javascript'; H.extensions_map['.mjs']='text/javascript'
def serve(port, root):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',port), functools.partial(H,directory=root)); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
