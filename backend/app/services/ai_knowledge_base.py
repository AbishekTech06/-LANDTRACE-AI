import re
from typing import Any, Dict, List, Optional

DISCLAIMER_EN = (
    "LandTrace AI Assistant provides general informational guidance and local summaries of your workspace records. "
    "It is not a lawyer, licensed surveyor, sub-registrar, or government authority. For legal title verification, "
    "boundary disputes, stamp duty, or official mutations, consult the Tamil Nadu Revenue/Registration office or a qualified professional."
)

DISCLAIMER_TA = (
    "LandTrace AI உதவியாளர் பொதுவான நிலத் தகவல்கள் மற்றும் உங்கள் கணக்கின் உள்ளூர் பதிவுச் சுருக்கங்களை மட்டுமே வழங்குகிறது. "
    "இது வழக்கறிஞர், உரிமம் பெற்ற நில அளவையர், சார் பதிவாளர் அல்லது அரசு அதிகாரி அல்ல. சட்டப்பூர்வ உரிமை சரிபார்ப்புக்கு "
    "உங்கள் வட்டாட்சியர்/சார்-பதிவாளர் அலுவலகம் அல்லது தகுதியான நிபுணரை அணுகவும்."
)

VERIFIED_KNOWLEDGE_BASE: List[Dict[str, Any]] = [
    {
        "id": "tn_patta_chitta",
        "title": "Patta, Chitta & Tamil Nilam Land Ownership Extracts",
        "authority": "Department of Survey and Settlement / Revenue Department, Govt. of Tamil Nadu",
        "url": "https://eservices.tn.gov.in",
        "retrieved_date": "2026-12-10",
        "keywords": [
            "patta", "chitta", "pattadar", "tamil nilam", "tslr", "transfer", "பட்டா", "சிட்டா", "உரிமை",
        ],
        "en_summary": (
            "In Tamil Nadu, **Patta** is a revenue record issued by the Taluk office showing the registered holder's name (Pattadar), "
            "Survey Number, Subdivision Number, village, and land extent. **Chitta** traditionally classified land into Wet (Nanjai) or Dry (Punjai) "
            "and is now merged online with Patta on **eservices.tn.gov.in**. Verify authenticity using the Patta Verification / Web Copy QR check on the official portal. "
            "Note: A Patta is a revenue tax/possession record and should be reviewed alongside Registered Sale Deeds and an Encumbrance Certificate (EC)."
        ),
        "ta_summary": (
            "தமிழ்நாட்டில் **பட்டா (Patta)** என்பது வட்டாட்சியர் அலுவலகத்தால் வழங்கப்படும் நில வருவாய் ஆவணமாகும்; இதில் பட்டாதாரர் பெயர், சர்வே எண், உட்பிரிவு எண், "
            "கிராமம் மற்றும் பரப்பளவு ஆகியவை இடம்பெறும். **சிட்டா (Chitta)** நன்செய்/புன்செய் வகைப்பாட்டைக் குறிக்கும்; தற்போது பட்டா-சிட்டா இரண்டும் இணைந்து "
            "**eservices.tn.gov.in** இணையதளத்தில் கிடைக்கின்றன. சட்டப்பூர்வ உரிமை உறுதிக்கு பட்டாவுடன் பதிவு செய்யப்பட்ட பத்திரம் மற்றும் வில்லங்கச் சான்றிதழையும் (EC) சரிபார்க்க வேண்டும்."
        ),
    },
    {
        "id": "tn_adangal_aregister",
        "title": "Adangal (Village Cultivation Register) & A-Register Extract",
        "authority": "Revenue and Disaster Management Department, Govt. of Tamil Nadu",
        "url": "https://eservices.tn.gov.in",
        "retrieved_date": "2026-12-10",
        "keywords": ["adangal", "a-register", "a register", "vao", "crop", "classification", "நன்செய்", "புன்செய்", "அடங்கல்"],
        "en_summary": (
            "**Adangal** is a village-level register maintained by the Village Administrative Officer (VAO) recording seasonal land use, crops, irrigation, and classification. "
            "**A-Register** is the permanent village settlement register recording total survey number extent, soil classification, assessment rate, and patta mapping. "
            "Both extracts can be viewed on the official Tamil Nadu Revenue e-Services portal."
        ),
        "ta_summary": (
            "**அடங்கல் (Adangal)** என்பது கிராம நிர்வாக அலுவலர் (VAO) பராமரிக்கும் பயிர் மற்றும் நில பயன்பாட்டுப் பதிவேடாகும். "
            "**அ-பதிவேடு (A-Register)** என்பது நிலத்தின் நிரந்தர வகைப்பாடு, மண் வகை, தீர்வை மற்றும் மொத்த பரப்பளவைக் காட்டும் பதிவேடாகும். "
            "இவற்றை தமிழ்நாடு அரசு e-Services தளத்தில் காணலாம்."
        ),
    },
    {
        "id": "tn_fmb_survey",
        "title": "FMB Sketch (Field Measurement Book), Survey & Subdivision Numbers",
        "authority": "Department of Survey and Settlement, Govt. of Tamil Nadu",
        "url": "https://eservices.tn.gov.in",
        "retrieved_date": "2026-12-10",
        "keywords": ["fmb", "sketch", "survey", "subdivision", "boundary", "measurement", "படம்", "சர்வே", "உட்பிரிவு"],
        "en_summary": (
            "An **FMB (Field Measurement Book) Sketch** shows scaled parcel geometry, G-line/F-line measurements, and boundary dimensions for a Survey Number and its Subdivisions "
            "(written with a slash or letter such as `301/4A`). When land is divided and sold, a **subdivision** assigns a new sub-letter to separate the parcel cleanly on the FMB map. "
            "In LandTrace AI, user-submitted polygons on the map are unofficial approximations until verified against an official FMB sketch or licensed field survey."
        ),
        "ta_summary": (
            "**FMB வரைபடம் (Field Measurement Book)** என்பது ஒரு சர்வே எண் மற்றும் அதன் உட்பிரிவுகளின் (எ.கா. `301/4A`) எல்லை அளவுகள் மற்றும் வடிவத்தைக் காட்டும் அளவைப் படமாகும். "
            "நிலம் பிரித்து விற்கப்படும்போது புதிய உட்பிரிவு எண் வழங்கப்படும். LandTrace AI வரைபடத்தில் உள்ள எல்லைகள் அதிகாரப்பூர்வ FMB உடன் ஒப்பிட்டு சரிபார்க்கும் வரை தற்காலிகமானவை."
        ),
    },
    {
        "id": "tn_ec_registration",
        "title": "Encumbrance Certificate (EC), Registration & Guideline Value (TNREGINET)",
        "authority": "Registration Department, Govt. of Tamil Nadu",
        "url": "https://www.tnreginet.gov.in",
        "retrieved_date": "2026-12-10",
        "keywords": ["ec", "encumbrance", "tnreginet", "deed", "sale deed", "guideline", "registration", "mortgage", "வில்லங்க", "பத்திரம்", "பதிவு"],
        "en_summary": (
            "An **Encumbrance Certificate (EC)** issued via **tnreginet.gov.in** lists all registered transactions (sales, mortgages, releases, gifts, partitions) "
            "recorded against a property over a chosen period. A 'Nil EC' indicates no registered encumbrances were found for those search parameters and dates. "
            "Before buying or mutating land, cross-check EC entries against the registered Sale Deed, Patta, FMB, and Guideline Value on TNREGINET."
        ),
        "ta_summary": (
            "**வில்லங்கச் சான்றிதழ் (EC - Encumbrance Certificate)** என்பது **tnreginet.gov.in** வழியாகப் பெறப்படும் பதிவேடாகும்; இதில் குறிப்பிட்ட காலத்தில் நிலத்தில் பதிவான விற்பனை, அடமானம், "
            "தானம் மற்றும் பாகப்பிரிவினை பத்திரங்கள் அனைத்தும் இடம்பெறும். நிலம் வாங்கும் முன் பத்திரம், பட்டா, FMB மற்றும் வழிகாட்டி மதிப்பு (Guideline Value) ஆகியவற்றை ஒப்பிட வேண்டும்."
        ),
    },
    {
        "id": "unit_conversions_india",
        "title": "Indian Land Measurement & Area Unit Conversions",
        "authority": "Department of Land Resources (Govt. of India) & Tamil Nadu Survey Standards",
        "url": "https://dolr.gov.in",
        "retrieved_date": "2026-12-10",
        "keywords": ["acre", "hectare", "cent", "sqft", "sq ft", "square feet", "ground", "kuzhi", "ares", "convert", "unit", "ஏக்கர்", "சென்ட்", "ஹெக்டேர்", "சதுர அடி"],
        "en_summary": (
            "Standard conversions used in Tamil Nadu and India land records: "
            "**1 Acre** = **100 Cents** = **43,560 Sq. Ft** = **4,046.86 Sq. Meters** ≈ **0.4047 Hectares (40.47 Ares)**. "
            "**1 Cent** = **435.6 Sq. Ft** = **40.47 Sq. Meters**. "
            "**1 Hectare** = **2.471 Acres** = **100 Ares** = **10,000 Sq. Meters**. "
            "In Chennai/urban Tamil Nadu measurements, **1 Ground** = **2,400 Sq. Ft** (≈ 5.51 Cents). "
            "Note: Traditional units like *kuzhi* / *ma* / *kani* vary regionally by district; verify against metric Ares/Hectares shown on modern Computerized Patta."
        ),
        "ta_summary": (
            "நில அளவீட்டு மாற்றங்கள்: **1 ஏக்கர்** = **100 சென்ட்** = **43,560 சதுர அடி** = **4,046.86 சதுர மீட்டர்** ≈ **0.4047 ஹெக்டேர் (40.47 ஏர்ஸ்)**. "
            "**1 சென்ட்** = **435.6 சதுர அடி**. **1 ஹெக்டேர்** = **2.471 ஏக்கர்** = **10,000 சதுர மீட்டர்**. "
            "நகர்ப்புற அளவீட்டில் **1 கிரவுண்ட்** = **2,400 சதுர அடி** (சுமார் 5.51 சென்ட்)."
        ),
    },
    {
        "id": "due_diligence_discrepancies",
        "title": "Property Due Diligence & Common Land-Record Discrepancies",
        "authority": "Department of Land Resources (DILRMP) & Revenue Due Diligence Guidelines",
        "url": "https://dolr.gov.in",
        "retrieved_date": "2026-12-10",
        "keywords": ["discrepancy", "due diligence", "mismatch", "overlap", "duplicate", "fraud", "legal", "ownership", "verify", "சரிபார்ப்பு"],
        "en_summary": (
            "Common land-record discrepancies include: (1) **Area variance** between Sale Deed text and Computerized Patta or FMB polygon, "
            "(2) **Old vs. UDR / Re-survey numbers** not mapped clearly, (3) **Pending mutation** where EC shows a buyer but Patta remains in an earlier name, and "
            "(4) **Subdivision overlap** when neighboring boundaries are digitized inaccurately. Always confirm originals with the Sub-Registrar Office and Taluk Survey office."
        ),
        "ta_summary": (
            "பொதுவான முரண்பாடுகள்: (1) பத்திரப் பரப்பளவிற்கும் பட்டா/FMB பரப்பளவிற்கும் உள்ள வேறுபாடு, (2) பழைய சர்வே எண் மற்றும் UDR சர்வே எண் வேறுபாடுகள், "
            "(3) பத்திரம் பதிந்தும் பட்டா பெயர் மாற்றம் (Mutation) நிலுவையில் இருப்பது, (4) வரைபட எல்லை மேற்பொருந்தல் (Overlap). "
            "சட்டப்பூர்வ முடிவிற்கு வருவாய் மற்றும் பதிவுத் துறை அசல் ஆவணங்களை சரிபார்க்கவும்."
        ),
    },
    {
        "id": "landtrace_workflows",
        "title": "How to Use LandTrace AI Modules Safely",
        "authority": "LandTrace AI Platform Documentation",
        "url": "/how-it-works",
        "retrieved_date": "2026-12-10",
        "keywords": ["landtrace", "upload", "ocr", "gis", "explorer", "workbench", "geojson", "merge", "how", "help", "எப்படி", "உதவி"],
        "en_summary": (
            "1. **Land Records / Citizen Portfolio:** Register or inspect your survey records (with district/village/subdivision filters and safe duplicate merge review). "
            "2. **Document Intelligence:** Upload PDFs/images (up to 15 MB); OpenCV + Tesseract/RapidOCR extract Tamil/English/Hindi fields. Fields not found are marked Unknown; review & save manual corrections because OCR never equals legal verification. "
            "3. **GIS Explorer & Spatial Workbench:** Inspect PostGIS parcel polygons, import/validate RFC 7946 GeoJSON, calculate geodesic/UTM distance, point-in-polygon, and polygon overlap area."
        ),
        "ta_summary": (
            "1. **Land Records:** உங்கள் சர்வே பதிவுகளை தேடவும், நகல் (Duplicate) பதிவுகளை பாதுகாப்பாக இணைக்கவும். "
            "2. **Document Intelligence:** PDF/படங்களைப் பதிவேற்றி தமிழ்/ஆங்கில OCR தகவல்களைப் பிரித்தெடுத்து மனித சரிபார்ப்பு செய்யவும் (OCR என்பது சட்ட உறுதி அல்ல). "
            "3. **GIS Explorer & Spatial Workbench:** PostGIS எல்லைகள், GeoJSON இறக்குமதி, தூரம், புள்ளி-உள்ளடக்கம் (Point-in-Polygon) மற்றும் பரப்பளவு கணக்கீடுகளைப் பயன்படுத்தவும்."
        ),
    },
]


