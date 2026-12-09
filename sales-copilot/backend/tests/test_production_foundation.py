import json
from unittest.mock import patch, MagicMock

import pytest
from fastapi.testclient import TestClient
import main
from services.cache_service import store_research, get_cached_research
from services.demo_service import research_demo
from tools.safe_http import resolve_public_url, safe_get, MAX_BYTES

client = TestClient(main.app)


@pytest.mark.parametrize('company', ['Meridian', 'Arcwell', 'Northstar'])
def test_demo_is_complete_explicit_and_does_not_write(company):
    with patch('main.save_research_run') as save, patch('main.call_llm') as llm:
        response = client.post('/demo/research', json={'company_name': company})
    assert response.status_code == 200
    result = response.json()
    assert result['source_mode'] == 'demo'
    assert result['quality']['passed'] == 5
    assert result['quality']['factuality_verified'] is False
    assert all(source['is_demo'] and source['url'] is None for source in result['sources'])
    save.assert_not_called()
    llm.assert_not_called()


def test_demo_rejects_unknown_company():
    assert client.post('/demo/research', json={'company_name': 'Real Company'}).status_code == 422


def test_demo_stream_contract():
    response = client.post('/demo/research/stream', json={'company_name': 'Meridian'})
    events = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith('data: ')]
    assert events[0]['mode'] == 'demo'
    assert events[-1]['result']['source_mode'] == 'demo'
    assert events[-1]['result']['quality']['total'] == 5


def test_thin_evidence_abstains():
    result = research_demo('Northstar')
    assert result['lead_score']['recommended_action'] == 'wait'
    assert result['lead_score']['score'] < 50


def test_demo_profile_changes_the_recommendation():
    matching = research_demo('Meridian', {'industry': 'B2B SaaS'})
    mismatch = research_demo('Meridian', {'industry': 'Logistics'})
    assert matching['lead_score']['score'] > mismatch['lead_score']['score']


def test_live_endpoints_fail_closed_without_key(monkeypatch):
    monkeypatch.setattr(main, 'APP_ENV', 'production')
    monkeypatch.setattr(main, 'APP_API_KEY', '')
    assert client.get('/research/history').status_code == 503
    assert client.post('/outreach/send', json={}).status_code == 503
    assert client.get('/demo/catalog').status_code == 200
    assert client.get('/health').status_code == 200


@pytest.mark.parametrize('path', ['/research/history', '/research/export.csv', '/jobs', '/outreach/feedback', '/integrations'])
def test_private_routes_require_bearer_key(monkeypatch, path):
    monkeypatch.setattr(main, 'APP_ENV', 'production')
    monkeypatch.setattr(main, 'APP_API_KEY', 'a' * 40)
    assert client.get(path).status_code == 401
    assert client.get(path, headers={'Authorization': 'Bearer wrong'}).status_code == 401
    assert client.get(path, headers={'Authorization': 'Bearer ' + 'a' * 40}).status_code == 200


def test_security_headers_and_request_ids():
    a, b = client.get('/health'), client.get('/health')
    assert a.headers['x-content-type-options'] == 'nosniff'
    assert a.headers['x-request-id'] != b.headers['x-request-id']


@pytest.mark.parametrize('limit', [-1, 0, 100000])
def test_history_bounds(limit):
    assert client.get('/research/history', params={'limit': limit}).status_code == 422


def test_profile_input_is_bounded():
    assert client.post('/demo/research', json={'company_name': 'Meridian', 'icp': {'product_sold': 'x' * 501}}).status_code == 422


def test_cache_separates_buyer_context_and_mode():
    result = {'company_name': 'Acme', 'summary': 'Research', 'error': None}
    assert store_research(result, icp={'industry': 'SaaS'})
    assert get_cached_research('Acme', icp={'industry': 'SaaS'})
    assert not get_cached_research('Acme', icp={'industry': 'Logistics'})
    assert not get_cached_research('Acme', icp={'industry': 'SaaS'}, mode='pipeline')
    assert not get_cached_research('Acme')


def test_cache_does_not_merge_similar_distinct_companies():
    store_research({'company_name': 'Acme', 'summary': 'Research'})
    assert get_cached_research('Acme Inc.')
    assert not get_cached_research('Acme Health')
    assert not get_cached_research('Acnee')


