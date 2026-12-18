import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import L from "leaflet";
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  FileSearch,
  FileUp,
  Layers,
  Play,
  Ruler,
  Search,
  ShieldAlert,
} from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { statusBadgeVariant } from "../components/dashboard/DashboardStates";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import { wktToIsometricSvg, wktToSvgPoints } from "../lib/wktPreview";
import {
  calculateSpatialDistance,
  checkPointInPolygon,
  checkPolygonIntersection,
  fetchDocumentsList,
  fetchGisParcels,
  fetchParcelSpatialAnalysis,
  importGeoJsonBoundary,
  matchDocumentToMap,
  runBulkSpatialValidation,
  validateGeometryWkt,
  type AdHocSpatialValidationResult,
  type DocumentIntelligenceItem,
  type DocumentMatchBundle,
  type GisParcelFeature,
  type ParcelSpatialAnalysisBundle,
} from "../services/api";

type WorkbenchTab = "validate" | "geojson" | "distance" | "pip" | "query" | "match";

function parseWktPolygonLatLngs(wkt: string): Array<[number, number]> {
  const match = wkt.match(/POLYGON\s*\(\(\s*([^)]+)\s*\)\)/i);
  if (!match) return [];
  return match[1]
    .split(",")
    .map((pair) => pair.trim().split(/\s+/).map(Number))
    .filter((nums) => nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1]))
    .map(([lng, lat]) => [lat, lng] as [number, number]);
}

