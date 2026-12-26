import logging

from observability import configure_logging

logger = logging.getLogger(__name__)


def main() -> None:
    configure_logging(service_name="agent-harness", extra_fields=("session_id",))
    logger.info("harness.started")
