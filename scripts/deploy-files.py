#!/usr/bin/env python3
"""Deploy a built static folder to Vercel as a new (public) project.

Large files go through the file-upload API (/v2/files) so binary assets such as
PDFs survive; the deployment then references them by sha1.

usage: python3 deploy-files.py --dir dist --name zanqa-merge-preview --token-file PATH
"""
import argparse, hashlib, json, mimetypes, os, sys, time, urllib.error, urllib.request

API = "https://api.vercel.com"


def request(url, token, data=None, headers=None, method=None):
    req = urllib.request.Request(url, data=data, method=method or ("POST" if data else "GET"))
    req.add_header("Authorization", "Bearer " + token)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            body = resp.read()
            return json.loads(body) if body else {}
    except urllib.error.HTTPError as exc:
        raise SystemExit("HTTP %s %s\n%s" % (exc.code, url, exc.read().decode("utf-8", "replace")[:800]))


def collect(root):
    out = []
    for base, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if d not in {".git", "node_modules"}]
        for name in names:
            path = os.path.join(base, name)
            rel = os.path.relpath(path, root).replace(os.sep, "/")
            out.append((rel, path))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--token-file", required=True)
    args = ap.parse_args()

    token = open(args.token_file, encoding="utf-8").read().strip()
    if not token:
        raise SystemExit("empty token file")

    files = collect(args.dir)
    total = sum(os.path.getsize(p) for _, p in files)
    print("uploading %d files, %.1f MB" % (len(files), total / 1048576))

    entries = []
    for rel, path in files:
        with open(path, "rb") as fh:
            blob = fh.read()
        sha = hashlib.sha1(blob).hexdigest()
        mime = mimetypes.guess_type(rel)[0] or "application/octet-stream"
        request(
            API + "/v2/files",
            token,
            data=blob,
            headers={"Content-Type": mime, "x-vercel-digest": sha, "Content-Length": str(len(blob))},
        )
        entries.append({"file": rel, "sha": sha, "size": len(blob)})

    payload = {
        "name": args.name,
        "files": entries,
        "target": "production",
        "projectSettings": {"framework": None, "buildCommand": None, "outputDirectory": None},
    }
    dep = request(API + "/v13/deployments", token, data=json.dumps(payload).encode(),
                  headers={"Content-Type": "application/json"})
    print("created:", dep.get("id"), dep.get("url"), dep.get("readyState"))
    dep_id = dep["id"]
    for _ in range(80):
        time.sleep(6)
        info = request(API + "/v13/deployments/" + dep_id, token)
        state = info.get("readyState") or info.get("state")
        print("state:", state)
        if state in ("READY", "ERROR", "CANCELED"):
            if state != "READY":
                raise SystemExit("deployment ended in state %s" % state)
            print("url: https://" + info["url"])
            aliases = info.get("alias") or []
            for a in aliases:
                print("alias: https://" + a)
            return
    raise SystemExit("timed out waiting for deployment")


if __name__ == "__main__":
    main()
