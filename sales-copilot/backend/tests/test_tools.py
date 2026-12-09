"""Tests for the three research tools (search, news, scraper).

All tests use mocked network responses — no live API calls, so the
test suite runs offline and fast.

Run: pytest tests/test_tools.py -v
"""

import sys
from pathlib import Path
from unittest.mock import patch, MagicMock

# Ensure backend is importable
BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))


# ---- search_company tests ----

def test_search_company_success():
    """Mock Tavily returning results, verify parsed CompanySearchResult list."""
    from tools.search_tool import search_company
    from schemas.company import CompanySearchResult

    mock_response = {
        "results": [
            {
                "title": "Tesla - Wikipedia",
                "content": "Tesla Inc. is an electric vehicle manufacturer.",
                "url": "https://en.wikipedia.org/wiki/Tesla,_Inc.",
            },
            {
                "title": "Tesla Official Site",
                "content": "Electric cars and clean energy products.",
                "url": "https://www.tesla.com",
            },
        ]
    }

    mock_client = MagicMock()
    mock_client.search.return_value = mock_response

    with patch("tools.search_tool.TavilyClient", return_value=mock_client):
        results = search_company("Tesla")

    assert len(results) == 2
    assert all(isinstance(r, CompanySearchResult) for r in results)
    assert results[0].name == "Tesla - Wikipedia"
    assert results[0].source_url == "https://en.wikipedia.org/wiki/Tesla,_Inc."
    assert "electric vehicle manufacturer" in results[0].description
    assert results[1].source_url == "https://www.tesla.com"


def test_search_company_skips_incomplete_results():
    """Results missing title, content, or url should be filtered out.
    Note: None title falls back to company name (existing behavior).
    """
    from tools.search_tool import search_company

    mock_response = {
        "results": [
            {"title": "Valid Co", "content": "desc", "url": "https://valid.com"},
            {"title": "", "content": "no url", "url": ""},  # missing url
            {"title": "No content", "content": "", "url": "https://missing.com"},  # missing content
            {"title": None, "content": "no title", "url": "https://notitle.com"},  # None title falls back to company name
        ]
    }

    mock_client = MagicMock()
    mock_client.search.return_value = mock_response

    with patch("tools.search_tool.TavilyClient", return_value=mock_client):
        results = search_company("TestCo")

    # Valid result + None title (falls back to query name) = 2
    assert len(results) == 2
    assert results[0].name == "Valid Co"
    # None title falls back to "TestCo" (the company_name argument)
    assert results[1].name == "TestCo"


def test_search_company_empty_query():
    """Empty/whitespace company_name should return an empty list without API call."""
    from tools.search_tool import search_company

    mock_client = MagicMock()

    with patch("tools.search_tool.TavilyClient", return_value=mock_client):
        results = search_company("")
        results2 = search_company("   ")

    assert results == []
    assert results2 == []
    mock_client.search.assert_not_called()


def test_search_company_api_exception_returns_empty():
    """On any Tavily exception, should return [] (never crash)."""
    from tools.search_tool import search_company

    mock_client = MagicMock()
    mock_client.search.side_effect = ConnectionError("Network down")

    with patch("tools.search_tool.TavilyClient", return_value=mock_client):
        results = search_company("Tesla")

    assert results == []


def test_search_company_no_results_key():
    """If Tavily response lacks 'results' key, should return []."""
    from tools.search_tool import search_company

    mock_client = MagicMock()
    mock_client.search.return_value = {"unexpected_key": []}

    with patch("tools.search_tool.TavilyClient", return_value=mock_client):
        results = search_company("GhostCo")

    assert results == []


# ---- news_tool tests ----

