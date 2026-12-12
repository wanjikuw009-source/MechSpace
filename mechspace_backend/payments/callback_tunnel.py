import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


DJANGO_CALLBACK = 'http://127.0.0.1:8000/api/payments/callback/'
CALLBACK_PATH = '/api/payments/callback/'
MAX_CALLBACK_SIZE = 65536


class CallbackOnlyHandler(BaseHTTPRequestHandler):
    def _respond(self, status_code, body):
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(body)

    def _reject(self):
        self._respond(
            404,
            json.dumps({'detail': 'Not found.'}).encode('utf-8'),
        )

    def do_POST(self):
        parsed_url = urlsplit(self.path)
        if parsed_url.path != CALLBACK_PATH:
            self._reject()
            return

        content_type = self.headers.get('Content-Type', '').split(';', 1)[0]
        if content_type.strip().lower() != 'application/json':
            self._respond(
                400,
                json.dumps({'detail': 'Expected JSON.'}).encode('utf-8'),
            )
            return

        try:
            content_length = int(self.headers.get('Content-Length', ''))
        except ValueError:
            content_length = -1
        if content_length < 0:
            self._respond(
                411,
                json.dumps({'detail': 'Content-Length is required.'}).encode('utf-8'),
            )
            return
        if content_length > MAX_CALLBACK_SIZE:
            self._respond(
                413,
                json.dumps({'detail': 'Request is too large.'}).encode('utf-8'),
            )
            return

        payload = self.rfile.read(content_length)
        query = f'?{parsed_url.query}' if parsed_url.query else ''
        request = Request(
            f'{DJANGO_CALLBACK}{query}',
            data=payload,
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            with urlopen(request, timeout=20) as response:
                status_code = response.status
                response_body = response.read()
        except HTTPError as error:
            status_code = error.code
            response_body = error.read()
        except (URLError, TimeoutError, OSError):
            status_code = 502
            response_body = json.dumps({
                'detail': 'The local Django callback is unavailable.',
            }).encode('utf-8')
        self._respond(status_code, response_body)

    def do_GET(self):
        self._reject()

    def do_HEAD(self):
        self._reject()

    def do_PUT(self):
        self._reject()

    def do_PATCH(self):
        self._reject()

    def do_DELETE(self):
        self._reject()

    def do_OPTIONS(self):
        self._reject()

    def log_message(self, format_string, *args):
        return


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 8001), CallbackOnlyHandler)
    print('Callback-only tunnel proxy listening on 127.0.0.1:8001.')
    print('Forwarding only POST /api/payments/callback/ to Django on port 8000.')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