export function SpatialWorkbenchPage() {
  const { accessToken } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("validate");

  // Operation 1: Boundary Validation & Area Calculation
  const [wktInput, setWktInput] = useState("");
  const [declaredAcres, setDeclaredAcres] = useState("");
  const [validating, setValidating] = useState(false);
  const [wktResult, setWktResult] = useState<AdHocSpatialValidationResult | null>(null);

  // Operation 2: Search & Validate Saved Parcels
  const [queryText, setQueryText] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [parcels, setParcels] = useState<GisParcelFeature[]>([]);
  const [selectedParcel, setSelectedParcel] = useState<GisParcelFeature | null>(null);
  const [parcelAnalysis, setParcelAnalysis] = useState<ParcelSpatialAnalysisBundle | null>(null);
  const [bulkSummary, setBulkSummary] = useState<string | null>(null);
  const [queryLoading, setQueryLoading] = useState(false);

  // Operation 3: Match Document to Parcel
  const [documents, setDocuments] = useState<DocumentIntelligenceItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [matchBundle, setMatchBundle] = useState<DocumentMatchBundle | null>(null);
  const [matching, setMatching] = useState(false);

  // Operation 4: GeoJSON Import & Validation
  const [geoJsonText, setGeoJsonText] = useState("");
  const [geoTargetParcelId, setGeoTargetParcelId] = useState("");
  const [geoResult, setGeoResult] = useState<Awaited<ReturnType<typeof importGeoJsonBoundary>> | null>(null);

  // Operation 5: Distance Calculator & Point-in-Polygon & Intersection
  const [distLat1, setDistLat1] = useState("13.0000");
  const [distLng1, setDistLng1] = useState("80.2000");
  const [distLat2, setDistLat2] = useState("13.0050");
  const [distLng2, setDistLng2] = useState("80.2050");
  const [distResult, setDistResult] = useState<Awaited<ReturnType<typeof calculateSpatialDistance>> | null>(null);

  const [pipLat, setPipLat] = useState("13.0005");
  const [pipLng, setPipLng] = useState("80.2005");
  const [pipResult, setPipResult] = useState<Awaited<ReturnType<typeof checkPointInPolygon>> | null>(null);

  const [interParcelA, setInterParcelA] = useState("");
  const [interParcelB, setInterParcelB] = useState("");
  const [interResult, setInterResult] = useState<Awaited<ReturnType<typeof checkPolygonIntersection>> | null>(null);

  const [error, setError] = useState<string | null>(null);

  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const loadQueryData = useCallback(async () => {
    if (!accessToken) return;
    setQueryLoading(true);
    try {
      const [pRes, dRes] = await Promise.allSettled([
        fetchGisParcels(accessToken, {
          q: queryText || undefined,
          district: districtFilter || undefined,
          include_demo: false,
        }),
        fetchDocumentsList(accessToken, { page_size: 50 }),
      ]);
      if (pRes.status === "fulfilled") {
        setParcels(pRes.value);
        if (pRes.value.length > 0) {
          setSelectedParcel((prev) => prev ?? pRes.value[0]);
        }
      }
      if (dRes.status === "fulfilled") {
        setDocuments(dRes.value.items);
        if (dRes.value.items.length > 0) {
          setSelectedDocId((prev) => prev || String(dRes.value.items[0].id));
        }
      }
    } finally {
      setQueryLoading(false);
    }
  }, [accessToken, districtFilter, queryText]);

  useEffect(() => {
    void loadQueryData();
  }, [loadQueryData]);

  useEffect(() => {
    const el = mapRef.current;
    if (!el || leafletRef.current) return;
    if (
      typeof SVGSVGElement === "undefined" ||
      typeof SVGSVGElement.prototype.getScreenCTM !== "function"
    ) {
      return;
    }
    try {
      const map = L.map(el, { center: [20.5937, 78.9629], zoom: 5, zoomControl: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
      const group = L.layerGroup().addTo(map);
      leafletRef.current = map;
      layerGroupRef.current = group;
    } catch {
      // Skip cleanly in non-SVG environments
    }

    return () => {
      if (leafletRef.current) {
        try {
          leafletRef.current.remove();
        } catch {
          // Ignore teardown error
        }
        leafletRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = leafletRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const wktCoords = wktInput.trim() ? parseWktPolygonLatLngs(wktInput) : [];
    const bounds: L.LatLngExpression[] = [];

    if ((activeTab === "validate" || activeTab === "geojson") && wktCoords.length >= 3) {
      L.polygon(wktCoords, {
        color: wktResult?.projected_metrics.is_valid === false ? "#dc2626" : "#059669",
        fillColor: wktResult?.projected_metrics.is_valid === false ? "#dc2626" : "#10b981",
        fillOpacity: 0.28,
        weight: 2.5,
      }).addTo(group);
      wktCoords.forEach((pt) => bounds.push(pt));
    } else if (activeTab === "distance") {
      const aLat = Number(distLat1);
      const aLng = Number(distLng1);
      const bLat = Number(distLat2);
      const bLng = Number(distLng2);
      if ([aLat, aLng, bLat, bLng].every((v) => Number.isFinite(v))) {
        const ptA: L.LatLngExpression = [aLat, aLng];
        const ptB: L.LatLngExpression = [bLat, bLng];
        L.circleMarker(ptA, { radius: 6, color: "#059669", fillColor: "#10b981", fillOpacity: 0.9 })
          .bindTooltip("Point A")
          .addTo(group);
        L.circleMarker(ptB, { radius: 6, color: "#0284c7", fillColor: "#38bdf8", fillOpacity: 0.9 })
          .bindTooltip("Point B")
          .addTo(group);
        L.polyline([ptA, ptB], { color: "#0f172a", weight: 2, dashArray: "6 5" }).addTo(group);
        bounds.push(ptA, ptB);
      }
    } else if (activeTab === "pip") {
      const pLat = Number(pipLat);
      const pLng = Number(pipLng);
      if (Number.isFinite(pLat) && Number.isFinite(pLng)) {
        const pt: L.LatLngExpression = [pLat, pLng];
        L.circleMarker(pt, {
          radius: 7,
          color: pipResult?.inside_target_polygon ? "#059669" : "#d97706",
          fillColor: pipResult?.inside_target_polygon ? "#10b981" : "#f59e0b",
          fillOpacity: 0.9,
        })
          .bindTooltip("Test GPS Point")
          .addTo(group);
        bounds.push(pt);
      }
      parcels.forEach((p) => {
        if (p.polygon_latlngs.length >= 3) {
          const isMatched = pipResult?.matched_parcels.some((m) => m.parcel_id === p.id);
          L.polygon(p.polygon_latlngs, {
            color: isMatched ? "#059669" : "#64748b",
            fillColor: isMatched ? "#10b981" : "#94a3b8",
            fillOpacity: isMatched ? 0.3 : 0.12,
            weight: isMatched ? 2.5 : 1.5,
          }).addTo(group);
          p.polygon_latlngs.forEach((pt) => bounds.push(pt));
        }
      });
    } else if (activeTab === "query" && (interParcelA || interParcelB)) {
      const pA = parcels.find((p) => String(p.id) === interParcelA);
      const pB = parcels.find((p) => String(p.id) === interParcelB);
      [
        { parcel: pA, color: "#059669", fill: "#10b981" },
        { parcel: pB, color: "#0284c7", fill: "#38bdf8" },
      ].forEach(({ parcel, color, fill }) => {
        if (parcel?.polygon_latlngs.length) {
          L.polygon(parcel.polygon_latlngs, {
            color,
            fillColor: fill,
            fillOpacity: 0.24,
            weight: 2.5,
          }).addTo(group);
          parcel.polygon_latlngs.forEach((pt) => bounds.push(pt));
        }
      });
    } else if (selectedParcel?.polygon_latlngs.length) {
      L.polygon(selectedParcel.polygon_latlngs, {
        color: "#059669",
        fillColor: "#10b981",
        fillOpacity: 0.25,
        weight: 2.5,
      }).addTo(group);
      selectedParcel.polygon_latlngs.forEach((pt) => bounds.push(pt));
    }

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [32, 32], maxZoom: 16 });
    }
  }, [
    activeTab,
    distLat1,
    distLat2,
    distLng1,
    distLng2,
    interParcelA,
    interParcelB,
    parcels,
    pipLat,
    pipLng,
    pipResult,
    selectedParcel,
    wktInput,
    wktResult,
  ]);

  const handleValidateWkt = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    if (!wktInput.trim()) {
      setError("Please enter a parcel boundary shape in WKT format (e.g., click Insert Sample Shape).");
      return;
    }
    setValidating(true);
    setError(null);
    try {
      const res = await validateGeometryWkt(accessToken, {
        geometry_wkt: wktInput.trim(),
        declared_acres: declaredAcres.trim() ? Number(declaredAcres) : null,
      });
      setWktResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Boundary analysis failed.");
    } finally {
      setValidating(false);
    }
  };

  const handleInspectParcel = async (parcel: GisParcelFeature) => {
    setSelectedParcel(parcel);
    if (!accessToken) return;
    setError(null);
    try {
      const analysis = await fetchParcelSpatialAnalysis(accessToken, parcel.id);
      setParcelAnalysis(analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to inspect saved parcel.");
    }
  };

  const handleBulkValidation = async () => {
    if (!accessToken) return;
    setError(null);
    setBulkSummary(null);
    try {
      const res = await runBulkSpatialValidation(accessToken);
      setBulkSummary(
        `Checked ${res.validated_parcel_count} parcel(s): detected ${res.total_issues_detected} issue(s).`
      );
      await loadQueryData();
      if (selectedParcel) {
        const analysis = await fetchParcelSpatialAnalysis(accessToken, selectedParcel.id);
        setParcelAnalysis(analysis);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Overlap check failed.");
    }
  };

  const handleDocumentMatch = async () => {
    if (!accessToken || !selectedDocId) return;
    setMatching(true);
    setError(null);
    try {
      const res = await matchDocumentToMap(accessToken, Number(selectedDocId));
      setMatchBundle(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document matching failed.");
    } finally {
      setMatching(false);
    }
  };

  const handleImportGeoJson = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !geoJsonText.trim()) return;
    setValidating(true);
    setError(null);
    try {
      const parsed = JSON.parse(geoJsonText) as Record<string, unknown>;
      const res = await importGeoJsonBoundary(accessToken, {
        geojson: parsed,
        land_record_id: geoTargetParcelId ? Number(geoTargetParcelId) : undefined,
      });
      setGeoResult(res);
      setWktInput(res.wkt);
      if (res.attached_to_record_id) {
        await loadQueryData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid GeoJSON payload.");
    } finally {
      setValidating(false);
    }
  };

  const handleComputeDistance = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setError(null);
    try {
      const res = await calculateSpatialDistance(accessToken, {
        lat1: Number(distLat1),
        lng1: Number(distLng1),
        lat2: Number(distLat2),
        lng2: Number(distLng2),
      });
      setDistResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Distance calculation failed.");
    }
  };

  const handlePointInPolygon = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setError(null);
    try {
      const res = await checkPointInPolygon(accessToken, {
        lat: Number(pipLat),
        lng: Number(pipLng),
      });
      setPipResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Point-in-polygon check failed.");
    }
  };

  const handleIntersectionCheck = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !interParcelA || !interParcelB) return;
    setError(null);
    try {
      const res = await checkPolygonIntersection(accessToken, {
        parcel_id_a: Number(interParcelA),
        parcel_id_b: Number(interParcelB),
      });
      setInterResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Intersection check failed.");
    }
  };

  const wktSvgPreview = wktInput.trim() ? wktToSvgPoints(wktInput.trim()) : "";
  const wktIsoPreview = wktInput.trim() ? wktToIsometricSvg(wktInput.trim()) : null;

  return (
    <DashboardShell
      title="Spatial Workbench"
      subtitle="Run supported PostGIS operations: boundary validation, GeoJSON import, distance, point-in-polygon, overlap & document matching"
      breadcrumb="Spatial Workbench"
      actions={
        <div className="lt-nav-tabs flex-wrap" role="tablist" aria-label="Spatial operations">
          {(
            [
              { id: "validate", label: "Boundary & Area Check" },
              { id: "geojson", label: "GeoJSON Import" },
              { id: "distance", label: "Distance" },
              { id: "pip", label: "Point-in-Polygon" },
              { id: "query", label: "Parcel Overlap Check" },
              { id: "match", label: "Document Matcher" },
            ] as const
          ).map((tab) => {
            const isSel = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSel}
                className={`lt-nav-tab relative z-10 ${isSel ? "is-active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {isSel ? (
                  <motion.span
                    layoutId="workbench-tab-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[7px] bg-[#10B981]/20 border border-[#D4AF37]/35 shadow-xs -z-10"
                  />
                ) : null}
                {tab.label}
              </button>
            );
          })}
        </div>
      }
    >
      <ModuleGuideBanner
        whatItDoes="Executes real PostGIS and PyProj UTM spatial calculations on parcel coordinates and GeoJSON polygons."
        whyNeeded="Detects self-intersections, verifies area in acres/hectares, checks coordinates inside boundaries, and spots overlaps."
        howToUse="Choose any spatial tool tab above, enter coordinates or pick saved parcels, and click Run Analysis."
        requiredInputs="Valid WGS84 coordinates (longitude/latitude), GeoJSON, or saved parcel selections."
        whatHappensNext="Computed metric area, distance, point matches, and overlap percentages display alongside the live map preview."
      />
      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Analysis Form & Results */}
        <div className="xl:col-span-7 space-y-5">
          {activeTab === "validate" ? (
            <Card
              eyebrow="OPERATION 1"
              title="Boundary Validation & Area Calculation"
              description="Enter a parcel boundary shape and optional declared acreage to verify geometry and compute exact metric area."
            >
              <form onSubmit={(e) => void handleValidateWkt(e)} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="lt-label m-0" htmlFor="wb-wkt">
                      Boundary Coordinates (Polygon WKT)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setWktInput(
                          "POLYGON((80.2000 13.0000, 80.2015 13.0000, 80.2015 13.0012, 80.2000 13.0012, 80.2000 13.0000))"
                        );
                        setDeclaredAcres("5.34");
                      }}
                      className="text-xs font-medium text-[#F5D77A] hover:underline"
                    >
                      Insert Sample Polygon Input
                    </button>
                  </div>
                  <textarea
                    id="wb-wkt"
                    rows={4}
                    className="lt-input font-mono text-xs"
                    placeholder="POLYGON((lng1 lat1, lng2 lat2, lng3 lat3, lng1 lat1))"
                    value={wktInput}
                    onChange={(e) => setWktInput(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="lt-label" htmlFor="wb-acres">
                      Declared Document Area (Acres — Optional)
                    </label>
                    <input
                      id="wb-acres"
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="lt-input"
                      placeholder="e.g. 2.50"
                      value={declaredAcres}
                      onChange={(e) => setDeclaredAcres(e.target.value)}
                    />
                  </div>
                  <Button type="submit" variant="primary" disabled={validating}>
                    <Play size={14} />
                    {validating ? "Running Analysis..." : "Run Analysis"}
                  </Button>
                </div>
              </form>

              {wktResult ? (
                <div className="mt-5 pt-5 border-t border-[#D4AF37]/15 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <Badge variant={wktResult.projected_metrics.is_valid ? "emerald" : "rose"}>
                      {wktResult.projected_metrics.is_valid ? "VALID BOUNDARY" : "INVALID GEOMETRY"} · {wktResult.projected_metrics.validity_reason}
                    </Badge>
                    <Badge variant="cyan">
                      {wktResult.spatial_engine.spatial_engine_mode.toUpperCase()} · UTM EPSG:{wktResult.projected_metrics.utm_epsg}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3">
                      <div className="text-[#A7B8AC]">Area (Acres)</div>
                      <div className="text-base font-bold text-[#F8FAF5] mt-0.5 font-mono">
                        {wktResult.projected_metrics.area_acres.toFixed(4)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3">
                      <div className="text-[#A7B8AC]">Area (Hectares)</div>
                      <div className="text-base font-bold text-[#10B981] mt-0.5 font-mono">
                        {wktResult.projected_metrics.area_hectares.toFixed(4)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3">
                      <div className="text-[#A7B8AC]">Area (Sq. Meters)</div>
                      <div className="text-base font-bold text-[#F8FAF5] mt-0.5 font-mono">
                        {wktResult.projected_metrics.area_sq_meters.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3">
                      <div className="text-[#A7B8AC]">Perimeter (Meters)</div>
                      <div className="text-base font-bold text-[#F8FAF5] mt-0.5 font-mono">
                        {wktResult.projected_metrics.perimeter_meters.toFixed(2)} m
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#F8FAF5]">
                      Analysis Summary ({wktResult.issues.length} issue(s))
                    </div>
                    {wktResult.issues.length === 0 ? (
                      <div className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/15 p-3 text-xs text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 size={14} /> No area discrepancies or boundary overlaps found.
                      </div>
                    ) : (
                      wktResult.issues.map((issue, idx) => (
                        <div
                          key={`${issue.issue_type}-${idx}`}
                          className="rounded-lg border border-amber-500/35 bg-amber-950/40 p-3 text-xs space-y-1 text-amber-200"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-semibold">
                              {issue.issue_type.toUpperCase()}
                            </span>
                            <Badge variant={issue.severity === "high" ? "rose" : "amber"}>
                              {issue.severity.toUpperCase()}
                            </Badge>
                          </div>
                          <p>{issue.evidence}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </Card>
          ) : null}

          {activeTab === "geojson" ? (
            <Card
              eyebrow="GEOJSON IMPORT"
              title="Import & Validate RFC 7946 GeoJSON"
              description="Paste or upload GeoJSON coordinates to verify WGS84 bounds, compute metric area, and optionally update a saved record."
            >
              <form onSubmit={(e) => void handleImportGeoJson(e)} className="space-y-3 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <input
                    type="file"
                    accept=".geojson,.json"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        void f.text().then(setGeoJsonText);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="text-[#F5D77A] hover:underline font-medium"
                    onClick={() =>
                      setGeoJsonText(
                        JSON.stringify(
                          {
                            type: "Feature",
                            geometry: {
                              type: "Polygon",
                              coordinates: [[[80.21, 12.97], [80.212, 12.97], [80.212, 12.972], [80.21, 12.972], [80.21, 12.97]]],
                            },
                          },
                          null,
                          2
                        )
                      )
                    }
                  >
                    Insert Sample GeoJSON
                  </button>
                </div>
                <textarea
                  rows={5}
                  className="lt-input font-mono"
                  placeholder='{"type": "Polygon", "coordinates": [[[80.21, 12.97], ...]]}'
                  value={geoJsonText}
                  onChange={(e) => setGeoJsonText(e.target.value)}
                />
                {parcels.length > 0 ? (
                  <select
                    aria-label="Optional target record"
                    className="lt-select"
                    value={geoTargetParcelId}
                    onChange={(e) => setGeoTargetParcelId(e.target.value)}
                  >
                    <option value="">Validate only (do not attach to record)</option>
                    {parcels.map((p) => (
                      <option key={p.id} value={p.id}>
                        Attach to #{p.id} · {p.survey_number}
                      </option>
                    ))}
                  </select>
                ) : null}
                <Button type="submit" variant="primary" size="sm" isLoading={validating}>
                  <FileUp size={14} />
                  Validate & Process GeoJSON
                </Button>
                {geoResult ? (
                  <div className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/15 p-3 space-y-1">
                    <div className="font-semibold text-emerald-300">
                      Valid: {String(geoResult.projected_metrics.is_valid)} · Area:{" "}
                      {geoResult.projected_metrics.area_acres.toFixed(3)} ac ({geoResult.projected_metrics.area_hectares.toFixed(3)} ha)
                    </div>
                    <div className="font-mono text-[11px] text-[#A7B8AC] break-all">
                      WKT: {geoResult.wkt}
                    </div>
                  </div>
                ) : null}
              </form>
            </Card>
          ) : null}

          {activeTab === "distance" ? (
            <Card
              eyebrow="GEODESIC & UTM DISTANCE"
              title="Distance Calculator"
              description="Measure WGS84 geodesic and projected metric distance between two points."
            >
              <form onSubmit={(e) => void handleComputeDistance(e)} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="lt-label">Point A Latitude</label>
                    <input className="lt-input" value={distLat1} onChange={(e) => setDistLat1(e.target.value)} />
                  </div>
                  <div>
                    <label className="lt-label">Point A Longitude</label>
                    <input className="lt-input" value={distLng1} onChange={(e) => setDistLng1(e.target.value)} />
                  </div>
                  <div>
                    <label className="lt-label">Point B Latitude</label>
                    <input className="lt-input" value={distLat2} onChange={(e) => setDistLat2(e.target.value)} />
                  </div>
                  <div>
                    <label className="lt-label">Point B Longitude</label>
                    <input className="lt-input" value={distLng2} onChange={(e) => setDistLng2(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" variant="primary" size="sm">
                  <Ruler size={14} />
                  Compute Distance
                </Button>
                {distResult ? (
                  <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3 space-y-1 text-[#F8FAF5]">
                    <div>Geodesic Distance: <b>{distResult.centroid_geodesic_meters} m</b></div>
                    <div>UTM Projected Distance: <b>{distResult.boundary_distance_meters} m ({distResult.boundary_distance_km} km)</b></div>
                  </div>
                ) : null}
              </form>
            </Card>
          ) : null}

          {activeTab === "pip" ? (
            <Card
              eyebrow="CONTAINMENT CHECK"
              title="Point-in-Polygon Check"
              description="Check whether a GPS latitude/longitude point falls inside any of your saved PostGIS parcels."
            >
              <form onSubmit={(e) => void handlePointInPolygon(e)} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="lt-label">Latitude</label>
                    <input className="lt-input" value={pipLat} onChange={(e) => setPipLat(e.target.value)} />
                  </div>
                  <div>
                    <label className="lt-label">Longitude</label>
                    <input className="lt-input" value={pipLng} onChange={(e) => setPipLng(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" variant="primary" size="sm">
                  <Crosshair size={14} />
                  Check Location Inside Parcels
                </Button>
                {pipResult ? (
                  <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3 space-y-1">
                    <div className="font-semibold text-[#F8FAF5]">
                      {pipResult.inside_target_polygon
                        ? `Matched ${pipResult.matched_parcels.length} parcel boundary`
                        : "Point falls outside your saved parcel boundaries"}
                    </div>
                    {pipResult.matched_parcels.map((m) => (
                      <div key={m.parcel_id} className="text-[#10B981] font-medium">
                        {m.survey_number} — {m.title} ({m.village}, {m.district})
                      </div>
                    ))}
                  </div>
                ) : null}
              </form>
            </Card>
          ) : null}

          {activeTab === "query" ? (
            <div className="space-y-4">
              {parcels.length >= 2 ? (
                <Card eyebrow="DIRECT OVERLAP CHECK" title="Polygon Intersection Comparison">
                  <form onSubmit={(e) => void handleIntersectionCheck(e)} className="grid sm:grid-cols-3 gap-2 text-xs">
                    <select className="lt-select" value={interParcelA} onChange={(e) => setInterParcelA(e.target.value)}>
                      <option value="">Select Parcel A</option>
                      {parcels.map((p) => (
                        <option key={p.id} value={p.id}>#{p.id} · {p.survey_number}</option>
                      ))}
                    </select>
                    <select className="lt-select" value={interParcelB} onChange={(e) => setInterParcelB(e.target.value)}>
                      <option value="">Select Parcel B</option>
                      {parcels.map((p) => (
                        <option key={p.id} value={p.id}>#{p.id} · {p.survey_number}</option>
                      ))}
                    </select>
                    <Button type="submit" variant="secondary" size="sm">Check Intersection</Button>
                  </form>
                  {interResult ? (
                    <div className="mt-3 rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3 text-xs text-[#F8FAF5]">
                      {interResult.intersects
                        ? `Overlaps by ${interResult.intersection_area_sq_meters} m² (${interResult.intersection_area_acres} ac · ${interResult.percent_of_a}% of Parcel A)`
                        : "No geometric intersection detected between selected parcels."}
                    </div>
                  ) : null}
                </Card>
              ) : null}
            <Card
              eyebrow="OPERATION 2"
              title="Saved Parcel Overlap & Topology Check"
              description="Search saved database parcels and check for geometric errors or overlapping footprints."
              actions={
                <Button variant="primary" size="sm" onClick={() => void handleBulkValidation()}>
                  <ShieldAlert size={13} />
                  Run Analysis on All
                </Button>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-3 text-[#A7B8AC]" />
                    <input
                      className="lt-input pl-9"
                      placeholder="Search survey number or village..."
                      value={queryText}
                      onChange={(e) => setQueryText(e.target.value)}
                    />
                  </div>
                  <input
                    className="lt-input"
                    placeholder="Filter by district..."
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                  />
                </div>

                {bulkSummary ? (
                  <div className="lt-alert lt-alert--success" role="status">
                    <CheckCircle2 size={15} />
                    <span>{bulkSummary}</span>
                  </div>
                ) : null}

                {queryLoading ? (
                  <div className="h-28 rounded-lg lt-shimmer" />
                ) : parcels.length === 0 ? (
                  <div className="lt-empty-panel space-y-2">
                    <Layers size={22} className="mx-auto text-[#F5D77A]" />
                    <div className="text-sm font-semibold text-[#F8FAF5]">
                      No saved parcels found
                    </div>
                    <p className="text-xs text-[#A7B8AC]">
                      Register a parcel in Citizen Portfolio to check its boundary here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {parcels.map((p) => {
                      const active = selectedParcel?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => void handleInspectParcel(p)}
                          className={`w-full text-left rounded-lg border p-3 transition-colors ${
                            active
                              ? "border-[#10B981] bg-[#10B981]/15"
                              : "border-[#D4AF37]/20 bg-[#071D16]/60 hover:border-[#D4AF37]/45"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#F5D77A]">{p.survey_number}</span>
                            <Badge variant={statusBadgeVariant(p.verification_status)}>
                              {p.verification_status.toUpperCase()}
                            </Badge>
                          </div>
                          <div className="text-sm font-semibold text-[#F8FAF5] mt-1">{p.title}</div>
                          <div className="text-xs text-[#A7B8AC] mt-0.5">
                            {p.village}, {p.district}, {p.state} · {p.extent_acres.toFixed(2)} ac
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {parcelAnalysis ? (
                  <div className="pt-4 border-t border-[#D4AF37]/15 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F8FAF5]">
                        Result Summary: {parcelAnalysis.parcel.survey_number}
                      </span>
                      <Badge variant="cyan">{parcelAnalysis.spatial_engine.spatial_engine_mode}</Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-2.5">
                        <div className="text-[#A7B8AC]">Area</div>
                        <div className="font-mono font-semibold text-[#F8FAF5] mt-0.5">
                          {parcelAnalysis.projected_metrics.area_acres.toFixed(3)} ac
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-2.5">
                        <div className="text-[#A7B8AC]">Geometry</div>
                        <div className="font-semibold text-[#10B981] mt-0.5">
                          {parcelAnalysis.projected_metrics.is_valid ? "Valid" : "Invalid"}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-2.5">
                        <div className="text-[#A7B8AC]">Issues</div>
                        <div className="font-mono font-semibold text-amber-300 mt-0.5">
                          {parcelAnalysis.validation_issues.length}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </Card>
            </div>
          ) : null}

          {activeTab === "match" ? (
            <Card
              eyebrow="OPERATION 3"
              title="Match Document to Saved Map Parcel"
              description="Compare extracted OCR fields from an uploaded document against your saved parcel records."
            >
              {documents.length === 0 ? (
                <div className="lt-empty-panel space-y-2">
                  <FileSearch size={22} className="mx-auto text-[#F5D77A]" />
                  <div className="text-sm font-semibold text-[#F8FAF5]">No uploaded documents found</div>
                  <p className="text-xs text-[#A7B8AC]">
                    Upload a document in Document Intelligence first, then return here to match it against saved map parcels.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <select
                      aria-label="Select document to match"
                      className="lt-select flex-1"
                      value={selectedDocId}
                      onChange={(e) => setSelectedDocId(e.target.value)}
                    >
                      {documents.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          #{doc.id} · {doc.original_filename || doc.file_name} ({doc.processing_status})
                        </option>
                      ))}
                    </select>
                    <Button variant="primary" size="sm" onClick={() => void handleDocumentMatch()} disabled={matching}>
                      <FileSearch size={14} />
                      {matching ? "Matching..." : "Run Analysis"}
                    </Button>
                  </div>

                  {matchBundle ? (
                    <div className="space-y-3 text-xs pt-2 border-t border-[#D4AF37]/15">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="font-semibold text-[#F8FAF5]">
                          {matchBundle.document_filename}
                        </span>
                        <Badge variant={matchBundle.is_ambiguous ? "amber" : "emerald"}>
                          {matchBundle.candidates.length} MATCH CANDIDATE(S)
                        </Badge>
                      </div>

                      {matchBundle.candidates.length === 0 ? (
                        <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3 text-[#A7B8AC]">
                          No accessible map parcels matched the extracted survey or district metadata.
                        </div>
                      ) : (
                        matchBundle.candidates.map((cand) => (
                          <div
                            key={cand.land_record_id}
                            className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3 space-y-1"
                          >
                            <div className="flex justify-between">
                              <span className="font-mono font-semibold text-[#F5D77A]">{cand.survey_number}</span>
                              <Badge variant="amber">
                                {Math.round(cand.match_confidence * 100)}%
                              </Badge>
                            </div>
                            <div className="text-[#F8FAF5] font-medium">
                              {cand.title} — {cand.village}, {cand.district}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </Card>
          ) : null}
        </div>

        {/* Right Interactive Map Preview */}
        <div className="xl:col-span-5 space-y-4">
          <Card
            elevated3d
            eyebrow="MAP PREVIEW"
            title="Spatial Geometry View"
            description="Displays your boundary coordinates or selected parcel"
            actions={<Badge variant="emerald">SRID 4326</Badge>}
          >
            <div className="relative isolate z-0 rounded-lg overflow-hidden border border-[#D4AF37]/25 bg-slate-100">
              <div ref={mapRef} className="w-full h-[360px]" />
              {wktSvgPreview || wktIsoPreview ? (
                <div className="border-t border-[#D4AF37]/20 bg-[#071D16] px-4 py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-[#F8FAF5] flex items-center gap-1.5">
                      <Ruler size={13} className="text-[#10B981]" />
                      Shape Preview
                    </div>
                    <div className="text-xs text-[#A7B8AC]">2.5D isometric boundary extrusion from coordinates</div>
                  </div>
                  <svg
                    viewBox="0 0 64 64"
                    width="52"
                    height="52"
                    className="shrink-0 rounded-lg border border-[#D4AF37]/40 bg-[#0B2B20] shadow-xs"
                  >
                    {wktIsoPreview ? (
                      <>
                        <polygon points={wktIsoPreview.shadowPoints} fill="rgba(7, 29, 22, 0.7)" />
                        {wktIsoPreview.sideFaces.map((pts, idx) => (
                          <polygon
                            key={idx}
                            points={pts}
                            fill="rgba(16, 185, 129, 0.25)"
                            stroke="rgba(212, 175, 55, 0.55)"
                            strokeWidth="0.9"
                          />
                        ))}
                        <polygon
                          points={wktIsoPreview.topPoints}
                          fill="rgba(16, 185, 129, 0.28)"
                          stroke="#D4AF37"
                          strokeWidth="2.1"
                        />
                        {wktIsoPreview.vertices.slice(0, 6).map((v, idx) => (
                          <circle key={idx} cx={v.x} cy={v.y} r="2.2" fill="#F5D77A" />
                        ))}
                      </>
                    ) : (
                      <polygon
                        points={wktSvgPreview || undefined}
                        fill="rgba(16, 185, 129, 0.22)"
                        stroke="#D4AF37"
                        strokeWidth="2"
                      />
                    )}
                  </svg>
                </div>
              ) : null}
            </div>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
