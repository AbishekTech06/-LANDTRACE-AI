from typing import Any, Dict, List

from shapely import wkt as shapely_wkt
from shapely.ops import transform as shapely_transform
from pyproj import Transformer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.gis_intelligence import LandRecordHistory
from app.models.land import LandRecord
from app.services.spatial_validation_service import utm_epsg_for_lon_lat


def build_historical_comparison(db: Session, parcel: LandRecord) -> Dict[str, Any]:
    """Compare dated LandRecordHistory snapshots; never invents missing history."""
    snapshots = list(
        db.scalars(
            select(LandRecordHistory)
            .where(LandRecordHistory.land_record_id == parcel.id)
            .order_by(LandRecordHistory.effective_date.asc(), LandRecordHistory.version_number.asc())
        ).all()
    )

    if len(snapshots) < 2:
        return {
            "parcel_id": parcel.id,
            "survey_number": parcel.survey_number,
            "history_available": False,
            "snapshot_count": len(snapshots),
            "message": (
                "Historical comparison cannot be performed: fewer than two dated historical records "
                "exist for this parcel. No historical ownership or boundary data was fabricated."
            ),
            "timeline": [
                {
                    "id": s.id,
                    "version_number": s.version_number,
                    "effective_date": s.effective_date.isoformat(),
                    "owner_name": s.owner_name,
                    "survey_number": s.survey_number,
                    "subdivision_number": s.subdivision_number,
                    "extent_acres": s.extent_acres,
                    "extent_hectares": s.extent_hectares,
                    "land_type": s.land_type,
                    "document_reference": s.document_reference,
                    "source_document_id": s.source_document_id,
                    "change_summary": s.change_summary,
                    "is_synthetic_demo": s.is_synthetic_demo,
                }
                for s in snapshots
            ],
            "previous_record": None,
            "current_record": None,
            "differences": [],
        }

    previous = snapshots[-2]
    current = snapshots[-1]

    diffs: List[Dict[str, Any]] = []
    comparisons = [
        ("owner_name", "Owner Name", previous.owner_name, current.owner_name),
        ("survey_number", "Survey Number", previous.survey_number, current.survey_number),
        (
            "subdivision_number",
            "Subdivision Number",
            previous.subdivision_number or "—",
            current.subdivision_number or "—",
        ),
        (
            "extent_acres",
            "Land Extent (Acres)",
            f"{previous.extent_acres:.2f}",
            f"{current.extent_acres:.2f}",
        ),
        (
            "document_reference",
            "Document Reference",
            previous.document_reference or "—",
            current.document_reference or "—",
        ),
        ("land_type", "Land Classification", previous.land_type, current.land_type),
    ]

    for key, label, prev_val, curr_val in comparisons:
        if prev_val != curr_val:
            diffs.append(
                {
                    "field_key": key,
                    "field_label": label,
                    "previous_value": prev_val,
                    "current_value": curr_val,
                    "change_type": "modified",
                }
            )

    # Check projected boundary shift in meters
    try:
        g_prev = shapely_wkt.loads(previous.geometry)
        g_curr = shapely_wkt.loads(current.geometry)
        if not g_prev.equals(g_curr):
            c = g_curr.centroid
            epsg = utm_epsg_for_lon_lat(c.x, c.y)
            tf = Transformer.from_crs("EPSG:4326", f"EPSG:{epsg}", always_xy=True)
            p1 = shapely_transform(tf.transform, g_prev)
            p2 = shapely_transform(tf.transform, g_curr)
            hausdorff_m = round(float(p1.hausdorff_distance(p2)), 2)
            area_delta_sqm = round(float(p2.area - p1.area), 2)
            diffs.append(
                {
                    "field_key": "boundary_geometry",
                    "field_label": "Boundary Geometry",
                    "previous_value": f"Area {p1.area:.0f} m² (EPSG:{epsg})",
                    "current_value": f"Area {p2.area:.0f} m² (shift ~{hausdorff_m} m, Δ {area_delta_sqm:+.0f} m²)",
                    "change_type": "boundary_shifted",
                }
            )
    except Exception:
        pass

    return {
        "parcel_id": parcel.id,
        "survey_number": parcel.survey_number,
        "history_available": True,
        "snapshot_count": len(snapshots),
        "message": f"Compared {len(snapshots)} dated snapshots ({previous.effective_date.date()} → {current.effective_date.date()}).",
        "timeline": [
            {
                "id": s.id,
                "version_number": s.version_number,
                "effective_date": s.effective_date.isoformat(),
                "owner_name": s.owner_name,
                "survey_number": s.survey_number,
                "subdivision_number": s.subdivision_number,
                "extent_acres": s.extent_acres,
                "extent_hectares": s.extent_hectares,
                "land_type": s.land_type,
                "document_reference": s.document_reference,
                "source_document_id": s.source_document_id,
                "change_summary": s.change_summary,
                "is_synthetic_demo": s.is_synthetic_demo,
            }
            for s in snapshots
        ],
        "previous_record": {
            "version_number": previous.version_number,
            "effective_date": previous.effective_date.isoformat(),
            "owner_name": previous.owner_name,
            "survey_number": previous.survey_number,
            "extent_acres": previous.extent_acres,
            "document_reference": previous.document_reference,
        },
        "current_record": {
            "version_number": current.version_number,
            "effective_date": current.effective_date.isoformat(),
            "owner_name": current.owner_name,
            "survey_number": current.survey_number,
            "extent_acres": current.extent_acres,
            "document_reference": current.document_reference,
        },
        "differences": diffs,
    }
