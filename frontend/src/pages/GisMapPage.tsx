import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Download,
  FileSearch,
  History,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { statusBadgeVariant } from "../components/dashboard/DashboardStates";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  fetchDocumentsList,
  fetchGisParcels,
  fetchHistoricalComparison,
  fetchParcelSpatialAnalysis,
  fetchSpatialVerificationSummary,
  matchDocumentToMap,
  runBulkSpatialValidation,
  submitSpatialIssuesReview,
  type DocumentIntelligenceItem,
  type DocumentMatchBundle,
  type GisParcelFeature,
  type HistoricalComparisonBundle,
  type ParcelSpatialAnalysisBundle,
} from "../services/api";

type BaseLayerMode = "cadastral" | "satellite";
type ThematicOverlay =
  | "cadastral_parcels"
  | "verification_status"
  | "spatial_risk"
  | "historical_changes"
  | "admin_boundaries";
type DrawerTab = "spatial" | "matching" | "history" | "risk";

const STATUS_COLORS: Record<string, string> = {
  verified: "#059669",
  pending: "#d97706",
  correction_requested: "#ea580c",
  flagged: "#dc2626",
  rejected: "#dc2626",
};

const RISK_COLORS: Record<string, string> = {
  low: "#059669",
  medium: "#d97706",
  high: "#dc2626",
};

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function GisMapPage() {
  const { accessToken } = useAuth();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const featureLayerRef = useRef<L.LayerGroup | null>(null);
  const lastFittedSigRef = useRef<string>("");

  const [parcels, setParcels] = useState<GisParcelFeature[]>([]);
  const [selectedParcel, setSelectedParcel] = useState<GisParcelFeature | null>(null);
  const [layerMode, setLayerMode] = useState<BaseLayerMode>("cadastral");
  const [overlayMode, setOverlayMode] = useState<ThematicOverlay>("cadastral_parcels");
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("spatial");
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(5);

  // Filters
  const [stateFilter, setStateFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [villageFilter, setVillageFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Inspector state
  const [spatialBundle, setSpatialBundle] = useState<ParcelSpatialAnalysisBundle | null>(null);
  const [historicalBundle, setHistoricalBundle] = useState<HistoricalComparisonBundle | null>(null);
  const [documents, setDocuments] = useState<DocumentIntelligenceItem[]>([]);
  const [matchDocId, setMatchDocId] = useState<number | "">("");
  const [matchBundle, setMatchBundle] = useState<DocumentMatchBundle | null>(null);
  const [reviewComments, setReviewComments] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadParcels = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const items = await fetchGisParcels(accessToken, {
        state: stateFilter || undefined,
        district: districtFilter || undefined,
        village: villageFilter || undefined,
        status: statusFilter || undefined,
        q: searchQuery || undefined,
        include_demo: false,
      });
      setParcels(items);
      if (items.length > 0) {
        setSelectedParcel((prev) =>
          prev && items.some((p) => p.id === prev.id) ? prev : items[0]
        );
      } else {
        setSelectedParcel(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load GIS parcel layer.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, districtFilter, searchQuery, stateFilter, statusFilter, villageFilter]);

  useEffect(() => {
    void loadParcels();
  }, [loadParcels]);

  useEffect(() => {
    if (!accessToken) return;
    void fetchDocumentsList(accessToken)
      .then((res) => {
        setDocuments(res.items);
        if (res.items.length > 0) setMatchDocId(res.items[0].id);
      })
      .catch(() => undefined);
  }, [accessToken]);

  const loadParcelIntelligence = useCallback(
    async (parcelId: number) => {
      if (!accessToken) return;
      try {
        const [spatial, hist] = await Promise.all([
          fetchParcelSpatialAnalysis(accessToken, parcelId),
          fetchHistoricalComparison(accessToken, parcelId),
        ]);
        setSpatialBundle(spatial);
        setHistoricalBundle(hist);
      } catch {
        // Ignore transient panel error
      }
    },
    [accessToken]
  );

  useEffect(() => {
    if (selectedParcel) {
      void loadParcelIntelligence(selectedParcel.id);
    } else {
      setSpatialBundle(null);
      setHistoricalBundle(null);
    }
  }, [loadParcelIntelligence, selectedParcel]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;
    if (
      typeof SVGSVGElement === "undefined" ||
      typeof SVGSVGElement.prototype.getScreenCTM !== "function"
    ) {
      return;
    }

    try {
      const map = L.map(container, {
        center: [20.5937, 78.9629],
        zoom: 5,
        zoomControl: false,
      });
      const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
      const features = L.layerGroup().addTo(map);

      map.on("mousemove", (evt: L.LeafletMouseEvent) => {
        setCursorCoords({
          lat: Number(evt.latlng.lat.toFixed(5)),
          lng: Number(evt.latlng.lng.toFixed(5)),
        });
      });
      map.on("zoomend", () => {
        setZoomLevel(map.getZoom());
      });

      mapInstanceRef.current = map;
      tileLayerRef.current = osmLayer;
      featureLayerRef.current = features;
    } catch {
      // Fallback cleanly in non-SVG environments
    }

    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // Ignore teardown errors
        }
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
        featureLayerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      layerMode === "satellite"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const attribution =
      layerMode === "satellite"
        ? "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics"
        : "&copy; OpenStreetMap contributors";

    tileLayerRef.current = L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(map);
  }, [layerMode]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = featureLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const bounds: L.LatLngExpression[] = [];
    const districtGroups: Record<string, Array<[number, number]>> = {};

    parcels.forEach((parcel) => {
      const isSelected = selectedParcel?.id === parcel.id;
      let fillColor = "#059669";
      if (overlayMode === "verification_status") {
        fillColor = STATUS_COLORS[parcel.verification_status] ?? "#059669";
      } else if (overlayMode === "spatial_risk") {
        fillColor = RISK_COLORS[parcel.risk_level] ?? "#059669";
      } else if (overlayMode === "historical_changes") {
        fillColor = parcel.has_history ? "#0284c7" : "#64748b";
      }

      const strokeColor = isSelected ? "#0f172a" : fillColor;

      const popupHtml = `
        <div style="font-family: Inter, sans-serif; min-width: 210px;">
          <div style="font-size: 11px; font-weight: 700; color: #059669;">${escapeHtml(parcel.survey_number)}</div>
          <div style="font-size: 13px; font-weight: 700; margin: 2px 0;">${escapeHtml(parcel.title)}</div>
          <div style="font-size: 11px; color: #475569;">${escapeHtml(parcel.village)}, ${escapeHtml(parcel.district)}, ${escapeHtml(parcel.state)}</div>
          <div style="font-size: 11px; margin-top: 4px;">Extent: <b>${parcel.extent_acres.toFixed(2)} ac</b> · Risk: <b>${escapeHtml(parcel.risk_level.toUpperCase())}</b></div>
        </div>
      `;

      if (parcel.polygon_latlngs.length >= 3) {
        const poly = L.polygon(parcel.polygon_latlngs, {
          color: strokeColor,
          fillColor,
          fillOpacity: isSelected ? 0.45 : 0.25,
          weight: isSelected ? 3.0 : 2.0,
        }).bindPopup(popupHtml);
        poly.on("click", () => setSelectedParcel(parcel));
        poly.addTo(layerGroup);
      }

      const marker = L.circleMarker([parcel.centroid_lat, parcel.centroid_lng], {
        radius: isSelected ? 8 : 6,
        color: "#ffffff",
        weight: 2,
        fillColor,
        fillOpacity: 0.95,
      }).bindPopup(popupHtml);
      marker.on("click", () => setSelectedParcel(parcel));
      marker.addTo(layerGroup);

      bounds.push([parcel.centroid_lat, parcel.centroid_lng]);
      const dKey = `${parcel.district}, ${parcel.state}`;
      if (!districtGroups[dKey]) districtGroups[dKey] = [];
      districtGroups[dKey].push(...parcel.polygon_latlngs);
    });

    if (overlayMode === "admin_boundaries") {
      Object.entries(districtGroups).forEach(([label, pts]) => {
        if (pts.length >= 2) {
          const b = L.latLngBounds(pts).pad(0.18);
          L.rectangle(b, {
            color: "#0284c7",
            weight: 1.5,
            dashArray: "4 4",
            fillOpacity: 0.05,
          })
            .bindTooltip(`District Extent: ${escapeHtml(label)}`)
            .addTo(layerGroup);
        }
      });
    }

    const parcelSig = parcels.map((p) => p.id).join(",");
    if (bounds.length > 0 && lastFittedSigRef.current !== parcelSig) {
      lastFittedSigRef.current = parcelSig;
      map.fitBounds(L.latLngBounds(bounds), { padding: [48, 48], maxZoom: 13 });
    }
  }, [overlayMode, parcels, selectedParcel?.id]);

  const handleResetMap = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (parcels.length > 0) {
      const bounds = L.latLngBounds(parcels.map((p) => [p.centroid_lat, p.centroid_lng] as [number, number]));
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
    } else {
      map.setView([20.5937, 78.9629], 5);
    }
  };

  const handleFocusParcel = (parcel: GisParcelFeature) => {
    setSelectedParcel(parcel);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([parcel.centroid_lat, parcel.centroid_lng], 15, {
        animate: true,
      });
    }
  };

  const handleValidateAll = async () => {
    if (!accessToken) return;
    setBusyAction(true);
    setError(null);
    try {
      const res = await runBulkSpatialValidation(accessToken);
      showToast(
        `Validated ${res.validated_parcel_count} parcel(s) via ${res.spatial_engine.spatial_engine_mode}: ${res.total_issues_detected} issue(s).`
      );
      await loadParcels();
      if (selectedParcel) await loadParcelIntelligence(selectedParcel.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Spatial validation failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleMatchDocument = async () => {
    if (!accessToken || !matchDocId) return;
    setBusyAction(true);
    setError(null);
    try {
      const res = await matchDocumentToMap(accessToken, Number(matchDocId));
      setMatchBundle(res);
      setDrawerTab("matching");
      showToast(
        res.is_ambiguous
          ? `Ambiguous match: ${res.candidates.length} candidates found.`
          : `Matched against ${res.candidates.length} parcel candidate(s).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document matching failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleSubmitSpatialReview = async () => {
    if (!accessToken || !selectedParcel) return;
    if (reviewComments.trim().length < 4) {
      setError("Enter at least 4 characters of comments before submitting for review.");
      return;
    }
    setBusyAction(true);
    setError(null);
    try {
      const res = await submitSpatialIssuesReview(
        accessToken,
        selectedParcel.id,
        reviewComments.trim()
      );
      setReviewComments("");
      showToast(`Submitted ${res.submitted_issue_count} spatial issue(s) for officer review.`);
      await loadParcelIntelligence(selectedParcel.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review submission failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportSummary = async () => {
    if (!accessToken || !selectedParcel) return;
    try {
      const summary = await fetchSpatialVerificationSummary(accessToken, selectedParcel.id);
      const blob = new Blob([JSON.stringify(summary, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `spatial-summary-${selectedParcel.survey_number.replace(/\//g, "-")}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Summary export failed.");
    }
  };

  const districtChoices = stateFilter ? STATE_DISTRICTS[stateFilter] ?? [] : [];

  return (
    <DashboardShell
      title="GIS Explorer"
      subtitle="Explore saved PostGIS parcel boundaries, search locations, and inspect spatial details"
      breadcrumb="GIS Explorer"
      fullBleed
      actions={
        <div className="flex flex-wrap gap-2 items-center">
          <Button
            variant="primary"
            size="sm"
            disabled={busyAction || parcels.length === 0}
            onClick={() => void handleValidateAll()}
          >
            <Sparkles size={13} />
            Run Spatial Validation
          </Button>
          <div className="lt-nav-tabs" role="group" aria-label="Map base layer">
            <button
              type="button"
              className={`lt-nav-tab ${layerMode === "cadastral" ? "is-active" : ""}`}
              onClick={() => setLayerMode("cadastral")}
            >
              Street Map
            </button>
            <button
              type="button"
              className={`lt-nav-tab ${layerMode === "satellite" ? "is-active" : ""}`}
              onClick={() => setLayerMode("satellite")}
            >
              Satellite
            </button>
          </div>
        </div>
      }
    >
      {toast ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          <span>{toast}</span>
        </div>
      ) : null}
      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      {/* Top Search & Map Filters */}
      <div className="lt-card p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="lt-label" htmlFor="gis-search">Search Survey / Title</label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A7B8AC]" />
              <input
                id="gis-search"
                className="lt-input pl-8 lt-mono text-xs"
                placeholder="Survey # or village..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="lt-label" htmlFor="gis-state">State</label>
            <select
              id="gis-state"
              className="lt-select text-xs"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setDistrictFilter("");
              }}
            >
              <option value="">All States</option>
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="lt-label" htmlFor="gis-district">District</label>
            <select
              id="gis-district"
              className="lt-select text-xs"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              disabled={!stateFilter}
            >
              <option value="">All Districts</option>
              {districtChoices.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="lt-label" htmlFor="gis-village">Village</label>
            <input
              id="gis-village"
              className="lt-input text-xs"
              placeholder="Village name..."
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
            />
          </div>

          <div>
            <label className="lt-label" htmlFor="gis-overlay">Overlay Layer</label>
            <select
              id="gis-overlay"
              className="lt-select text-xs"
              value={overlayMode}
              onChange={(e) => setOverlayMode(e.target.value as ThematicOverlay)}
            >
              <option value="cadastral_parcels">Cadastral Parcels</option>
              <option value="verification_status">Verification Status</option>
              <option value="spatial_risk">Spatial Risk</option>
              <option value="historical_changes">Historical Snapshots</option>
              <option value="admin_boundaries">District Bounds</option>
            </select>
          </div>

          <div>
            <label className="lt-label" htmlFor="gis-status">Status</label>
            <select
              id="gis-status"
              aria-label="Verification status filter"
              className="lt-select text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="correction_requested">Correction Requested</option>
              <option value="flagged">Flagged</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Map Area + Selected Parcel Side Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-2.5">
          <div className="relative isolate z-0 rounded-lg border border-[#D4AF37]/25 overflow-hidden bg-slate-100 shadow-sm">
            <div
              ref={mapContainerRef}
              aria-label="Interactive India GIS land map"
              className="w-full h-[520px] xl:h-[610px]"
            />

            {/* Elevated Frosted Map Controls (Zoom In, Zoom Out, Reset Map) — never applied to map container */}
            <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => mapInstanceRef.current?.zoomIn()}
                className="w-9 h-9 rounded-lg bg-[#071D16]/90 border border-[#D4AF37]/35 text-[#F8FAF5] hover:bg-[#0B2B20] shadow-md grid place-items-center cursor-pointer"
              >
                <Plus size={16} />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => mapInstanceRef.current?.zoomOut()}
                className="w-9 h-9 rounded-lg bg-[#071D16]/90 border border-[#D4AF37]/35 text-[#F8FAF5] hover:bg-[#0B2B20] shadow-md grid place-items-center cursor-pointer"
              >
                <Minus size={16} />
              </button>
              <button
                type="button"
                aria-label="Reset map"
                title="Reset map extent"
                onClick={handleResetMap}
                className="w-9 h-9 rounded-lg bg-[#071D16]/90 border border-[#D4AF37]/35 text-[#10B981] hover:bg-[#0B2B20] shadow-md grid place-items-center cursor-pointer"
              >
                <RotateCcw size={15} />
              </button>
            </div>

            {loading ? (
              <div className="absolute top-3 left-3 z-[400] rounded-md border border-[#D4AF37]/30 bg-[#071D16]/90 px-3 py-1.5 text-xs font-medium text-[#F8FAF5] shadow-sm">
                Loading parcels...
              </div>
            ) : null}

            {!loading && parcels.length === 0 ? (
              <div className="absolute inset-0 z-[390] flex items-center justify-center p-6 pointer-events-none">
                <div className="pointer-events-auto max-w-md rounded-xl border border-[#D4AF37]/30 bg-[#0B2B20]/95 p-6 text-center space-y-3 shadow-lg backdrop-blur-md">
                  <div className="w-10 h-10 rounded-lg bg-[#10B981]/15 border border-[#D4AF37]/30 grid place-items-center mx-auto text-[#F5D77A]">
                    <MapPin size={20} />
                  </div>
                  <h3 className="text-base font-bold text-[#F8FAF5]">
                    No real parcel data available
                  </h3>
                  <p className="text-xs text-[#A7B8AC] leading-relaxed">
                    No land parcels match your active filters or exist in PostGIS yet. Register a parcel in Citizen Portfolio to display it here.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <Link to="/citizen" className="lt-btn lt-btn--primary lt-btn--sm">
                      Open Citizen Portfolio
                    </Link>
                    <Link to="/workbench" className="lt-btn lt-btn--secondary lt-btn--sm">
                      Spatial Workbench
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl lt-3d-glass px-4 py-2.5 text-xs text-[#A7B8AC]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-[#F8FAF5]">Legend:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Verified / Low Risk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Pending / Medium Risk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Flagged / High Risk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-600" /> History / Bounds
              </span>
            </div>
            <div className="font-mono text-[#A7B8AC] flex items-center gap-2">
              <Compass size={13} className="text-[#10B981]" />
              <span>Z{zoomLevel}</span>
              <span>·</span>
              <span>
                {cursorCoords
                  ? `${cursorCoords.lat.toFixed(5)}°, ${cursorCoords.lng.toFixed(5)}°`
                  : selectedParcel
                  ? `${selectedParcel.centroid_lat.toFixed(4)}°, ${selectedParcel.centroid_lng.toFixed(4)}°`
                  : "EPSG:4326"}
              </span>
            </div>
          </div>
        </div>

        {/* Selected Parcel Side Panel */}
        <div className="xl:col-span-4 space-y-4">
          <Card
            elevated3d
            eyebrow={`PARCELS (${parcels.length})`}
            title={loading ? "Loading Parcels..." : "Available Parcels"}
          >
            {parcels.length === 0 ? (
              <div className="text-xs text-[#A7B8AC] py-1">
                Zero mapped parcels in this view.
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {parcels.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleFocusParcel(p)}
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors ${
                      selectedParcel?.id === p.id
                        ? "border-[#10B981] bg-[#10B981]/15"
                        : "border-[#D4AF37]/20 bg-[#071D16]/60 hover:border-[#D4AF37]/45"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#F5D77A]">{p.survey_number}</span>
                      <Badge variant={statusBadgeVariant(p.verification_status)}>
                        {p.verification_status.toUpperCase()}
                      </Badge>
                    </div>
                    <div className="text-xs font-semibold text-[#F8FAF5] mt-1">
                      {p.village}, {p.district}
                    </div>
                    <div className="text-[11px] text-[#A7B8AC] mt-0.5 flex items-center gap-1">
                      <MapPin size={11} className="text-[#10B981]" />
                      {p.state} · {p.extent_acres.toFixed(2)} ac
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {selectedParcel ? (
            <Card
              eyebrow={`SELECTED PARCEL · ${selectedParcel.survey_number}`}
              title={selectedParcel.title}
              actions={
                <Button variant="secondary" size="sm" onClick={() => void handleExportSummary()}>
                  <Download size={13} />
                  Export
                </Button>
              }
            >
              <div className="space-y-4">
                <div className="lt-nav-tabs w-full" role="tablist" aria-label="Parcel intelligence tabs">
                  {(
                    [
                      { id: "spatial", label: "Spatial" },
                      { id: "matching", label: "Doc Match" },
                      { id: "history", label: "History" },
                      { id: "risk", label: "Risk" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={drawerTab === t.id}
                      className={`lt-nav-tab flex-1 text-xs ${drawerTab === t.id ? "is-active" : ""}`}
                      onClick={() => setDrawerTab(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {drawerTab === "spatial" && spatialBundle ? (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3">
                      <div>
                        <div className="text-[#A7B8AC]">Projected CRS</div>
                        <div className="font-mono font-semibold text-[#F8FAF5]">
                          EPSG:{spatialBundle.projected_metrics.utm_epsg}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#A7B8AC]">Metric Area</div>
                        <div className="font-mono font-semibold text-[#F8FAF5]">
                          {spatialBundle.projected_metrics.area_sq_meters.toLocaleString()} m² (
                          {spatialBundle.projected_metrics.area_acres.toFixed(2)} ac)
                        </div>
                      </div>
                      <div>
                        <div className="text-[#A7B8AC]">Perimeter</div>
                        <div className="font-mono text-[#F8FAF5]">
                          {spatialBundle.projected_metrics.perimeter_meters.toFixed(1)} m
                        </div>
                      </div>
                      <div>
                        <div className="text-[#A7B8AC]">Geometry</div>
                        <Badge variant={spatialBundle.projected_metrics.is_valid ? "emerald" : "rose"}>
                          {spatialBundle.projected_metrics.is_valid ? "VALID" : "INVALID"}
                        </Badge>
                      </div>
                    </div>

                    {spatialBundle.validation_issues.length === 0 ? (
                      <div className="text-[#10B981] font-medium">
                        No geometry errors or overlap issues detected.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {spatialBundle.validation_issues.map((iss, idx) => (
                          <div
                            key={iss.id ?? `${iss.issue_type}-${idx}`}
                            className="rounded-lg border border-amber-500/35 bg-amber-950/40 p-2.5 space-y-1 text-amber-200"
                          >
                            <div className="flex justify-between">
                              <strong className="font-mono">{iss.issue_type.toUpperCase()}</strong>
                              <span className="font-mono text-[10px]">{iss.spatial_operation}</span>
                            </div>
                            <p>{iss.evidence}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2 pt-2 border-t border-[#D4AF37]/15">
                      <input
                        aria-label="Spatial review comments"
                        className="lt-input text-xs"
                        placeholder="Add comments to submit spatial issues for review..."
                        value={reviewComments}
                        onChange={(e) => setReviewComments(e.target.value)}
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busyAction}
                        onClick={() => void handleSubmitSpatialReview()}
                      >
                        Submit Spatial Issues for Human Review
                      </Button>
                    </div>
                  </div>
                ) : null}

                {drawerTab === "matching" ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex gap-2 items-center">
                      <select
                        aria-label="Select document to match to map"
                        className="lt-select flex-1 text-xs"
                        value={matchDocId}
                        onChange={(e) => setMatchDocId(Number(e.target.value))}
                      >
                        <option value="">Select uploaded document...</option>
                        {documents.map((d) => (
                          <option key={d.id} value={d.id}>
                            #{d.id} · {d.original_filename || d.file_name}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!matchDocId || busyAction}
                        onClick={() => void handleMatchDocument()}
                      >
                        <FileSearch size={13} />
                        Match
                      </Button>
                    </div>

                    {matchBundle ? (
                      <div className="space-y-2">
                        {matchBundle.is_ambiguous ? (
                          <div className="lt-alert lt-alert--gold text-xs">
                            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                            <span>{matchBundle.selection_policy}</span>
                          </div>
                        ) : null}

                        {matchBundle.candidates.length === 0 ? (
                          <div className="text-[#A7B8AC]">
                            No candidate GIS parcels matched the extracted document fields.
                          </div>
                        ) : (
                          matchBundle.candidates.map((c) => (
                            <div
                              key={c.land_record_id}
                              className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-2.5 space-y-1"
                            >
                              <div className="flex justify-between">
                                <strong className="font-mono text-[#F5D77A]">{c.survey_number}</strong>
                                <Badge variant={c.is_ambiguous ? "amber" : "emerald"}>
                                  {Math.round(c.match_confidence * 100)}% ·{" "}
                                  {c.match_status.replace(/_/g, " ").toUpperCase()}
                                </Badge>
                              </div>
                              <div className="text-[#F8FAF5]">
                                Matched: {c.matched_fields.join(", ") || "none"}
                              </div>
                              {c.conflicting_fields.length > 0 ? (
                                <div className="text-rose-300">
                                  Conflicts:{" "}
                                  {c.conflicting_fields
                                    .map((cf) => `${cf.field} (${cf.document_value} vs ${cf.parcel_value})`)
                                    .join("; ")}
                                </div>
                              ) : null}
                            </div>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className="text-[#A7B8AC]">
                        Select an OCR-processed document and click Match to inspect candidate parcels.
                      </div>
                    )}
                  </div>
                ) : null}

                {drawerTab === "history" && historicalBundle ? (
                  <div className="space-y-3 text-xs">
                    {!historicalBundle.history_available ? (
                      <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-3 text-[#A7B8AC] flex items-start gap-2">
                        <History size={15} className="shrink-0 mt-0.5 text-[#F5D77A]" />
                        <span>{historicalBundle.message}</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {historicalBundle.timeline.map((snap) => (
                          <div
                            key={snap.id}
                            className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-2.5 space-y-1"
                          >
                            <div className="flex justify-between font-mono font-semibold text-[#F5D77A]">
                              <span>VERSION {snap.version_number}</span>
                              <span>{new Date(snap.effective_date).toLocaleDateString()}</span>
                            </div>
                            <div className="text-[#F8FAF5]">{snap.change_summary}</div>
                            <div className="text-[#A7B8AC]">
                              Holder: {snap.owner_name} · {snap.extent_acres} ac
                            </div>
                          </div>
                        ))}
                        {historicalBundle.differences.length > 0 ? (
                          <div className="space-y-1.5 pt-2 border-t border-[#D4AF37]/15">
                            <div className="font-semibold text-[#F8FAF5]">Detected Changes</div>
                            {historicalBundle.differences.map((d) => (
                              <div
                                key={d.field_key}
                                className="rounded-lg border border-[#D4AF37]/30 bg-[#10B981]/10 p-2 text-[#F8FAF5]"
                              >
                                <strong>{d.field_label}:</strong> {d.previous_value} →{" "}
                                <span className="font-semibold text-[#F5D77A]">{d.current_value}</span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : null}

                {drawerTab === "risk" && spatialBundle ? (
                  <div className="space-y-3 text-xs">
                    <div className="lt-callout-legal text-xs">
                      <ShieldAlert size={15} className="shrink-0 mt-0.5 text-amber-400" />
                      <span>
                        {spatialBundle.risk_analysis.official_verification_decisions.disclaimer}
                      </span>
                    </div>
                    {spatialBundle.risk_analysis.potential_risk_indicators.length === 0 ? (
                      <div className="text-[#10B981] font-medium">No spatial risk indicators flagged.</div>
                    ) : (
                      spatialBundle.risk_analysis.potential_risk_indicators.map((ind, idx) => (
                        <div
                          key={ind.id ?? `${ind.risk_category}-${idx}`}
                          className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-2.5 space-y-1"
                        >
                          <div className="flex justify-between">
                            <span className="font-mono font-semibold text-[#F8FAF5]">
                              {ind.risk_category.toUpperCase()}
                            </span>
                            <Badge variant={ind.severity === "high" ? "rose" : "amber"}>
                              {ind.severity.toUpperCase()}
                            </Badge>
                          </div>
                          <div className="text-[#A7B8AC]">{ind.explanation}</div>
                        </div>
                      ))
                    )}
                  </div>
                ) : null}

                <div className="rounded-lg border border-[#D4AF37]/20 bg-[#071D16]/60 p-2.5 text-[11px] text-[#A7B8AC] flex items-start gap-2">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-400" />
                  <span>{selectedParcel.boundary_notice}</span>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </DashboardShell>
  );
}
