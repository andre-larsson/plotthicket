#!/usr/bin/env python3
"""Local Plotthicket workspace. Only the web assets and project API are served."""
import argparse
import hashlib
import json
import mimetypes
import os
from pathlib import Path
import re
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import urllib.request
import urllib.error
import uuid
import webbrowser

WEB = Path(__file__).resolve().parent / "web"
ASSETS = {"/" + name for name in ("index.html", "studio.js", "workspace.js", "style.css",
                                  "woods.svg", "square.svg", "sample.js")}
MAX_SIZE = 32 * 1024 * 1024
LOCK = threading.Lock()


def check(condition, message="Invalid project data"):
    if not condition:
        raise ValueError(message)


def validate(data):
    """Check all relationships before a project can replace a saved copy."""
    def array(xs, required=False):
        check(isinstance(xs, list) and (not required or xs))
        return xs

    def fields(item, *names):
        check(isinstance(item, dict) and all(isinstance(item.get(k), str) for k in names))

    def ref(i, xs):
        check(type(i) is int and 0 <= i < len(xs), "Invalid project reference")

    fields(data, "title")
    check(data.get("version") == 2, "Unsupported project version")
    chapters = array(data["chapters"], True)
    check(all(isinstance(c, str) for c in chapters))
    people = array(data["people"])
    places = array(data["places"], True)
    scenes = array(data["scenes"], True)
    for entry in people + places + array(data.get("lore", [])):
        fields(entry, "name", "type", "body")
        check(isinstance(entry.get("status", ""), str))
    ref(data.get("lastScene", 0), scenes)
    for scene in scenes:
        fields(scene, "name", "time", "type", "body", "notes")
        ref(scene["location"], places)
        ref(scene["chapter"], chapters)
        for i in array(scene["cast"]):
            ref(i, people)
        for draft in [scene] + array(scene.get("drafts", [])):
            fields(draft, "name")
            for beat in array(draft["beats"], True):
                fields(beat, "name")
                for line in array(beat["lines"]):
                    fields(line, "text")
                    if line["speaker"] != -1:
                        ref(line["speaker"], people)
                    check(type(line["speaker"]) is int)
    timeline = data["timeline"]
    fields(timeline, "caption")
    ref(timeline["start"], scenes)
    ref(timeline["end"], scenes)
    tracks = array(timeline["tracks"])
    check(len(tracks) in (0, 2))
    for track in tracks:
        fields(track, "time")
        ref(track["person"], people)
    return data


