#!/usr/bin/env python3
"""Ставит секреты автообновления Tauri в GitHub Actions."""
import base64
import json
import subprocess
import sys
import urllib.request

REPO = "Greznish297477/obscura"
KEY_PATH = r"C:\Users\Gryaz\.obscura\updater.key"
PASS_PATH = r"C:\Users\Gryaz\.obscura\updater-password.txt"


def git_token() -> str:
    out = subprocess.run(
        ["git", "credential", "fill"],
        input="protocol=https\nhost=github.com\n\n",
        capture_output=True, text=True, encoding="utf-8",
    )
    for line in out.stdout.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1]
    raise RuntimeError("token not found")


def seal(public_key_b64: str, value: str) -> str:
    from nacl import public
    box = public.SealedBox(public.PublicKey(base64.b64decode(public_key_b64)))
    return base64.b64encode(box.encrypt(value.encode("utf-8"))).decode("ascii")


def api(method, path, token, body=None):
    url = f"https://api.github.com/repos/{REPO}/{path}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, method=method, data=data, headers={
        "Authorization": f"token {token}",
        "Accept": "application/vnd.github+json",
        "User-Agent": "obscura-setup",
        "Content-Type": "application/json",
    })
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def main() -> int:
    token = git_token()
    with open(KEY_PATH, encoding="utf-8") as f:
        private_key = f.read().strip()
    with open(PASS_PATH, encoding="utf-8-sig") as f:
        password = f.read().strip()

    status, txt = api("GET", "actions/secrets/public-key", token)
    if status != 200:
        print("public-key failed", status, txt, file=sys.stderr)
        return 1
    pk = json.loads(txt)

    secrets = {
        "TAURI_SIGNING_PRIVATE_KEY": private_key,
        "TAURI_SIGNING_PRIVATE_KEY_PASSWORD": password,
    }
    for name, value in secrets.items():
        status, txt = api("PUT", f"actions/secrets/{name}", token, {
            "encrypted_value": seal(pk["key"], value),
            "key_id": pk["key_id"],
        })
        print(f"  {'OK' if status in (201, 204) else 'FAIL'} {name}: {status}")
        if status not in (201, 204):
            print(txt[:300], file=sys.stderr)
            return 1
    print("\nСекреты автообновления установлены.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
