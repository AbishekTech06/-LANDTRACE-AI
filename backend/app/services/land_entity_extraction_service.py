import re
from dataclasses import dataclass
from typing import List, Optional, Tuple

from app.services.text_extraction_service import NormalizedPageText


@dataclass
class ExtractedFieldCandidate:
    field_key: str
    field_label: str
    normalized_value: Optional[str]
    original_ocr_value: Optional[str]
    confidence: float
    is_low_confidence: bool
    source_page: Optional[int]
    text_evidence: Optional[str]


FIELD_DEFINITIONS: List[Tuple[str, str, List[re.Pattern[str]], float]] = [
    (
        "owner_name",
        "Owner Name",
        [
            re.compile(
                r"(?:Owner\s*Name|Pattadar(?:\s*Name)?|Registered\s*Owner|Khatedar|Name\s*of\s*Owner|உரிமையாளர்(?:\s*பெயர்)?|பட்டாதாரர்(?:\s*பெயர்)?|मालिक\s*का\s*नाम)\s*[:\-–]\s*([^\n,;]{2,90})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.88,
    ),
    (
        "survey_number",
        "Survey Number",
        [
            re.compile(
                r"(?:Survey\s*(?:No|Number)\.?|Sy\.?\s*No\.?|S\.?\s*No\.?|SF\.?\s*No\.?|சர்வே\s*எண்|புல\s*எண்|खसरा\s*संख्या)\s*[:\-–]?\s*([A-Za-z0-9][A-Za-z0-9/\-]{1,32})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.92,
    ),
    (
        "subdivision_number",
        "Subdivision Number",
        [
            re.compile(
                r"(?:Sub[\-\s]?Division(?:\s*No\.?)?|Sub[\-\s]?Div\.?|உட்பிரிவு(?:\s*எண்)?)\s*[:\-–]\s*([A-Za-z0-9/\-]{1,20})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.85,
    ),
    (
        "patta_number",
        "Patta Number",
        [
            re.compile(
                r"(?:Patta\s*(?:No|Number)\.?|Chitta\s*No\.?|Khata\s*No\.?|பட்டா\s*எண்)\s*[:\-–]?\s*([A-Za-z0-9/\-]{1,28})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.90,
    ),
    (
        "village",
        "Village",
        [
            re.compile(
                r"(?:Village(?:\s*Name)?|Revenue\s*Village|கிராமம்|ग्राम)\s*[:\-–]\s*([^\n,;]{2,80})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.87,
    ),
    (
        "taluk",
        "Taluk",
        [
            re.compile(
                r"(?:Taluk|Taluka|Tehsil|Mandal|வட்டம்|तहसील)\s*[:\-–]\s*([^\n,;]{2,80})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.87,
    ),
    (
        "district",
        "District",
        [
            re.compile(
                r"(?:District|மாவட்டம்|जिला)\s*[:\-–]\s*([^\n,;]{2,80})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.89,
    ),
    (
        "state",
        "State",
        [
            re.compile(
                r"(?:State|மாநிலம்|राज्य)\s*[:\-–]\s*([^\n,;]{2,60})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.88,
    ),
    (
        "land_extent",
        "Land Extent",
        [
            re.compile(
                r"(?:Land\s*Extent|Extent|Total\s*Area|Area|பரப்பளவு|விஸ்தீரணம்|क्षेत्रफल)\s*[:\-–]\s*([0-9]+(?:\.[0-9]+)?\s*(?:Acres?|Acre|ac|Hectares?|Hectare|Ha|Cents?|Sq\.?\s*ft|Sq\.?\s*m|ஏக்கர்|ஹெக்டேர்|சென்ட்)[^\n]{0,20})",
                re.IGNORECASE | re.UNICODE,
            ),
            re.compile(
                r"\b([0-9]+(?:\.[0-9]+)?\s*(?:Acres?|Hectares?|Ha|Cents?|ஏக்கர்|ஹெக்டேர்))\b",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.86,
    ),
    (
        "land_classification",
        "Land Classification",
        [
            re.compile(
                r"(?:Land\s*Classification|Classification|Land\s*Type|நில\s*வகை|भूमि\s*प्रकार)\s*[:\-–]\s*([^\n,;]{2,60})",
                re.IGNORECASE | re.UNICODE,
            ),
            re.compile(
                r"\b(Nanjai|Punjai|Wet\s*Land|Dry\s*Land|Agricultural|Residential|Commercial|Forest\s*Buffer|நன்செய்|புன்செய்)\b",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.84,
    ),
    (
        "document_date",
        "Document Date",
        [
            re.compile(
                r"(?:Document\s*Date|Date\s*of\s*Registration|Dated|Date|நாள்|தேதி|दिनांक)\s*[:\-–]\s*([0-9]{1,4}[\-/\.][0-9]{1,2}[\-/\.][0-9]{2,4}|[0-9]{1,2}\s+[A-Za-z]{3,9}\s+[0-9]{4})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.85,
    ),
    (
        "registration_reference",
        "Registration Reference",
        [
            re.compile(
                r"(?:Registration\s*(?:Ref|Reference|No\.?)|Document\s*No\.?|Doc\.?\s*No\.?|Reg\.?\s*No\.?|SRO\s*Ref|ஆவண\s*எண்)\s*[:\-–]?\s*([A-Za-z0-9/\-]{3,40})",
                re.IGNORECASE | re.UNICODE,
            ),
        ],
        0.88,
    ),
]


def extract_land_entities(pages: List[NormalizedPageText]) -> List[ExtractedFieldCandidate]:
    """Extract the 12 structured land fields; never invents missing values (returns None when absent)."""
    results: List[ExtractedFieldCandidate] = []

    for field_key, field_label, patterns, rule_weight in FIELD_DEFINITIONS:
        matched_value: Optional[str] = None
        matched_page: Optional[int] = None
        matched_evidence: Optional[str] = None
        page_conf = 0.0

        for page in pages:
            for pattern in patterns:
                match = pattern.search(page.normalized_text)
                if match:
                    raw_val = match.group(1).strip(" .,:;-")
                    if raw_val:
                        matched_value = raw_val
                        matched_page = page.page_number
                        matched_evidence = match.group(0).strip()[:240]
                        page_conf = page.confidence
                        break
            if matched_value is not None:
                break

        if matched_value is None:
            results.append(
                ExtractedFieldCandidate(
                    field_key=field_key,
                    field_label=field_label,
                    normalized_value=None,
                    original_ocr_value=None,
                    confidence=0.0,
                    is_low_confidence=False,
                    source_page=None,
                    text_evidence=None,
                )
            )
            continue

        # Normalize specific fields cleanly without guessing
        normalized = matched_value
        if field_key in {"survey_number", "subdivision_number", "patta_number", "registration_reference"}:
            normalized = matched_value.upper()

        # Blend OCR page confidence with extraction rule certainty
        combined_conf = round(min(0.99, (page_conf * 0.65) + (rule_weight * 0.35)), 3)
        # Flag Tamil handwritten / noisy low-confidence OCR fields explicitly
        is_tamil = any("\u0B80" <= ch <= "\u0BFF" for ch in matched_value)
        low_conf = combined_conf < 0.72 or (is_tamil and page_conf < 0.85)

        results.append(
            ExtractedFieldCandidate(
                field_key=field_key,
                field_label=field_label,
                normalized_value=normalized,
                original_ocr_value=matched_value,
                confidence=combined_conf,
                is_low_confidence=low_conf,
                source_page=matched_page,
                text_evidence=matched_evidence,
            )
        )

    return results
