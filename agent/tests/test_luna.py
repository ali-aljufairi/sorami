"""Exercise the planner's real LangChain and OpenAI request serialization offline."""

import importlib.util
import json
import os
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx


def load_config(**settings):
    path = Path(__file__).resolve().parents[1] / "config.py"
    spec = importlib.util.spec_from_file_location("test_planner_config", path)
    config = importlib.util.module_from_spec(spec)
    with (
        patch.dict(os.environ, {"OPENAI_API_KEY": "fixture", **settings}, clear=True),
        patch("dotenv.load_dotenv"),
    ):
        spec.loader.exec_module(config)
    return config


class PlannerLunaTests(unittest.TestCase):
    def generate(self, **settings):
        config = load_config(**settings)
        plan = {
            "current_level_assessment": "N5",
            "weak_areas_summary": "Kana",
            "short_term_goals": ["Read あ"],
            "medium_term_goals": ["Read hiragana"],
            "long_term_goals": ["Read a story"],
            "weekly_plans": [],
            "recommended_features": [],
        }
        requests = []

        def send(client, request, **kwargs):
            requests.append(json.loads(request.content))
            return httpx.Response(
                200,
                request=request,
                json={
                    "id": "fixture",
                    "object": "chat.completion",
                    "created": 1,
                    "model": config.LLM_MODEL,
                    "choices": [
                        {
                            "index": 0,
                            "finish_reason": "stop",
                            "message": {
                                "role": "assistant",
                                "content": json.dumps(plan),
                            },
                        }
                    ],
                },
            )

        with (
            patch.object(httpx.Client, "send", send),
            patch.dict("sys.modules", {"config": config}),
        ):
            from nodes import plan_generation_node as node

            with patch.object(node, "llm", config.llm):
                result = node.plan_generation_node(
                    {"user_data": {"profile": {"current_jlpt_level": 5}}}
                )
        self.assertEqual(result, {"learning_plan": plan})
        self.assertEqual(len(requests), 1)
        return requests[0]

    def test_plan_request_and_json_output(self):
        body = self.generate()
        self.assertEqual(body["model"], "gpt-6-luna")
        self.assertEqual(body["max_completion_tokens"], 8192)
        self.assertEqual(body["response_format"], {"type": "json_object"})
        self.assertEqual(body["reasoning_effort"], "low")
        self.assertIs(body["store"], False)
        self.assertNotIn("temperature", body)
        self.assertNotIn("max_tokens", body)

    def test_model_and_limit_can_be_overridden(self):
        body = self.generate(LLM_MODEL="fixture-model", LLM_MAX_TOKENS="4096")
        self.assertEqual(body["model"], "fixture-model")
        self.assertEqual(body["max_completion_tokens"], 4096)
