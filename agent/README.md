# Sorami study planner

This FastAPI service builds a Japanese study plan from a learner’s goal and their Sorami progress. The [LangGraph workflow](graph.py) reviews prior study, identifies weak areas, searches optional resources, writes a plan and prepares the email.

## Run locally

Use Python 3.12 or newer. Configure development credentials using the [repository setup](../README.md) and start the Go portal. In this directory run

```sh
uv sync --frozen
uv run --frozen uvicorn api:api --reload --port 8002
```

Clerk verification uses CLERK_ISSUER or a canonical CLERK_JWKS_URL. Custom endpoints require the issuer too. GO_BACKEND_URL must point to the Go API. Configure OPENAI_API_KEY for plans. TAVILY_API_KEY and YOUTUBE_API_KEY enable additional resources. GMAIL_USER and GMAIL_PASS enable delivery to the learner’s account email.

The planner defaults to [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna). Set `LLM_MODEL` to override it. The default `LLM_MAX_TOKENS=8192` applies to each model call and includes reasoning and the JSON plan. Requests use low reasoning effort and are not stored by OpenAI. A model override must be an OpenAI reasoning model with JSON output.

## Requests

The browser uses the authenticated Next.js proxy. Keep the Python service private. POST /api/agent/plan/generate accepts an optional learning_goal and resolves identity from the verified bearer token. The older /api/agent/search/direct route remains available. Use the returned email_sent boolean to distinguish successful delivery from a plan that was generated without sending email.

Use the [offline checks](../docs/rebuild/verification.md) for development. Real credentials may trigger paid requests and email.
