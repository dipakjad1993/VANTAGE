from __future__ import annotations

"""Public-network URL validation and redirect-safe HTTP retrieval."""

import ipaddress
import socket
from urllib.parse import urljoin, urlparse

import httpx


def validate_public_url(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("Only http(s) URLs with a hostname are allowed")
    if parsed.username or parsed.password:
        raise ValueError("Credentials in URLs are not allowed")
    host = parsed.hostname.lower()
    if host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".local"):
        raise ValueError("Local hosts are not allowed")
    try:
        ip = ipaddress.ip_address(host)
        addresses = [ip]
    except ValueError:
        addresses = [
            ipaddress.ip_address(item[4][0])
            for item in socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
        ]
    if not addresses or any(not address.is_global for address in addresses):
        raise ValueError("URL resolves to a non-public address")
    return url


async def safe_get(
    client: httpx.AsyncClient,
    url: str,
    *,
    max_redirects: int = 5,
) -> httpx.Response:
    current = validate_public_url(url)
    for _ in range(max_redirects + 1):
        response = await client.get(current, follow_redirects=False)
        if response.status_code not in {301, 302, 303, 307, 308}:
            return response
        location = response.headers.get("location")
        if not location:
            return response
        current = validate_public_url(urljoin(current, location))
    raise RuntimeError("Redirect limit exceeded")
