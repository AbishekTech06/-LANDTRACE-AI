import logging
import sys


def configure_logging(level: str = "INFO") -> logging.Logger:
    """Configure structured root logging for LandTrace AI."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logging.basicConfig(
        level=numeric_level,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        stream=sys.stdout,
        force=True,
    )
    # Prevent verbose outbound HTTP client request logs on info level
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    return logging.getLogger("landtrace")
