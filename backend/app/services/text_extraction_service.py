import re
import unicodedata
from dataclasses import dataclass
from typing import List


@dataclass
class NormalizedPageText:
    page_number: int
    original_text: str
    normalized_text: str
    lines: List[str]
    confidence: float


def normalize_ocr_text(raw_text: str) -> str:
    """Apply Unicode NFC normalization and collapse redundant horizontal whitespace while keeping newlines."""
    if not raw_text:
        return ""
    text = unicodedata.normalize("NFC", raw_text)
    cleaned_lines: List[str] = []
    for line in text.splitlines():
        collapsed = re.sub(r"[ \t]+", " ", line).strip()
        if collapsed:
            cleaned_lines.append(collapsed)
    return "\n".join(cleaned_lines)


def prepare_pages_for_extraction(
    pages: List[tuple[int, str, float]],
) -> List[NormalizedPageText]:
    """Prepare page-wise text blocks preserving original text alongside normalized lines."""
    prepared: List[NormalizedPageText] = []
    for page_num, raw_text, confidence in pages:
        norm = normalize_ocr_text(raw_text)
        prepared.append(
            NormalizedPageText(
                page_number=page_num,
                original_text=raw_text,
                normalized_text=norm,
                lines=norm.splitlines() if norm else [],
                confidence=confidence,
            )
        )
    return prepared
