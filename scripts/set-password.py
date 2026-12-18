# Change the dashboard password. Reads it from env ADMIN_PASSWORD (never printed or saved) and writes a
# one-shot Cloudflare-MCP `execute` script to /tmp/hg-setpw.js that stores only a salted PBKDF2 hash as the
# ADMIN_PASSWORD_HASH secret and rotates SESSION_SECRET (signs everyone out). Run it via the MCP, then delete the file.
# (With Wrangler instead: python3 scripts/set-password.py --print-hash | npx wrangler secret put ADMIN_PASSWORD_HASH)
import os, sys, hashlib, base64, secrets, json
pw = os.environ['ADMIN_PASSWORD'].encode()
salt = secrets.token_bytes(16); it = 50000
val = f"pbkdf2-sha256${it}${base64.b64encode(salt).decode()}${base64.b64encode(hashlib.pbkdf2_hmac('sha256', pw, salt, it, 32)).decode()}"
if '--print-hash' in sys.argv: sys.stdout.write(val); sys.exit()
os.umask(0o077)
P = '/accounts/YOUR_CLOUDFLARE_ACCOUNT_ID/workers/scripts/d100-gifts/secrets'
open('/tmp/hg-setpw.js', 'w').write(f"""async () => {{
  const a = await cloudflare.request({{ method: 'PUT', path: '{P}', body: {{ name: 'ADMIN_PASSWORD_HASH', text: {json.dumps(val)}, type: 'secret_text' }} }});
  const b = await cloudflare.request({{ method: 'PUT', path: '{P}', body: {{ name: 'SESSION_SECRET', text: {json.dumps(secrets.token_hex(32))}, type: 'secret_text' }} }});
  return {{ hash_set: a.success, session_rotated: b.success }};
}}""")
print('wrote /tmp/hg-setpw.js')