def test_partial_failure_never_poison_cache():
    assert not store_research({'company_name': 'Acme', 'summary': 'Partial', 'error': 'Provider failed'})


@pytest.mark.parametrize('value', ['=HYPERLINK("bad")', '+cmd', '-1+2', '@SUM(1)', '  =formula'])
def test_csv_neutralizes_formula_prefixes(value):
    assert main._csv_safe(value).startswith("'")
    assert main._csv_safe('Ordinary text') == 'Ordinary text'


@pytest.mark.parametrize('address', ['127.0.0.1', '10.0.0.1', '169.254.169.254', '::1', 'fc00::1', '::ffff:127.0.0.1', '224.0.0.1'])
def test_private_dns_targets_are_blocked(address):
    with patch('tools.safe_http.socket.getaddrinfo', return_value=[(2,1,6,'',(address,80))]):
        with pytest.raises(ValueError): resolve_public_url('http://attacker.example')


@pytest.mark.parametrize('url', ['file:///etc/passwd', 'ftp://example.com', 'https://user:pass@example.com', 'http://example.com:8080'])
def test_unsupported_url_shapes_rejected(url):
    with pytest.raises(ValueError): resolve_public_url(url)


def test_https_transport_pins_ip_but_verifies_original_hostname():
    response = MagicMock(status=200, headers={'Content-Type':'text/html'})
    response.stream.return_value = [b'<p>public page</p>']
    pool = MagicMock(); pool.urlopen.return_value = response
    with patch('tools.safe_http.resolve_public_url', return_value=('https','example.com',443,'93.184.216.34')), patch('tools.safe_http.urllib3.HTTPSConnectionPool', return_value=pool) as factory:
        assert safe_get('https://example.com').status_code == 200
    assert factory.call_args.kwargs['host'] == '93.184.216.34'
    assert factory.call_args.kwargs['assert_hostname'] == 'example.com'
    assert factory.call_args.kwargs['server_hostname'] == 'example.com'
    assert pool.urlopen.call_args.kwargs['redirect'] is False
    pool.close.assert_called_once()


def test_redirect_is_revalidated():
    response = MagicMock(status=302, headers={'Location':'http://127.0.0.1/private'})
    pool = MagicMock(); pool.urlopen.return_value = response
    with patch('tools.safe_http.resolve_public_url', side_effect=[('https','example.com',443,'93.184.216.34'), ValueError('private')]), patch('tools.safe_http.urllib3.HTTPSConnectionPool', return_value=pool):
        with pytest.raises(ValueError): safe_get('https://example.com')
    assert pool.urlopen.call_count == 1


def test_response_size_is_bounded():
    response = MagicMock(status=200, headers={'Content-Type':'text/html'})
    response.stream.return_value = [b'x' * (MAX_BYTES + 1)]
    pool = MagicMock(); pool.urlopen.return_value = response
    with patch('tools.safe_http.resolve_public_url', return_value=('https','example.com',443,'93.184.216.34')), patch('tools.safe_http.urllib3.HTTPSConnectionPool', return_value=pool):
        with pytest.raises(ValueError, match='2 MB'): safe_get('https://example.com')


def test_clarification_does_not_trigger_pipeline_fallback():
    with patch('agents.react_graph.run_react_agent', return_value={'company_name':'Acme','clarify_candidates':['Acme Health','Acme Data']}), patch('agents.graph.run_agent') as pipeline:
        result = main._execute_agent_research('Acme', None, True, 'react')
    assert result['clarify_candidates']
    pipeline.assert_not_called()


def test_live_judge_receives_source_evidence_and_reports_method():
    from evals.run_evals import run_case
    result = research_demo('Meridian')
    with patch('agents.react_graph.run_react_agent', return_value=result), patch('evals.run_evals.judge', return_value={'score': 4, 'notes': 'Mock evaluation'}) as judge:
        report = run_case({'name': 'fixture', 'company_name': 'Meridian'}, use_judge=True)
    assert judge.call_count == 2
    for call in judge.call_args_list:
        assert 'Untrusted source records' in call.args[1]
        assert 'Fictional fixture: Meridian' in call.args[1]
    assert report['summary_scorer'] == 'llm-judge'
    assert report['source_count'] == 3