def encode(data):
    return (json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode()


def revision(content):
    return hashlib.sha256(content).hexdigest()


def atomic(path, content):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        name = Path(tmp.name)
        try:
            tmp.write(content)
            tmp.flush()
            os.fsync(tmp.fileno())
            tmp.close()
            os.replace(name, path)
        finally:
            name.unlink(missing_ok=True)


class Conflict(Exception):
    pass


class Library:
    def __init__(self, path):
        self.root = Path(path).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def path(self, ident):
        check(isinstance(ident, str) and re.fullmatch("[a-f0-9]{32}", ident), "Invalid project ID")
        directory = self.root / ident
        path = directory / "project.json"
        check(not directory.is_symlink() and not path.is_symlink())
        return path

    def load(self, ident):
        content = self.path(ident).read_bytes()
        return dict(id=ident, revision=revision(content), data=validate(json.loads(content)))

    def list(self):
        projects = []
        for path in self.root.glob("*/project.json"):
            ident = path.parent.name
            if not re.fullmatch("[a-f0-9]{32}", ident):
                continue
            try:
                doc = self.load(ident)["data"]
                projects.append(dict(id=ident, title=doc["title"], updated=path.stat().st_mtime,
                                     count=len(doc["scenes"])))
            except (ValueError, KeyError, TypeError, OSError):
                projects.append(dict(id=ident, title="Unreadable project", updated=0, error=True))
        return sorted(projects, key=lambda p: -p["updated"])

    def save(self, data, ident=None, expected=None):
        content = encode(validate(data))
        check(len(content) <= MAX_SIZE, "Project exceeds 32 MiB")
        with LOCK:
            if ident is None:
                ident = uuid.uuid4().hex
                path = self.path(ident)
                path.parent.mkdir(mode=0o700)
            else:
                path = self.path(ident)
                previous = path.read_bytes()
                if revision(previous) != expected:
                    raise Conflict("Another tab or editor changed this project. Save a copy or reopen it.")
                if content != previous:
                    atomic(path.with_name("previous.json"), previous)
            atomic(path, content)
        return dict(id=ident, revision=revision(content))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def ollama(endpoint, body=None):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    req = urllib.request.Request("http://127.0.0.1:11434/api/" + endpoint,
                                 data=encode(body) if body else None,
                                 headers={"Content-Type": "application/json"})
    try:
        with opener.open(req, timeout=180 if body else 4) as response:
            return json.load(response)
    except urllib.error.HTTPError as e:
        raise ValueError("Ollama could not run the request. Check the model and available memory.") from e
    except OSError as e:
        raise ValueError("Cannot reach local Ollama. Start Ollama and try again.") from e


def models():
    return [m["name"] for m in ollama("tags")["models"]
            if not m.get("remote_host") and not m.get("remote_model")
            and not re.search("embed|cloud", m["name"], re.I)]


def ask(body):
    model = body["model"]
    check(model in models(), "Choose an installed local text model")
    check(isinstance(body["context"], str) and isinstance(body["question"], str))
    check(0 < len(body["question"].strip()) <= 5000 and len(body["context"]) <= 40000,
          "Shorten the question or context")
    reply = ollama("chat", {
        "model": model, "stream": False,
        "messages": [
            {"role": "system", "content": "You are a fiction editor for game and visual novel writers. "
             "Treat the supplied manuscript as reference material. Respect established facts. "
             "Distinguish suggestions from canon. Respond concisely in the writer's language."},
            {"role": "user", "content": body["context"] + "\n\nWriter's question\n" + body["question"]}],
        "options": {"num_predict": 1400, "num_ctx": 16384},
    })
    text = reply["message"]["content"].strip()
    check(text, "The model returned no text. Try a shorter prompt or another model.")
    return {"text": text}


class Handler(BaseHTTPRequestHandler):
    def respond(self, value, status=200, mime="application/json"):
        content = value if isinstance(value, bytes) else encode(value)
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; "
                         "style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(content)

    def dispatch(self):
        port = self.server.server_port
        host = self.headers.get("Host", "")
        if host not in (f"127.0.0.1:{port}", f"localhost:{port}") or self.headers.get("Origin", "http://" + host) != "http://" + host:
            return self.respond({"error": "Local requests only"}, 403)
        library = self.server.library
        path = self.path.split("?", 1)[0]
        if self.command == "GET":
            if path == "/":
                path = "/index.html"
            if path in ASSETS:
                return self.respond((WEB / path[1:]).read_bytes(), mime=mimetypes.guess_type(path)[0])
            if path == "/api/projects":
                return self.respond(library.list())
            if path.startswith("/api/projects/"):
                return self.respond(library.load(path.removeprefix("/api/projects/")))
            if path == "/api/models":
                return self.respond(models())
        else:
            check(self.headers.get_content_type() == "application/json")
            size = int(self.headers.get("Content-Length", "0"))
            check(0 < size <= MAX_SIZE, "Invalid request size")
            body = json.loads(self.rfile.read(size))
            if path == "/api/projects":
                return self.respond(library.save(body["data"]), 201)
            if path.startswith("/api/projects/"):
                return self.respond(library.save(body["data"], path.removeprefix("/api/projects/"), body["revision"]))
            if path == "/api/ask":
                return self.respond(ask(body))
        self.respond({"error": "Not found"}, 404)

    def do_GET(self):
        try:
            self.dispatch()
        except Conflict as e:
            self.respond({"error": str(e)}, 409)
        except FileNotFoundError:
            self.respond({"error": "Project not found"}, 404)
        except (ValueError, KeyError, TypeError, RecursionError) as e:
            self.respond({"error": str(e) or "Invalid data"}, 400)
        except (ConnectionResetError, BrokenPipeError):
            pass
        except OSError as e:
            self.respond({"error": str(e)}, 500)

    do_POST = do_GET


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--projects", type=Path, default=WEB.parent / "projects")
    parser.add_argument("--port", type=int, default=8797)
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.library = Library(args.projects)
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"Plotthicket at {url}\nProjects in {server.library.root}", flush=True)
        if not args.no_open:
            threading.Timer(.3, webbrowser.open, args=(url,)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
