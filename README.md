# Plotthicket

A local workspace for writing games and visual novels. The outline, manuscript and story bible share one screen. Focus mode hides the sidebars. Writing, playback and revision work without a model.

![Plotthicket with the Mittpunkten sample open](docs/editor.jpg)

## Start

Run this from the checkout with Python 3.10 or later. The server uses the standard library and the interface has no build step.

```sh
python3 plotthicket.py
```

Open [Plotthicket](http://127.0.0.1:8797/) if the browser doesn't open automatically. Ctrl+C stops the server. Use `--no-open` to skip launching the browser, `--port` to change the port and `--projects PATH` to choose another project library. Run one server per library.

## Write a scene

1. Click the project and scene titles to rename them. Start typing in the manuscript. **Projects → Open sample** creates an editable copy of the *Mittpunkten* reunion.
2. Use **+ Line** to add a direction or dialogue. Click a speaker or a line’s pencil to reassign it. Ctrl+Enter or Cmd+Enter inserts a line with the same speaker.
3. Select the location below a scene title to change it for that scene. Editing a character or place in **Story bible** renames its linked references. Prose stays as written.
4. Use **Browse all entries** to search and add characters, locations, rules and threads. Mark entries as Draft, Established, Alternative, Open or Retired. Characters use names and initials.
5. Under **Drafts**, save a named version before experimenting. **Storyboard** lets you reorder beats by editing their position. Play the scene, compare the result with a saved draft, or restore a version. Restoring also saves the outgoing version. Drafts capture beats, speaker references and lines. They share the scene metadata and world.
6. **Timeline** compares elapsed time for two characters between two scenes. Add two people to start. The timeline is authored manually. A branching game runtime and automated route checks remain future work.

## Save and recover

Inline edits autosave after a short pause. Ctrl+S or Cmd+S flushes changes. Use Save in dialogs. Wait for **Saved on disk** before shutting down the server. The default library is `projects/` in this checkout, ignored by Git. Each project has a stable folder containing a readable `project.json` and the preceding save in `previous.json`. Treat the latter as a single recovery point. Use **Projects → Backup** for a durable copy, or **Markdown** for the current manuscript. Importing JSON creates a separate project. Each project is limited to 32 MiB.

If another tab has saved changes, the app offers **Save a copy** or **Download** to preserve your work. The server listens on loopback. Keep it on your own computer since it has no sign-in.

The first visit with an empty library copies any existing prototype draft from this browser at the same address into a project. The browser original stays intact. If the library already has projects, choose **Projects → Import prototype draft as a copy**. Browser storage is separate for different profiles, ports, `localhost`, `127.0.0.1` and file URLs.

## Optional AI

Run Ollama locally at `127.0.0.1:11434` with a text model installed. Choose **Ask AI**, pick a model, and write a question or start with a prompt. Review and edit the context before sending. It includes the current scene, linked characters, location and established world entries. The app sends requests only to the local Ollama endpoint. Review the reply, edit it and explicitly add it to notes or append it as a direction. Closing the dialog leaves the manuscript untouched.

## Development

- The application uses `plotthicket.py` and the assets in `web/`. The original [visual studies](prototypes/index.html) remain separate browser-only references.
- Run `python3 -m unittest discover -s tests -v` for the library and AI adapter.
- With Python Playwright and Chrome or Playwright Chromium installed, run `python3 tests/browser.py`. The browser test uses disposable projects, restarts the server and stubs the model.
