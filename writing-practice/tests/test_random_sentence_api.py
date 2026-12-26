import inspect
import os
import unittest
from unittest.mock import patch

import requests
from fastapi.testclient import TestClient

os.environ.setdefault("GOOGLE_API_KEY", "test-google-key")
os.environ.setdefault("OPENAI_API_KEY", "test-openai-key")

import api as writing_api
from models import Sentence


class RandomSentenceApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(writing_api.api)

    def setUp(self) -> None:
        writing_api.api.dependency_overrides[writing_api.verify_bearer] = lambda: {
            "sub": "test-user"
        }

    def tearDown(self) -> None:
        writing_api.api.dependency_overrides = {}

    def test_random_sentence_returns_fallback_when_word_service_unavailable(
        self,
    ) -> None:
        fallback = writing_api.FALLBACK_SENTENCE_POOL[0]

        with (
            patch.object(
                writing_api.japanese_app,
                "fetch_random_word",
                side_effect=requests.exceptions.ConnectionError("connection refused"),
            ),
            patch("api.random.choice", return_value=fallback),
        ):
            response = self.client.get(
                "/api/writing/random-sentence",
                headers={"Authorization": "Bearer test-token"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), fallback)

    def test_random_word_sentence_returns_fallback_when_word_payload_invalid(
        self,
    ) -> None:
        fallback = writing_api.FALLBACK_SENTENCE_POOL[1]

        with (
            patch.object(
                writing_api.japanese_app,
                "fetch_random_word",
                side_effect=ValueError("invalid word payload"),
            ),
            patch("api.random.choice", return_value=fallback),
        ):
            response = self.client.get(
                "/api/writing/random-word-sentence",
                headers={"Authorization": "Bearer test-token"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), fallback)

    def test_random_sentence_keeps_internal_errors_visible(self) -> None:
        with patch.object(
            writing_api.japanese_app,
            "fetch_random_word",
            side_effect=RuntimeError("unexpected crash"),
        ):
            response = self.client.get(
                "/api/writing/random-sentence",
                headers={"Authorization": "Bearer test-token"},
            )

        self.assertEqual(response.status_code, 500)
        self.assertIn("Error generating random sentence", response.json()["detail"])

    def test_random_sentence_does_not_store_state_on_the_shared_app(self) -> None:
        app = writing_api.japanese_app
        word = {"japanese": "山", "english": "mountain", "romaji": "yama"}
        sentence = Sentence(
            sentence="山です。",
            english="It is a mountain.",
            kanji="山",
            romaji="yama desu.",
        )
        with (
            patch.object(app, "current_word", None),
            patch.object(app, "fetch_random_word", return_value=word),
            patch.object(app, "build_sentence", return_value=sentence),
        ):
            response = self.client.get(
                "/api/writing/random-sentence",
                headers={"Authorization": "Bearer test-token"},
            )
            self.assertIsNone(app.current_word)
            self.assertFalse(hasattr(app, "current_sentence_data"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["word"], "山")
        self.assertEqual(response.json()["sentence"], "山です。")

    def test_blocking_handlers_run_in_the_thread_pool(self) -> None:
        blocking = {
            "/api/writing/random-sentence",
            "/api/writing/random-word-sentence",
            "/api/writing/feedback-word",
            "/api/writing/feedback-sentence",
            "/api/writing/kanji/random",
            "/api/writing/kanji/feedback",
        }
        routes = {
            route.path: route.endpoint
            for route in writing_api.api.routes
            if getattr(route, "path", None) in blocking
        }
        self.assertEqual(set(routes), blocking)
        for path, endpoint in routes.items():
            with self.subTest(path=path):
                self.assertFalse(inspect.iscoroutinefunction(endpoint))


if __name__ == "__main__":
    unittest.main()
