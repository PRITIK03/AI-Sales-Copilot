from services.llm_service import call_llm, LLMServiceError

if __name__ == "__main__":
    try:
        result = call_llm(
            "In one short sentence, what does Tesla do?",
            system="You are a concise research assistant.",
        )
        print("LLM call succeeded. Output:")
        print(result)
    except LLMServiceError as e:
        print("LLM call FAILED:")
        print(e)
