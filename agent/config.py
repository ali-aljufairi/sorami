"""
Configuration settings for Agent application.
"""

import os

from dotenv import load_dotenv
from googleapiclient.discovery import build
from langchain_openai import ChatOpenAI
from tavily import TavilyClient

load_dotenv()

OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY")
TAVILY_API_KEY = os.environ.get("TAVILY_API_KEY")
YOUTUBE_API_KEY = os.environ.get("YOUTUBE_API_KEY")
GMAIL_USER = os.environ.get("GMAIL_USER")
GMAIL_PASSWORD = os.environ.get("GMAIL_PASS")

SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587

DEBUG = os.environ.get("DEBUG", "False").lower() == "true"

LLM_MODEL = os.environ.get("LLM_MODEL", "gpt-6-luna")
LLM_MAX_TOKENS = int(os.environ.get("LLM_MAX_TOKENS", "8192"))

llm = ChatOpenAI(
    model=LLM_MODEL,
    api_key=OPENAI_API_KEY or "missing",
    max_completion_tokens=LLM_MAX_TOKENS,
    reasoning_effort="low",
    store=False,
    model_kwargs={"response_format": {"type": "json_object"}},
)

tavily_client = TavilyClient(api_key=TAVILY_API_KEY) if TAVILY_API_KEY else None

youtube = (
    build("youtube", "v3", developerKey=YOUTUBE_API_KEY) if YOUTUBE_API_KEY else None
)