def test_get_company_news_success():
    """Mock NewsAPI returning articles, verify parsed NewsItem list."""
    from tools.news_tool import get_company_news
    from schemas.company import NewsItem

    mock_response = {
        "status": "ok",
        "articles": [
            {
                "title": "Tesla announces new Gigafactory",
                "publishedAt": "2024-01-15T10:00:00Z",
                "url": "https://techcrunch.com/tesla-gigafactory",
                "description": "Tesla plans to build a new factory in Mexico.",
            },
            {
                "title": "Tesla Q4 Revenue Beats Expectations",
                "publishedAt": "2024-01-10T08:30:00Z",
                "url": "https://example.com/tesla-q4",
                "description": "Strong demand for Model Y.",
            },
        ]
    }

    mock_resp = MagicMock()
    mock_resp.json.return_value = mock_response
    mock_resp.raise_for_status = MagicMock()

    with patch("tools.news_tool.requests.get", return_value=mock_resp):
        results = get_company_news("Tesla")

    assert len(results) == 2
    assert all(isinstance(r, NewsItem) for r in results)
    assert results[0].headline == "Tesla announces new Gigafactory"
    assert results[0].date == "2024-01-15T10:00:00Z"
    assert results[0].source_url == "https://techcrunch.com/tesla-gigafactory"
    assert "Mexico" in results[0].summary


def test_get_company_news_empty_query():
    """Empty company_name should return [] without API call."""
    from tools.news_tool import get_company_news

    mock_resp = MagicMock()

    with patch("tools.news_tool.requests.get", return_value=mock_resp):
        results = get_company_news("")
        results2 = get_company_news("   ")

    assert results == []
    assert results2 == []


def test_get_company_news_non_ok_status():
    """NewsAPI returning non-ok status should return []."""
    from tools.news_tool import get_company_news

    mock_resp = MagicMock()
    mock_resp.json.return_value = {"status": "error", "message": "Invalid API key"}
    mock_resp.raise_for_status = MagicMock()

    with patch("tools.news_tool.requests.get", return_value=mock_resp):
        results = get_company_news("Tesla")

    assert results == []


def test_get_company_news_http_error():
    """HTTP errors (e.g. 401, 429) should return [] without raising."""
    import requests
    from tools.news_tool import get_company_news

    mock_resp = MagicMock()
    mock_resp.json.return_value = {}
    mock_resp.raise_for_status.side_effect = requests.HTTPError("429 Too Many Requests")

    with patch("tools.news_tool.requests.get", return_value=mock_resp):
        results = get_company_news("Tesla")

    assert results == []


def test_get_company_news_timeout():
    """Request timeout should return [] without raising."""
    import requests
    from tools.news_tool import get_company_news

    with patch("tools.news_tool.requests.get", side_effect=requests.Timeout("Connection timed out")):
        results = get_company_news("Tesla")

    assert results == []


def test_get_company_news_skips_incomplete_articles():
    """Articles missing headline or url should be skipped."""
    from tools.news_tool import get_company_news

    mock_response = {
        "status": "ok",
        "articles": [
            {"title": "Valid article", "publishedAt": "2024-01-01", "url": "https://valid.com", "description": "desc"},
            {"title": "", "publishedAt": "2024-01-02", "url": "", "description": "no urls"},  # missing fields
            {"title": None, "publishedAt": "", "url": "https://notitle.com", "description": "no headline"},
        ]
    }

    mock_resp = MagicMock()
    mock_resp.json.return_value = mock_response
    mock_resp.raise_for_status = MagicMock()

    with patch("tools.news_tool.requests.get", return_value=mock_resp):
        results = get_company_news("Tesla")

    assert len(results) == 1
    assert results[0].headline == "Valid article"


# ---- scrape_website tests ----

def test_scrape_website_success():
    """Mock a valid HTML response, verify cleaned text extraction."""
    from tools.scraper_tool import scrape_website

    html_content = '''
    <html>
    <head><title>Test Page</title><script>var x = 1;</script></head>
    <body>
        <h1>Welcome to TestCorp</h1>
        <script>console.log("remove me")</script>
        <p>This is visible content about TestCorp.</p>
        <style>.hidden { display: none; }</style>
        <footer>Footer text to be removed</footer>
        <nav>Nav text to be removed</nav>
    </body>
    </html>
    '''

    mock_resp = MagicMock()
    mock_resp.text = html_content
    mock_resp.headers = {"Content-Type": "text/html"}
    mock_resp.raise_for_status = MagicMock()
    mock_resp.content = html_content.encode()

    with patch("tools.scraper_tool.safe_get", return_value=mock_resp):
        result = scrape_website("https://testcorp.com")

    assert result.success is True
    assert "Welcome to TestCorp" in result.text
    assert "This is visible content" in result.text
    assert "remove me" not in result.text  # script content stripped
    assert "Footer text" not in result.text  # <footer> tag stripped
    assert "Nav text" not in result.text  # <nav> tag stripped
    assert len(result.text) < 3000  # within cap


