#!/usr/bin/env python3
"""简单的 HTTPS 服务器，使用自签名证书"""

import ssl
import http.server
import socketserver
import os
import tempfile
import subprocess
import sys

PORT = 8443
DIR = os.path.dirname(os.path.abspath(__file__))

# 用 openssl 生成自签名证书
cert_file = os.path.join(DIR, 'cert.pem')
key_file = os.path.join(DIR, 'key.pem')

if not os.path.exists(cert_file) or not os.path.exists(key_file):
    print('🔐 生成自签名证书...')
    subprocess.run([
        'openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-keyout', key_file,
        '-out', cert_file, '-days', '365', '-nodes',
        '-subj', '/CN=localhost/O=自律打卡/C=CN',
        '-addext', 'subjectAltName=IP:192.168.3.6'
    ], check=True)
    print('✅ 证书已生成')

# HTTPS 服务器
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIR, **kwargs)

httpd = socketserver.TCPServer(('0.0.0.0', PORT), Handler)

# 包装 SSL
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain(cert_file, key_file)
httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)

print(f'🔒 HTTPS 服务器已启动')
print(f'   电脑访问: https://localhost:{PORT}')
print(f'   手机访问: https://192.168.3.6:{PORT}')
print(f'   ⚠️ 手机首次打开会提示不安全，点"高级/继续访问"即可')
print(f'   按 Ctrl+C 停止')

try:
    httpd.serve_forever()
except KeyboardInterrupt:
    print('\n👋 服务器已停止')
    httpd.server_close()
