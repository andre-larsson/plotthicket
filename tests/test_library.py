import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from plotthicket import Library, Conflict, ask


def document():
    return dict(version=2, title="Skåne", chapters=["I"], people=[], scenes=[
        dict(name="Departure", time="Dusk", type="Scene", body="", notes="",
             chapter=0, location=0, cast=[], beats=[dict(name="01", lines=[
                 dict(speaker=-1, text="A wet Sunday.")])])
    ], places=[dict(name="Station", type="Place", body="")],
        timeline=dict(caption="Arrival", start=0, end=0, tracks=[]))


class LibraryTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.lib = Library(tmp.name)
        self.doc = document()
        self.created = self.lib.save(self.doc)
        self.id = self.created["id"]
        self.rev = self.created["revision"]

    def test_round_trip(self):
        self.doc["title"] = "Second version"
        self.lib.save(self.doc, self.id, self.rev)
        self.assertEqual(Library(self.lib.root).load(self.id)["data"], self.doc)
        backup = self.lib.path(self.id).with_name("previous.json")
        self.assertEqual(json.loads(backup.read_bytes()), document())

    def test_conflict(self):
        self.doc["title"] = "Another window"
        self.lib.save(self.doc, self.id, self.rev)
        with self.assertRaises(Conflict):
            self.lib.save(document(), self.id, self.rev)
        self.assertEqual(self.lib.list()[0]["title"], self.doc["title"])

    def test_reject_invalid_reference(self):
        self.doc["scenes"][0]["beats"][0]["lines"][0]["speaker"] = 99
        with self.assertRaises(ValueError):
            self.lib.save(self.doc, self.id, self.rev)
        self.assertEqual(self.lib.load(self.id)["revision"], self.rev)

    def test_path_limits(self):
        with self.assertRaises(ValueError):
            self.lib.load("../other")
        (Path(self.lib.root) / ("a"*32)).symlink_to(self.lib.path(self.id).parent)
        with self.assertRaises(ValueError):
            self.lib.load("a"*32)

    @patch("plotthicket.ollama")
    def test_ask(self, ollama):
        ollama.side_effect = [{"models": [{"name": "local"}]}, {"message": {"content": "Why?"}}]
        self.assertEqual(ask({"model": "local", "context": "Draft", "question": "Check"}),
                         {"text": "Why?"})

    @patch("plotthicket.ollama")
    def test_no_remote_models(self, ollama):
        ollama.return_value = {"models": [{"name": "test", "remote_host": "example.org"}]}
        with self.assertRaises(ValueError):
            ask(dict(model="test", context="Draft", question="Check"))
        ollama.assert_called_once_with("tags")
