"""End-to-end check with isolated browser storage and a disposable project library."""
from contextlib import contextmanager
from pathlib import Path
import shutil
import sys
import tempfile
from threading import Thread
from unittest.mock import patch

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import plotthicket as pt


@contextmanager
def serve(folder, port=0):
    class Quiet(pt.Handler):
        def log_message(self, *args):
            pass

    with pt.ThreadingHTTPServer(("127.0.0.1", port), Quiet) as server:
        server.library = pt.Library(folder)
        thread = Thread(target=server.serve_forever)
        thread.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            thread.join()


def fake_ollama(endpoint, body=None):
    if endpoint == "tags":
        return {"models": [{"name": "test-model"}]}
    assert "Last night." in body["messages"][-1]["content"]
    return {"message": {"content": "Consider the time gap."}}


def check(a, folder, errors):
    def button(name):
        return a.get_by_role("button", name=name, exact=True).first

    def close():
        a.keyboard.press("Escape")

    def saved():
        a.get_by_text('Saved on disk', exact=True).wait_for()

    with serve(folder) as port:
        url = f"http://127.0.0.1:{port}/"
        a.goto(url)
        a.locator(".dark .manuscript").wait_for()
        assert a.locator("h1").inner_text() == "Untitled scene"
        a.locator("header .project .field").fill("My novel")
        a.locator(".line .copy").fill("An opening line.")
        a.keyboard.press("Control+Enter")
        a.keyboard.type("Second line.")
        saved()
    with serve(folder, port):
        a.reload()
        a.get_by_text("Second line.", exact=True).wait_for()
        button("Drafts").click()
        button("Save current draft").click()
        close()
        a.locator(".line .copy").first.fill("A different line.")
        button("Drafts").click()
        a.locator(".files button").first.click()
        assert "An opening line." in a.locator(".compare").inner_text()
        button("Use this version").click()
        assert "An opening line." in a.locator("article").inner_text()
        button("Open story bible").click()
        button("New World rules and threads").click()
        a.locator('[name=name]').fill("Rule")
        a.locator('[name=status]').select_option("Established")
        button("Save").click()
        saved()
        a.locator("button.brand").click()
        with a.expect_download() as dl:
            button("Markdown").click()
        assert "An opening line." in Path(dl.value.path()).read_text()
        with a.expect_download() as dl:
            button("Backup").click()
        backup = dl.value.path()
        button("Open sample").click()
        a.get_by_role("heading", name="The reunion").wait_for()
        a.locator(".person").first.click()
        a.locator('[name=name]').fill("June")
        button("Save").click()
        a.locator('a[href="#storyboard"]').click()
        a.locator(".strip button").nth(1).click()
        assert "June" in a.locator(".screen").inner_text()
        button("Play scene").click()
        button("Next").click()
        close()
        a.locator('a[href="#timeline"]').click()
        a.locator(".ntrack1").click()
        a.get_by_label("Elapsed time", exact=True).fill("Six months")
        a.locator('a[href="#write"]').click()
        button("Ask AI").click()
        a.locator('#assistant select').select_option('test-model')
        button("Inspire").click()
        button("Ask").click()
        button("Add to notes").click()
        assert "Consider the time gap." in a.locator(".note").inner_text()
        saved()
        for width in [1440, 1000, 390, 320]:
            a.set_viewport_size(dict(width=width, height=840))
            for route in ["storyboard", "timeline", "write"]:
                a.locator(f'a[href="#{route}"]').first.click()
                a.locator(f'.nav.active[href="#{route}"]').wait_for()
                assert a.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, route)
        a.set_viewport_size(dict(width=1440, height=900))
        a.locator("button.brand").click()
        a.locator('input[type=file]').set_input_files(backup)
        a.get_by_text("Second line.", exact=True).wait_for()
        other = a.context.new_page()
        other.goto(url)
        other.locator("h1").wait_for()
        a.locator("h1 .field").fill("Mine")
        saved()
        other.locator("h1 .field").fill("Other")
        other.locator(".warning").wait_for()
        other.locator(".warning button").nth(1).click()
        other.locator(".warning").wait_for(state="hidden")
        a.reload()
        a.get_by_text("Other", exact=True).first.wait_for()
        a.locator("button.brand").click()
        a.locator(".files button").nth(1).click()
        a.locator("h1").get_by_text("Mine").wait_for()
        a.locator("button.brand").click()
        button("New project").click()
        a.locator('dialog input[name=title]').fill("Other project")
        button("Create project").click()
        a.locator("header .project").get_by_text("Other project").wait_for()
        a.locator("h1").get_by_text("Untitled scene").wait_for()
        assert not errors, errors

    with tempfile.TemporaryDirectory() as fresh, serve(fresh) as port:
        legacy = a.context.new_page()
        legacy.add_init_script("""localStorage.setItem('plotthicket-prototypes-1',
            JSON.stringify({scenes:Array(6).fill(['Scene','Hotel','Dusk',[['A',0,[['Woman','Previous draft']]]]]),
            facts:[['Hotel','Place',''],['Woman','Character',''],['Traveller','Character',''],
            ['Scene','Scene','']],notes:Array(6).fill('My notes')}))""")
        legacy.goto(f"http://127.0.0.1:{port}/")
        legacy.get_by_text("Prototype draft imported").wait_for(timeout=4000)
        legacy.get_by_text("Continue",exact=True).click()
        legacy.get_by_text("Previous draft",exact=True).wait_for(timeout=4000)
        assert pt.Library(fresh).list()[0]["count"] == 6


if __name__ == "__main__":
    with sync_playwright() as p, tempfile.TemporaryDirectory() as storage:
        browser = p.chromium.launch(executable_path=shutil.which("google-chrome"))
        page = browser.new_context(viewport={"width": 1440, "height": 900}).new_page()
        page.set_default_timeout(4000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        with patch.object(pt, "ollama", fake_ollama):
            try:
                check(page, storage, errors)
            except Exception:
                print(errors, page.locator("body").inner_text()[:1000])
                raise
        browser.close()
        print("Browser checks passed")
