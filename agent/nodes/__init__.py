from langchain_core.exceptions import LangChainException
from openai import OpenAIError

MODEL_ERRORS = (
    OpenAIError,
    LangChainException,
    ValueError,
    TypeError,
    KeyError,
    IndexError,
    AttributeError,
)
