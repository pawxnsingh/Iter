import json
import logging
import traceback
from datetime import UTC, datetime
from logging.config import dictConfig

from observability.context import get_request_id


class JSONFormatter(logging.Formatter):
    def __init__(self, service_name: str, extra_fields: tuple[str, ...]) -> None:
        super().__init__()
        self.service_name = service_name
        self.extra_fields = extra_fields

    def format(self, record: logging.LogRecord) -> str:
        exc = record.exc_info[1] if record.exc_info else None
        data: dict[str, object] = {
            "timestamp": datetime.fromtimestamp(record.created, UTC).isoformat(),
            "service": self.service_name,
            "level": record.levelname,
            "logger": record.name,
            "event": record.getMessage(),
            "request_id": get_request_id(exc),
        }

        for key in self.extra_fields:
            if key not in data and key in record.__dict__:
                data[key] = record.__dict__[key]

        if record.exc_info and exc is not None:
            data["error_type"] = type(exc).__name__
            data["stack"] = [
                f"{frame.filename}:{frame.lineno} in {frame.name}"
                for frame in traceback.extract_tb(record.exc_info[2])
            ]

        return json.dumps(data, default=str)


def get_logging_config(
    *,
    service_name: str,
    log_level: str = "INFO",
    logger_names: tuple[str, ...] = (),
    extra_fields: tuple[str, ...] = (),
) -> dict[str, object]:
    """Build a fresh dictConfig for selected logger trees or the root logger."""
    config: dict[str, object] = {
        "version": 1,
        "disable_existing_loggers": False,
        "formatters": {
            "json": {
                "()": JSONFormatter,
                "service_name": service_name,
                "extra_fields": extra_fields,
            },
        },
        "handlers": {
            "console": {
                "class": "logging.StreamHandler",
                "stream": "ext://sys.stdout",
                "formatter": "json",
            },
        },
    }
    if logger_names:
        config["loggers"] = {
            name: {"level": log_level, "handlers": ["console"], "propagate": False}
            for name in logger_names
        }
    else:
        config["root"] = {"level": log_level, "handlers": ["console"]}
    return config


def configure_logging(
    *,
    service_name: str,
    log_level: str = "INFO",
    extra_fields: tuple[str, ...] = (),
) -> None:
    """Configure stdout logging once at a standalone service's entry point."""
    dictConfig(
        get_logging_config(
            service_name=service_name,
            log_level=log_level,
            extra_fields=extra_fields,
        )
    )
