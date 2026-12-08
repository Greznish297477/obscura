#!/usr/bin/env python3
"""Устанавливает GitHub Actions secrets для подписи Android-APK Obscura.
Читает keystore и keystore.properties, шифрует libsodium sealed box, отправляет через API.
"""
import base64
import json
import os
import subprocess
import sys
import urllib.request

REPO = "Greznish297477/obscura"
KEYSTORE_PATH = r"C:\Users\Gryaz\.obscura\signing\obscura-release.keystore"
PROPS_PATH = r"C:\Users\Gryaz\.obscura\signing\keystore.properties"


def git_token() -> str:
    out = subprocess.run(
        ["git", "credential", "fill"],
        input="protocol=https\nhost=github.com\n\n",
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    for line in out.stdout.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1]
    raise RuntimeError("token not found")


def load_props(path: str) -> dict:
    props = {}
    with open(path, encoding="utf-8-sig") as f:
        for line in f:
            line = line.strip()
            if "=" in line and not line.startswith("#"):
                k, v = line.split("=", 1)
                props[k.strip()] = v.strip()
    return props


def seal(public_key_b64: str, value: str) -> str:
    from nacl import public

    pub = public.PublicKey(base64.b64decode(public_key_b64))
    box = public.SealedBox(pub)
    enc = box.encrypt(value.encode("utf-8"))
    return base64.b64encode(enc).decode("ascii")


def api(method: str, path: str, token: str, body=None):
    url = f"https://api.github.com/repos/{REPO}/{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        url,
        method=method,
        data=data,
        headers={
            "Authorization": f"token {token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": "obscura-setup",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req) as r:
            txt = r.read().decode("utf-8")
            return r.status, txt
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8")


def main() -> int:
    token = git_token()
    props = load_props(PROPS_PATH)

    # Публичный ключ репозитория для шифрования секретов
    status, txt = api("GET", "actions/secrets/public-key", token)
    if status != 200:
        print(f"public-key failed: {status} {txt}", file=sys.stderr)
        return 1
    pk = json.loads(txt)
    print(f"repo public key: id={pk['key_id']}")

    with open(KEYSTORE_PATH, "rb") as f:
        keystore_b64 = base64.b64encode(f.read()).decode("ascii")

    secrets = {
        "ANDROID_KEYSTORE_BASE64": keystore_b64,
        "ANDROID_KEYSTORE_PASSWORD": props.get("storePassword", ""),
        "ANDROID_KEY_ALIAS": props.get("keyAlias", "obscura"),
        "ANDROID_KEY_PASSWORD": props.get("keyPassword", ""),
    }

    for name, value in secrets.items():
        sealed = seal(pk["key"], value)
        body = {"encrypted_value": sealed, "key_id": pk["key_id"]}
        status, txt = api("PUT", f"actions/secrets/{name}", token, body)
        ok = status in (201, 204)
        print(f"  {'OK' if ok else 'FAIL'} {name}: {status}")
        if not ok:
            print(f"     {txt[:200]}", file=sys.stderr)
            return 1
    print("\nВсе секреты установлены. Теперь можно пересобрать Android.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
