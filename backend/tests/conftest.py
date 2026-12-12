"""Pytest configuration for LandTrace AI backend."""

import pytest

from app.core.config import get_settings
from app.db.session import reset_db_state


@pytest.fixture(autouse=True)
def _clean_db_state():
    reset_db_state()
    get_settings.cache_clear()
    yield
    reset_db_state()
    get_settings.cache_clear()
