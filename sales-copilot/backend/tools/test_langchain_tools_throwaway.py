from __future__ import annotations

import sys
from pathlib import Path

THIS_DIR = Path(__file__).resolve().parent
BACKEND_DIR = THIS_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import config  # noqa: F401  (triggers _pydeps sys.path injection)

from langchain_core.utils.function_calling import convert_to_openai_tool
from langchain_core.language_models.fake_chat_models import FakeListChatModel

from tools.langchain_tools import (
    SALES_TOOLS,
    get_company_news_tool,
    scrape_website_tool,
    search_company_tool,
)


def main() -> int:
    print("=" * 60)
    print("Step 2: LangChain tool wrapping — standalone syntax check")
    print("=" * 60)

    expected_names = {"search_company", "get_company_news", "scrape_website"}
    actual_names = {t.name for t in SALES_TOOLS}
    assert actual_names == expected_names, f"Tool name mismatch: {actual_names}"
    print(f"[OK] SALES_TOOLS exposes exactly {len(SALES_TOOLS)} tools: {sorted(actual_names)}")

    for raw_tool in SALES_TOOLS:
        assert raw_tool.name, f"Tool has empty name: {raw_tool!r}"
        assert raw_tool.description and len(raw_tool.description) >= 50, (
            f"Tool {raw_tool.name!r} description too short ({len(raw_tool.description)} chars). "
            "LLM uses the description to decide when to call it, so it must be specific."
        )
        assert "use this tool to" in raw_tool.description.lower() or "call it" in raw_tool.description.lower(), (
            f"Tool {raw_tool.name!r} description doesn't tell the agent WHEN to call it. "
            "The docstring is the LLM's decision guide."
        )
        print(f"  [OK] {raw_tool.name}: desc_len={len(raw_tool.description)} chars")

    assert search_company_tool.name == "search_company"
    assert get_company_news_tool.name == "get_company_news"
    assert scrape_website_tool.name == "scrape_website"
    print("[OK] Individual tool exports have correct names.")

    openai_schemas = [convert_to_openai_tool(t) for t in SALES_TOOLS]
    print(f"[OK] Converted all {len(SALES_TOOLS)} tools to OpenAI tool-calling schemas via convert_to_openai_tool(). No network calls.")

    bound_names = []
    for schema in openai_schemas:
        fn = schema.get("function", {}) if isinstance(schema, dict) else {}
        name = fn.get("name") if fn else None
        params = fn.get("parameters", {}) if fn else {}
        if name:
            bound_names.append(name)
        props = list(params.get("properties", {}).keys()) if params else []
        required = params.get("required", []) if params else []
        assert name, f"Schema has no tool name: {schema!r}"
        assert props, f"{name}: schema has no input properties declared"
        assert set(required) <= set(props), f"{name}: required fields not in properties"
        print(f"  [OK] schema[{name!r}]: inputs={props}, required={required}")
    assert set(bound_names) == expected_names, f"Tool schema names mismatch: {bound_names}"

    # Argument schema sanity — confirm each tool's args_schema references the correct single field.
    from pydantic import BaseModel
    for t in SALES_TOOLS:
        args_schema = t.args_schema
        assert args_schema is not None, f"{t.name} has no args_schema"
        assert issubclass(args_schema, BaseModel), f"{t.name} args_schema not a Pydantic model"
        fields = list(args_schema.model_fields.keys())
        assert len(fields) == 1, f"{t.name} should have exactly 1 input field, got: {fields}"
        if t.name == "scrape_website":
            assert fields[0] == "url", f"scrape_website input should be 'url', got {fields[0]}"
        else:
            assert fields[0] == "company_name", f"{t.name} input should be 'company_name', got {fields[0]}"
        print(f"  [OK] {t.name}.args_schema field = {fields[0]!r}")

    print("\n" + "=" * 60)
    print("ALL CHECKS PASSED — tool wrapping is syntactically valid.")
    print("=" * 60)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