def detect_query_language(text: str, preferred_language: str = "auto") -> str:
    if preferred_language in {"en", "ta"}:
        return preferred_language
    if any("\u0B80" <= ch <= "\u0BFF" for ch in text):
        return "ta"
    return "en"


def try_compute_area_conversion(query: str, lang: str = "en") -> Optional[str]:
    """Deterministically compute land measurement conversions when numeric unit terms appear."""
    pattern = re.search(
        r"(\d+(?:\.\d+)?)\s*(acres?|acre|hectares?|ha|cents?|cent|sq\.?\s*ft|square\s*feet|sq\.?\s*m|square\s*meters?|grounds?|ares?|ஏக்கர்|சென்ட்|ஹெக்டேர்|சதுர\s*அடி)\b",
        query,
        flags=re.IGNORECASE,
    )
    if not pattern:
        return None

    val = float(pattern.group(1))
    unit = pattern.group(2).lower().strip()

    sqm: Optional[float] = None
    canonical_unit = unit
    if unit in {"acre", "acres", "ஏக்கர்"}:
        sqm = val * 4046.8564224
        canonical_unit = "Acre(s)"
    elif unit in {"hectare", "hectares", "ha", "ஹெக்டேர்"}:
        sqm = val * 10000.0
        canonical_unit = "Hectare(s)"
    elif unit in {"cent", "cents", "சென்ட்"}:
        sqm = val * 40.468564224
        canonical_unit = "Cent(s)"
    elif unit.startswith("sq") and ("ft" in unit or "feet" in unit) or "சதுர" in unit:
        sqm = val * 0.09290304
        canonical_unit = "Sq. Ft"
    elif unit.startswith("sq") and "m" in unit:
        sqm = val
        canonical_unit = "Sq. Meters"
    elif unit in {"ground", "grounds"}:
        sqm = val * 2400.0 * 0.09290304
        canonical_unit = "Ground(s)"
    elif unit in {"are", "ares"}:
        sqm = val * 100.0
        canonical_unit = "Are(s)"

    if sqm is None:
        return None

    acres = sqm / 4046.8564224
    cents = acres * 100.0
    hectares = sqm / 10000.0
    sqft = sqm / 0.09290304
    ares = sqm / 100.0

    if lang == "ta":
        return (
            f"**துல்லிய அளவீட்டு மாற்றம் ({val:g} {canonical_unit}):**\n"
            f"- ஏக்கர் (Acres): **{acres:.4f}**\n"
            f"- சென்ட் (Cents): **{cents:.2f}**\n"
            f"- ஹெக்டேர் (Hectares): **{hectares:.4f}** ({ares:.2f} ஏர்ஸ்)\n"
            f"- சதுர அடி (Sq. Ft): **{sqft:,.1f}**\n"
            f"- சதுர மீட்டர் (Sq. Meters): **{sqm:,.2f}**"
        )
    return (
        f"**Exact Land Unit Conversion ({val:g} {canonical_unit}):**\n"
        f"- Acres: **{acres:.4f}**\n"
        f"- Cents: **{cents:.2f}**\n"
        f"- Hectares: **{hectares:.4f}** ({ares:.2f} Ares)\n"
        f"- Square Feet: **{sqft:,.1f} sq ft**\n"
        f"- Square Meters: **{sqm:,.2f} m²**"
    )


def retrieve_relevant_topics(query: str, limit: int = 3) -> List[Dict[str, Any]]:
    lowered = query.lower()
    scored: List[tuple[int, Dict[str, Any]]] = []
    for entry in VERIFIED_KNOWLEDGE_BASE:
        score = sum(1 for kw in entry["keywords"] if kw in lowered)
        if score > 0:
            scored.append((score, entry))
    scored.sort(key=lambda item: -item[0])
    if scored:
        return [item[1] for item in scored[:limit]]
    return [VERIFIED_KNOWLEDGE_BASE[0], VERIFIED_KNOWLEDGE_BASE[-1]]