def test_scrape_website_empty_url():
    """Empty URL should return failed ScrapedContent without request."""
    from tools.scraper_tool import scrape_website
    from schemas.company import ScrapedContent

    result = scrape_website("")
    assert result.success is False
    assert "empty url" in result.error


def test_scrape_website_http_error():
    """HTTP 404 or 500 should return success=False with error."""
    import requests
    from tools.scraper_tool import scrape_website

    mock_resp = MagicMock()
    mock_resp.raise_for_status.side_effect = requests.HTTPError("404 Not Found")
    mock_resp.headers = {"Content-Type": "text/html"}
    mock_resp.content = b""

    with patch("tools.scraper_tool.safe_get", return_value=mock_resp):
        result = scrape_website("https://nonexistent.com")

    assert result.success is False
    assert "HTTP" in result.error or "404" in result.error


def test_scrape_website_timeout():
    """Request timeout should return success=False with timeout error."""
    import requests
    from tools.scraper_tool import scrape_website

    with patch("tools.scraper_tool.safe_get", side_effect=requests.Timeout("timed out")):
        result = scrape_website("https://slow-site.com")

    assert result.success is False
    assert "timed out" in result.error


def test_scrape_website_non_html_content():
    """Non-HTML content-type with no body should return failure."""
    from tools.scraper_tool import scrape_website

    mock_resp = MagicMock()
    mock_resp.headers = {"Content-Type": "application/pdf"}
    mock_resp.raise_for_status = MagicMock()
    mock_resp.content = b""  # no content

    with patch("tools.scraper_tool.safe_get", return_value=mock_resp):
        result = scrape_website("https://example.com/doc.pdf")

    assert result.success is False
    assert "unsupported content-type" in result.error


def test_scrape_website_empty_text():
    """Page with no extractable text should return failure."""
    from tools.scraper_tool import scrape_website

    html = "<html><head><style>.hidden{display:none}</style></head><body><script>x=1</script></body></html>"
    mock_resp = MagicMock()
    mock_resp.text = html
    mock_resp.headers = {"Content-Type": "text/html"}
    mock_resp.raise_for_status = MagicMock()
    mock_resp.content = html.encode()

    with patch("tools.scraper_tool.safe_get", return_value=mock_resp):
        result = scrape_website("https://empty.com")

    assert result.success is False
    assert "no extractable" in result.error.lower()


# ---- upgraded scraper behavior ----

def test_scrape_prefers_main_content_and_strips_forms():
    """<main> content is preferred; <form>/<aside> boilerplate is stripped."""
    from tools.scraper_tool import scrape_website

    html = """
    <html><body>
      <nav>Nav junk</nav>
      <main><h1>TestCorp Platform</h1><p>Main content about TestCorp products and pricing.</p></main>
      <form>Search form junk</form>
      <aside>Related links junk</aside>
      <footer>Footer junk</footer>
    </body></html>
    """
    mock_resp = MagicMock()
    mock_resp.text = html
    mock_resp.headers = {"Content-Type": "text/html"}
    mock_resp.raise_for_status = MagicMock()
    mock_resp.content = html.encode()

    with patch("tools.scraper_tool.safe_get", return_value=mock_resp):
        result = scrape_website("https://testcorp.com")

    assert result.success is True
    assert "Main content about TestCorp" in result.text
    assert "Nav junk" not in result.text
    assert "form junk" not in result.text
    assert "Footer junk" not in result.text


