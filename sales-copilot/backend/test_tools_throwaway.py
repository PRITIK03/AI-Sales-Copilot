from tools.search_tool import search_company
from tools.news_tool import get_company_news
from tools.scraper_tool import scrape_website


def p(title, obj):
    print(f"\n=== {title} ===")
    if isinstance(obj, list):
        print(f"count: {len(obj)}")
        for item in obj:
            print("-", repr(item)[:500])
    else:
        print(repr(obj)[:800])


if __name__ == "__main__":
    p("search_company('Tesla')", search_company("Tesla"))
    p("search_company('')", search_company(""))
    p("search_company('xzyqwp garbage 12345')", search_company("xzyqwp garbage 12345"))
    p("get_company_news('Tesla')", get_company_news("Tesla"))
    p("get_company_news('')", get_company_news(""))
    p(
        "scrape_website('https://example.com')",
        scrape_website("https://example.com"),
    )
    p(
        "scrape_website('https://this-domain-definitely-does-not-exist-12345.invalid')",
        scrape_website("https://this-domain-definitely-does-not-exist-12345.invalid"),
    )
    p("scrape_website('')", scrape_website(""))
