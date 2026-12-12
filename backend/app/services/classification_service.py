import re
from dataclasses import dataclass
from typing import Dict, List, Tuple


@dataclass
class ClassificationOutput:
    predicted_type: str
    confidence: float
    explanation: str
    matched_signals: List[str]


# Weighted keyword rules supporting English and Tamil land terminology
CLASSIFICATION_RULES: Dict[str, List[Tuple[re.Pattern[str], float, str]]] = {
    "patta": [
        (re.compile(r"\bpatta\b|பட்டா", re.I | re.U), 0.45, "Patta / பட்டா header"),
        (re.compile(r"\bpattadar\b|பட்டாதாரர்", re.I | re.U), 0.25, "Pattadar reference"),
        (re.compile(r"\bsurvey\s*(?:no|number)|சர்வே\s*எண்", re.I | re.U), 0.15, "Survey number reference"),
        (re.compile(r"\btaluk\b|வட்டம்|\bvillage\b|கிராமம்", re.I | re.U), 0.12, "Revenue jurisdiction"),
    ],
    "chitta": [
        (re.compile(r"\bchitta\b|சிட்டா", re.I | re.U), 0.50, "Chitta / சிட்டா title"),
        (re.compile(r"\bnanjai\b|\bpunjai\b|நன்செய்|புன்செய்", re.I | re.U), 0.25, "Nanjai/Punjai soil class"),
        (re.compile(r"\bkist\b|\btax\b|\bassessment\b|தீர்வை", re.I | re.U), 0.15, "Land tax assessment"),
    ],
    "adangal": [
        (re.compile(r"\badangal\b|அடங்கல்", re.I | re.U), 0.55, "Adangal / அடங்கல் register"),
        (re.compile(r"\bcrop\b|\bcultivation\b|\bfasli\b|பசலி|சாகுபடி", re.I | re.U), 0.25, "Crop/Fasli cultivation entry"),
        (re.compile(r"\birrigation\b|பாசனம்", re.I | re.U), 0.15, "Irrigation source"),
    ],
    "sale_deed": [
        (re.compile(r"\bsale\s*deed\b|\bconveyance\b|கிரய\s*பத்திரம்", re.I | re.U), 0.48, "Sale Deed / கிரய பத்திரம்"),
        (re.compile(r"\bvendor\b|\bpurchaser\b|\bconsideration\b|\bexecutant\b", re.I), 0.24, "Vendor/Purchaser covenant"),
        (re.compile(r"\bsub[\-\s]?registrar\b|\bsro\b|registration\s*no", re.I), 0.22, "Sub-Registrar reference"),
    ],
    "encumbrance_certificate": [
        (re.compile(r"\bencumbrance\s*certificate\b|\bec\s*no\b|வில்லங்க\s*சான்றிதழ்", re.I | re.U), 0.58, "Encumbrance Certificate"),
        (re.compile(r"\bmortgage\b|\bcharge\b|\bnil\s*encumbrance\b", re.I), 0.22, "Encumbrance entries"),
        (re.compile(r"\bsub[\-\s]?registrar\b|\bsro\b", re.I), 0.15, "SRO office"),
    ],
    "fmb_sketch": [
        (re.compile(r"\bfmb\b|field\s*measurement\s*book|புல\s*வரைபடம்", re.I | re.U), 0.55, "FMB / Field Measurement Sketch"),
        (re.compile(r"\bchainage\b|\boffset\b|\bladders?\b|\bscale\b|\bsketch\b", re.I), 0.25, "Geometric measurement labels"),
    ],
    "land_tax_receipt": [
        (re.compile(r"\bland\s*tax\b|\bkist\b|\bproperty\s*tax\b|நில\s*வரி\s*ரசீது", re.I | re.U), 0.52, "Land Tax Receipt"),
        (re.compile(r"\breceipt\s*no\b|\bpaid\b|\btreasury\b|\bchallan\b", re.I), 0.25, "Receipt / Treasury payment"),
    ],
}

GENERAL_LAND_ANCHOR = re.compile(
    r"\b(?:survey|patta|chitta|adangal|hectare|acre|taluk|village|khata|pahani|deed|subdivision|registrar)\b|சர்வே|பட்டா|கிராமம்|வட்டம்|भूमि|खसरा",
    re.I | re.U,
)


def classify_land_document(text: str) -> ClassificationOutput:
    """Classify document type conservatively; rejects non-land documents as unknown_non_land."""
    if not text or len(text.strip()) < 12:
        return ClassificationOutput(
            predicted_type="unknown_non_land",
            confidence=0.15,
            explanation="Insufficient extracted text to classify as a valid land record.",
            matched_signals=[],
        )

    best_type = "unknown_non_land"
    best_score = 0.0
    best_signals: List[str] = []

    for doc_type, rules in CLASSIFICATION_RULES.items():
        score = 0.0
        signals: List[str] = []
        for pattern, weight, label in rules:
            if pattern.search(text):
                score += weight
                signals.append(label)
        if score > best_score:
            best_score = score
            best_type = doc_type
            best_signals = signals

    if best_score >= 0.42:
        confidence = round(min(0.98, best_score), 3)
        return ClassificationOutput(
            predicted_type=best_type,
            confidence=confidence,
            explanation=f"Classified as '{best_type}' based on signals: {', '.join(best_signals)}.",
            matched_signals=best_signals,
        )

    # Check if general land-domain anchors exist without matching a specific sub-template
    anchor_hits = GENERAL_LAND_ANCHOR.findall(text)
    if len(anchor_hits) >= 2:
        return ClassificationOutput(
            predicted_type="other_land_document",
            confidence=0.52,
            explanation=f"Contains general land terminology ({', '.join(sorted({h.lower() for h in anchor_hits})[:4])}) without a specific Patta/Chitta/Deed header.",
            matched_signals=anchor_hits[:4],
        )

    return ClassificationOutput(
        predicted_type="unknown_non_land",
        confidence=0.20,
        explanation="Document lacks recognizable land-registry terminology and is NOT classified as a valid land record.",
        matched_signals=[],
    )