def test_scrape_retries_on_timeout():
    """A transient timeout is retried once; second attempt succeeds."""
    import requests as _requests
    from tools.scraper_tool import scrape_website

    good = MagicMock()
    good.headers = {"Content-Type": "text/html"}
    good.raise_for_status = MagicMock()
    good.text = "<html><body><p>Recovered content</p></body></html>"
    good.content = good.text.encode()

    responses = [_requests.Timeout("t"), good]

    with patch("tools.scraper_tool.safe_get", side_effect=responses), \
         patch("tools.scraper_tool.time.sleep"):
        result = scrape_website("https://flaky.com")

    assert result.success is True
    assert "Recovered content" in result.text


def test_scrape_caps_at_8000_chars():
    from tools.scraper_tool import scrape_website

    html = "<html><body><p>" + ("word " * 4000) + "</p></body></html>"
    mock_resp = MagicMock()
    mock_resp.text = html
    mock_resp.headers = {"Content-Type": "text/html"}
    mock_resp.raise_for_status = MagicMock()
    mock_resp.content = html.encode()

    with patch("tools.scraper_tool.safe_get", return_value=mock_resp):
        result = scrape_website("https://long.com")

    assert result.success is True
    assert len(result.text) <= 8003  # cap + ellipsis


def test_scrape_timeout_message_mentions_timeout():
    """Persistent timeout returns a failed result mentioning 'timed out'."""
    import requests as _requests
    from tools.scraper_tool import scrape_website

    with patch("tools.scraper_tool.safe_get", side_effect=_requests.Timeout("t")), \
         patch("tools.scraper_tool.time.sleep"):
        result = scrape_website("https://slow.com")
    assert result.success is False
    assert "timed out" in result.error


# ---- scrape_many tests ----

def test_scrape_many_empty_input():
    """Empty/None input list should return [] without any requests."""
    from tools.scraper_tool import scrape_many

    with patch("tools.scraper_tool.safe_get") as mock_get:
        assert scrape_many([]) == []
        assert scrape_many(None) == []
        assert scrape_many(["", "   "]) == []
    mock_get.assert_not_called()


def test_scrape_many_preserves_order_and_success():
    """Concurrent scrape should preserve input order for successful results."""
    from tools.scraper_tool import scrape_many

    def fake_get(url, **kwargs):
        resp = MagicMock()
        resp.headers = {"Content-Type": "text/html"}
        resp.raise_for_status = MagicMock()
        page_id = url.rstrip("/").split("/")[-1]
        resp.text = f"<html><body><p>Content of {page_id}</p></body></html>"
        resp.content = resp.text.encode()
        return resp

    with patch("tools.scraper_tool.safe_get", side_effect=fake_get):
        results = scrape_many(["https://a.com/page1", "https://b.com/page2", "https://c.com/page3"])

    assert len(results) == 3
    assert all(r.success for r in results)
    assert "page1" in results[0].text
    assert "page2" in results[1].text
    assert "page3" in results[2].text


def test_scrape_many_partial_failure_does_not_affect_others():
    """One URL failing (404) should not prevent other URLs from succeeding."""
    import requests as _requests
    from tools.scraper_tool import scrape_many

    def fake_get(url, **kwargs):
        resp = MagicMock()
        resp.headers = {"Content-Type": "text/html"}
        if "bad" in url:
            resp.raise_for_status.side_effect = _requests.HTTPError(
                "404 Not Found", response=MagicMock(status_code=404)
            )
            resp.content = b""
        else:
            resp.raise_for_status = MagicMock()
            resp.text = "<html><body><p>Good content</p></body></html>"
            resp.content = resp.text.encode()
        return resp

    with patch("tools.scraper_tool.safe_get", side_effect=fake_get):
        results = scrape_many(["https://good.com", "https://bad.com"])

    assert len(results) == 2
    good = [r for r in results if r.success]
    bad = [r for r in results if not r.success]
    assert len(good) == 1
    assert len(bad) == 1
    assert "Good content" in good[0].text
    assert "404" in bad[0].error
