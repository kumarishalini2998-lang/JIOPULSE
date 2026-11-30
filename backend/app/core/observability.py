"""Minimal structured request telemetry; never log URLs, bodies, headers or identities."""
import json
import logging
import time
import uuid
from fastapi import Request

logger = logging.getLogger('jiopulse.operations')


def endpoint_group(path: str) -> str:
    if path in ('/health', '/ready'):
        return path[1:]
    if path.startswith('/api/net/'):
        return 'probe'
    if path.startswith('/api/v1/auth/'):
        return 'auth'
    if path.startswith('/api/v1/admin/'):
        return 'admin'
    if path.startswith('/api/v1/'):
        return 'api'
    return 'other'


async def request_telemetry(request: Request, call_next):
    started = time.monotonic()
    request_id = uuid.uuid4().hex
    status = 500
    try:
        response = await call_next(request)
        status = response.status_code
        response.headers['X-Request-ID'] = request_id
        return response
    except Exception:
        logger.error(json.dumps({'event': 'unhandled_request_error', 'request_id': request_id, 'group': endpoint_group(request.url.path)}))
        raise
    finally:
        logger.info(json.dumps({
            'event': 'http_request', 'request_id': request_id,
            'group': endpoint_group(request.url.path), 'method': request.method,
            'status': status, 'duration_ms': round((time.monotonic() - started) * 1000),
        }))
