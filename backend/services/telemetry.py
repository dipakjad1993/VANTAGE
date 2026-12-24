from __future__ import annotations

"""Optional OpenTelemetry trace export."""

from config.settings import settings


def configure_telemetry():
    if not settings.OTEL_EXPORTER_OTLP_ENDPOINT:
        from opentelemetry.trace import get_tracer
        return get_tracer(settings.OTEL_SERVICE_NAME)

    from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
    from opentelemetry.sdk.resources import Resource
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import BatchSpanProcessor
    from opentelemetry import trace

    provider = TracerProvider(
        resource=Resource.create({"service.name": settings.OTEL_SERVICE_NAME}),
    )
    provider.add_span_processor(BatchSpanProcessor(
        OTLPSpanExporter(endpoint=settings.OTEL_EXPORTER_OTLP_ENDPOINT),
    ))
    trace.set_tracer_provider(provider)
    return trace.get_tracer(settings.OTEL_SERVICE_NAME)
