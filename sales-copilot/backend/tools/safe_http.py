"""Bounded public-web GET with DNS pinning and per-hop redirect validation."""
import ipaddress
import socket
import ssl
from urllib.parse import urlsplit, urljoin

import requests
import urllib3

MAX_BYTES = 2_000_000
MAX_REDIRECTS = 4


def resolve_public_url(url: str) -> tuple[str, str, int, str]:
    try:
        parsed = urlsplit(url)
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
    except ValueError as exc:
        raise ValueError("Invalid URL") from exc
    if parsed.scheme not in {"https", "http"} or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("Only public HTTP(S) URLs without credentials are supported")
    if port not in {80, 443}:
        raise ValueError("Only standard web ports are supported")
    hostname = parsed.hostname.encode("idna").decode("ascii")
    addresses = {item[4][0] for item in socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)}
    if not addresses:
        raise ValueError("Hostname did not resolve")
    for address in addresses:
        ip = ipaddress.ip_address(address)
        if not ip.is_global or ip.is_multicast or ip.is_reserved or (ip.version == 6 and ip.ipv4_mapped and not ip.ipv4_mapped.is_global):
            raise ValueError("Private, local, and reserved destinations are blocked")
    return parsed.scheme, hostname, port, sorted(addresses)[0]


def safe_get(url: str, headers=None, timeout=8) -> requests.Response:
    current = url
    for _ in range(MAX_REDIRECTS + 1):
        scheme, hostname, port, address = resolve_public_url(current)
        parsed = urlsplit(current)
        target = (parsed.path or "/") + ("?" + parsed.query if parsed.query else "")
        options = {"host": address, "port": port, "timeout": urllib3.Timeout(connect=5, read=timeout), "maxsize": 1}
        if scheme == "https":
            pool = urllib3.HTTPSConnectionPool(**options, server_hostname=hostname,
                                             assert_hostname=hostname, ssl_context=ssl.create_default_context())
        else:
            pool = urllib3.HTTPConnectionPool(**options)
        response = None
        try:
            response = pool.urlopen("GET", target, headers={**(headers or {}), "Host": hostname},
                                    redirect=False, retries=False, preload_content=False)
            if response.status in {301, 302, 303, 307, 308}:
                location = response.headers.get("Location")
                if not location:
                    raise ValueError("Redirect has no destination")
                current = urljoin(current, location)
                continue
            content_type = response.headers.get("Content-Type", "").split(";")[0].lower()
            if response.status < 400 and content_type not in {"text/html", "application/xhtml+xml", "text/plain"}:
                raise ValueError("Unsupported content type")
            data = bytearray()
            for chunk in response.stream(65536, decode_content=True):
                data.extend(chunk)
                if len(data) > MAX_BYTES:
                    raise ValueError("Page exceeds the 2 MB fetch limit")
            result = requests.Response()
            result.status_code = response.status
            result.headers.update(response.headers)
            result.url = current
            result._content = bytes(data)
            result.encoding = requests.utils.get_encoding_from_headers(result.headers) or "utf-8"
            return result
        except urllib3.exceptions.TimeoutError as exc:
            raise requests.Timeout("Public page request timed out") from exc
        except urllib3.exceptions.HTTPError as exc:
            raise requests.ConnectionError("Public page request failed") from exc
        finally:
            if response is not None:
                response.close()
            pool.close()
    raise ValueError("Too many redirects")
