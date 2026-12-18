import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  FolderPlus,
  Layers,
  MapPin,
  Search,
  ShieldCheck,
  UploadCloud,
  User as UserIcon,
} from "lucide-react";
import { Badge, Button, Card, KpiTile } from "../components/design-system";
import {
  EmptyState,
  LandParcelCard,
  SkeletonGrid,
  statusBadgeVariant,
} from "../components/dashboard/DashboardStates";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
import { DashboardShell } from "../layouts/DashboardShell";
import { wktToIsometricSvg, wktToSvgPoints } from "../lib/wktPreview";
import {
  attachCitizenDocument,
  createCitizenRecord,
  fetchCitizenApplications,
  fetchCitizenDashboard,
  fetchCitizenRecordDetail,
  fetchCitizenRecords,
  type CitizenDashboardStats,
  type LandDocumentItem,
  type LandRecordItem,
  type VerificationRequestItem,
} from "../services/api";

export function CitizenDashboardPage() {
  const { user, accessToken } = useAuth();
  const [searchParams] = useSearchParams();

  const [stats, setStats] = useState<CitizenDashboardStats | null>(null);
  const [records, setRecords] = useState<LandRecordItem[]>([]);
  const [applications, setApplications] = useState<VerificationRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Search & filters
  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [districtFilter, setDistrictFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Selected parcel detail & documents
  const [selectedRecord, setSelectedRecord] = useState<LandRecordItem | null>(null);
  const [selectedDocs, setSelectedDocs] = useState<LandDocumentItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Forms
  const [showNewParcelForm, setShowNewParcelForm] = useState(false);
  const [showDocUploadForm, setShowDocUploadForm] = useState(false);

  // New land record form
  const [surveyNumber, setSurveyNumber] = useState("");
  const [parcelTitle, setParcelTitle] = useState("");
  const [parcelState, setParcelState] = useState(user?.state || INDIAN_STATES[0]);
  const [parcelDistrict, setParcelDistrict] = useState(
    user?.district || (STATE_DISTRICTS[INDIAN_STATES[0]]?.[0] ?? "")
  );
  const [taluk, setTaluk] = useState("");
  const [village, setVillage] = useState("");
  const [extentAcres, setExtentAcres] = useState("");
  const [landType, setLandType] = useState<"agricultural" | "residential" | "forest_buffer" | "commercial">("agricultural");
  const [ownershipSummary, setOwnershipSummary] = useState(user?.full_name || "");
  const [geometryWkt, setGeometryWkt] = useState("");
  const [submittingParcel, setSubmittingParcel] = useState(false);

  // Metadata document attachment
  const [docType, setDocType] = useState<"rtc_pahani" | "sale_deed" | "survey_sketch" | "mutation_extract" | "tax_receipt">("rtc_pahani");
  const [fileName, setFileName] = useState("");
  const [declaredOwner, setDeclaredOwner] = useState(user?.full_name || "");
  const [declaredArea, setDeclaredArea] = useState("");
  const [submittingDoc, setSubmittingDoc] = useState(false);

  useEffect(() => {
    const paramQ = searchParams.get("q");
    if (paramQ !== null && paramQ !== query) {
      setQuery(paramQ);
    }
  }, [query, searchParams]);

  const loadAll = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [dashData, recData, appData] = await Promise.all([
        fetchCitizenDashboard(accessToken),
        fetchCitizenRecords(accessToken, {
          q: query || undefined,
          district: districtFilter || undefined,
          status: statusFilter || undefined,
        }),
        fetchCitizenApplications(accessToken),
      ]);
      setStats(dashData);
      setRecords(recData.items);
      setApplications(appData.items);
      if (recData.items.length > 0) {
        setSelectedRecord((prev) =>
          prev && recData.items.some((r) => r.id === prev.id) ? prev : recData.items[0]
        );
      } else {
        setSelectedRecord(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load citizen portfolio.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, districtFilter, query, statusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!accessToken || !selectedRecord) {
      setSelectedDocs([]);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    void fetchCitizenRecordDetail(accessToken, selectedRecord.id)
      .then((res) => {
        if (!cancelled) setSelectedDocs(res.documents);
      })
      .catch(() => {
        if (!cancelled) setSelectedDocs([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedRecord]);

  const showSuccessToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleCreateRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSubmittingParcel(true);
    setError(null);
    try {
      const created = await createCitizenRecord(accessToken, {
        survey_number: surveyNumber.trim(),
        title: parcelTitle.trim(),
        state: parcelState,
        district: parcelDistrict,
        taluk: taluk.trim(),
        village: village.trim(),
        extent_acres: Number(extentAcres),
        land_type: landType,
        ownership_summary: ownershipSummary.trim(),
        geometry: geometryWkt.trim() ? geometryWkt.trim() : undefined,
      });
      setSelectedRecord(created);
      setShowNewParcelForm(false);
      setSurveyNumber("");
      setParcelTitle("");
      setTaluk("");
      setVillage("");
      setExtentAcres("");
      setGeometryWkt("");
      showSuccessToast(`Parcel ${created.survey_number} registered.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register parcel.");
    } finally {
      setSubmittingParcel(false);
    }
  };

  const handleUploadDocument = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedRecord) return;
    setSubmittingDoc(true);
    setError(null);
    try {
      const doc = await attachCitizenDocument(accessToken, selectedRecord.id, {
        document_type: docType,
        file_name: fileName.trim(),
        file_size_bytes: Math.max(1024, fileName.trim().length * 512),
        declared_owner: declaredOwner.trim(),
        declared_area_acres: Number(declaredArea || selectedRecord.extent_acres),
        registration_year: new Date().getFullYear(),
      });
      setSelectedDocs((prev) => [doc, ...prev]);
      setShowDocUploadForm(false);
      setFileName("");
      showSuccessToast(`Document '${doc.file_name}' attached.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to attach document.");
    } finally {
      setSubmittingDoc(false);
    }
  };

  const distinctDistricts = Array.from(new Set(records.map((r) => r.district))).sort();

  return (
    <DashboardShell
      title="Citizen Land Portfolio & Provenance"
      subtitle={`Search your land records, view parcel details, and manage linked documents for ${user?.full_name}`}
      breadcrumb="Citizen Portfolio"
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/documents/upload" className="lt-btn lt-btn--secondary lt-btn--sm">
            <UploadCloud size={14} />
            Upload Document
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setShowNewParcelForm((prev) => !prev);
              setShowDocUploadForm(false);
            }}
          >
            <FolderPlus size={14} />
            Register Land Record
          </Button>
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

      {loading && !stats ? (
        <SkeletonGrid count={4} />
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiTile
            label="Registered Parcels"
            value={stats?.total_registered_parcels ?? 0}
            meta="Scoped to your account"
            accent="blue"
            icon={<Layers size={14} />}
          />
          <KpiTile
            label="Linked Documents"
            value={stats?.uploaded_documents ?? 0}
            meta="SHA-256 verified"
            accent="cyan"
            icon={<FileText size={14} />}
          />
          <KpiTile
            label="Verified Holdings"
            value={stats?.verified_parcels ?? 0}
            meta="Reviewed by officer"
            accent="emerald"
            icon={<ShieldCheck size={14} />}
          />
          <KpiTile
            label="Pending Applications"
            value={stats?.pending_applications ?? 0}
            meta={`${stats?.correction_requested_count ?? 0} correction requested`}
            accent="violet"
            icon={<Clock size={14} />}
          />
        </section>
      )}

      {/* New Land Record Form */}
      {showNewParcelForm ? (
        <Card
          eyebrow="NEW RECORD"
          title="Register Land Parcel"
          description="Submit your parcel details to save them in PostgreSQL/PostGIS."
        >
          <form onSubmit={(e) => void handleCreateRecord(e)} className="grid gap-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="lt-label" htmlFor="cit-survey">Survey Number</label>
                <input
                  id="cit-survey"
                  className="lt-input lt-mono"
                  placeholder="Enter official survey number"
                  value={surveyNumber}
                  onChange={(e) => setSurveyNumber(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="lt-label" htmlFor="cit-title">Parcel Title / Description</label>
                <input
                  id="cit-title"
                  className="lt-input"
                  placeholder="Descriptive parcel label"
                  value={parcelTitle}
                  onChange={(e) => setParcelTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="lt-label" htmlFor="cit-type">Land Classification</label>
                <select
                  id="cit-type"
                  className="lt-select"
                  value={landType}
                  onChange={(e) => setLandType(e.target.value as typeof landType)}
                >
                  <option value="agricultural">Agricultural</option>
                  <option value="residential">Residential</option>
                  <option value="forest_buffer">Forest Buffer</option>
                  <option value="commercial">Commercial</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="lt-label" htmlFor="cit-state">State / UT</label>
                <select
                  id="cit-state"
                  className="lt-select"
                  value={parcelState}
                  onChange={(e) => {
                    const next = e.target.value;
                    setParcelState(next);
                    const list = STATE_DISTRICTS[next] ?? [];
                    if (list.length > 0) setParcelDistrict(list[0]);
                  }}
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="lt-label" htmlFor="cit-district">District</label>
                <select
                  id="cit-district"
                  className="lt-select"
                  value={parcelDistrict}
                  onChange={(e) => setParcelDistrict(e.target.value)}
                >
                  {(STATE_DISTRICTS[parcelState] ?? [parcelDistrict]).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="lt-label" htmlFor="cit-taluk">Taluk / Tehsil</label>
                <input
                  id="cit-taluk"
                  className="lt-input"
                  placeholder="Taluk or Tehsil name"
                  value={taluk}
                  onChange={(e) => setTaluk(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="lt-label" htmlFor="cit-village">Village</label>
                <input
                  id="cit-village"
                  className="lt-input"
                  placeholder="Village name"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="lt-label" htmlFor="cit-acres">Land Extent (Acres)</label>
                <input
                  id="cit-acres"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="lt-input lt-mono"
                  placeholder="e.g. 2.50"
                  value={extentAcres}
                  onChange={(e) => setExtentAcres(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="lt-label" htmlFor="cit-owner">Declared Holder Summary</label>
                <input
                  id="cit-owner"
                  className="lt-input"
                  placeholder="Self-reported holder name"
                  value={ownershipSummary}
                  onChange={(e) => setOwnershipSummary(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="lt-label" htmlFor="cit-geom">Optional Boundary Geometry (WKT)</label>
              <input
                id="cit-geom"
                className="lt-input font-mono text-xs"
                placeholder="Optional: POLYGON((lng1 lat1, lng2 lat2, lng3 lat3, lng1 lat1))"
                value={geometryWkt}
                onChange={(e) => setGeometryWkt(e.target.value)}
              />
            </div>

            <div className="flex gap-2.5">
              <Button type="submit" variant="primary" disabled={submittingParcel}>
                {submittingParcel ? "Saving..." : "Submit Land Record"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowNewParcelForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Metadata Document Attachment */}
      {showDocUploadForm && selectedRecord ? (
        <Card
          eyebrow="LINK METADATA REFERENCE"
          title={`Attach Reference to ${selectedRecord.survey_number}`}
          description="Attach document details to this parcel record."
        >
          <form onSubmit={(e) => void handleUploadDocument(e)} className="grid gap-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="lt-label" htmlFor="doc-type">Document Type</label>
                <select
                  id="doc-type"
                  className="lt-select"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as typeof docType)}
                >
                  <option value="rtc_pahani">RTC / Pahani</option>
                  <option value="sale_deed">Sale Deed</option>
                  <option value="survey_sketch">Survey Sketch</option>
                  <option value="mutation_extract">Mutation Extract</option>
                  <option value="tax_receipt">Tax Receipt</option>
                </select>
              </div>
              <div>
                <label className="lt-label" htmlFor="doc-file">File Name</label>
                <input
                  id="doc-file"
                  className="lt-input lt-mono"
                  placeholder="Enter file name"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="lt-label" htmlFor="doc-owner">Declared Owner</label>
                <input
                  id="doc-owner"
                  className="lt-input"
                  value={declaredOwner}
                  onChange={(e) => setDeclaredOwner(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="lt-label" htmlFor="doc-area">Declared Area (Acres)</label>
                <input
                  id="doc-area"
                  type="number"
                  step="0.01"
                  className="lt-input lt-mono"
                  placeholder={String(selectedRecord.extent_acres)}
                  value={declaredArea}
                  onChange={(e) => setDeclaredArea(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex gap-2.5">
              <Button type="submit" variant="primary" disabled={submittingDoc}>
                {submittingDoc ? "Attaching..." : "Attach Document"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowDocUploadForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-5">
          <Card
            eyebrow="LAND RECORDS"
            title="Search Your Portfolio"
            description="Filter holdings by survey number, village, district, or verification status."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A7B8AC]" />
                  <input
                    aria-label="Search land records"
                    className="lt-input pl-9"
                    placeholder="Survey #, Village, or Title..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter by district"
                  className="lt-select"
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                >
                  <option value="">All Districts</option>
                  {distinctDistricts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter by verification status"
                  className="lt-select"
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

              {records.length === 0 ? (
                <EmptyState
                  icon={<MapPin size={20} />}
                  title="No land records available."
                  description="Upload your first land document to begin, or register a parcel directly in your Citizen Portfolio."
                  action={
                    <div className="flex flex-wrap gap-2 justify-center">
                      <Link to="/documents/upload" className="lt-btn lt-btn--primary lt-btn--sm">
                        <UploadCloud size={14} />
                        Upload Land Document
                      </Link>
                      <Button variant="secondary" size="sm" onClick={() => setShowNewParcelForm(true)}>
                        <FolderPlus size={14} />
                        Register Land Record
                      </Button>
                    </div>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {records.map((rec) => (
                    <LandParcelCard
                      key={rec.id}
                      record={rec}
                      selected={selectedRecord?.id === rec.id}
                      onSelect={(item) => {
                        setSelectedRecord(item);
                        setDeclaredArea(String(item.extent_acres));
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </Card>

          {selectedRecord ? (
            <Card
              eyebrow="PARCEL DETAILS"
              title={`${selectedRecord.survey_number} — ${selectedRecord.title}`}
              description={`${selectedRecord.village}, ${selectedRecord.taluk}, ${selectedRecord.district}, ${selectedRecord.state}`}
              actions={
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setShowDocUploadForm(true)}>
                    <FilePlus2 size={14} />
                    Attach Reference
                  </Button>
                  <Link to="/gis-map" className="lt-btn lt-btn--primary lt-btn--sm">
                    View on GIS Map
                  </Link>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/75 p-3">
                    <div className="text-[#A7B8AC]">Submitted Holder</div>
                    <div className="text-[#F8FAF5] font-semibold mt-0.5 truncate">
                      {selectedRecord.ownership_summary}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/75 p-3">
                    <div className="text-[#A7B8AC]">Land Extent</div>
                    <div className="font-mono text-[#F5D77A] font-semibold mt-0.5">
                      {selectedRecord.extent_acres.toFixed(2)} ac ({selectedRecord.extent_hectares.toFixed(2)} ha)
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/75 p-3">
                    <div className="text-[#A7B8AC]">Centroid</div>
                    <div className="font-mono text-[#F8FAF5] mt-0.5">
                      {selectedRecord.centroid_lat != null && selectedRecord.centroid_lng != null
                        ? `${selectedRecord.centroid_lat.toFixed(4)}°, ${selectedRecord.centroid_lng.toFixed(4)}°`
                        : "EPSG:4326"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/75 p-3 flex items-center justify-between">
                    <div>
                      <div className="text-[#A7B8AC] mb-1">Status</div>
                      <Badge variant={statusBadgeVariant(selectedRecord.verification_status)}>
                        {selectedRecord.verification_status.toUpperCase()}
                      </Badge>
                    </div>
                    {selectedRecord.geometry ? (
                      (() => {
                        const iso = wktToIsometricSvg(selectedRecord.geometry);
                        const flat = wktToSvgPoints(selectedRecord.geometry);
                        return (
                          <svg
                            viewBox="0 0 64 64"
                            width="44"
                            height="44"
                            className="rounded-lg border border-[#D4AF37]/35 bg-[#071D16] shadow-xs"
                          >
                            {iso ? (
                              <>
                                <polygon points={iso.shadowPoints} fill="rgba(2, 10, 7, 0.55)" />
                                {iso.sideFaces.map((pts, idx) => (
                                  <polygon key={idx} points={pts} fill="rgba(212, 175, 55, 0.22)" stroke="rgba(245, 215, 122, 0.5)" strokeWidth="0.8" />
                                ))}
                                <polygon points={iso.topPoints} fill="rgba(16, 185, 129, 0.28)" stroke="#D4AF37" strokeWidth="2" />
                              </>
                            ) : (
                              <polygon
                                points={flat || undefined}
                                fill="rgba(16,185,129,0.2)"
                                stroke="#D4AF37"
                                strokeWidth="2"
                              />
                            )}
                          </svg>
                        );
                      })()
                    ) : null}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#F8FAF5] mb-2">
                    Associated Documents ({selectedDocs.length})
                  </div>
                  {loadingDetail ? (
                    <div className="text-xs text-[#A7B8AC]">Loading documents...</div>
                  ) : selectedDocs.length === 0 ? (
                    <EmptyState
                      icon={<FileText size={18} />}
                      title="No documents linked to this parcel yet"
                      description="Upload a document via Document Intelligence to link extracted fields."
                    />
                  ) : (
                    <div className="space-y-2">
                      {selectedDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/75 px-4 py-3"
                        >
                          <div>
                            <div className="text-sm font-semibold text-[#F8FAF5]">{doc.file_name}</div>
                            <div className="text-xs font-mono text-[#A7B8AC]">
                              {doc.document_type.replace(/_/g, " ").toUpperCase()} · SHA-256: {doc.document_hash.slice(0, 14)}...
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={doc.comparison_status === "matched" ? "emerald" : "amber"}>
                              {doc.comparison_status.replace(/_/g, " ").toUpperCase()}
                            </Badge>
                            <Link to={`/documents/ocr?doc=${doc.id}`} className="text-xs font-medium text-[#F5D77A] hover:underline">
                              Inspect
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ) : null}

          <Card
            eyebrow="APPLICATIONS"
            title="Verification Requests"
            description="Status of parcels submitted for review"
          >
            {applications.length === 0 ? (
              <div className="text-xs text-[#A7B8AC]">
                No active verification requests yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D4AF37]/25 text-[#F5D77A] font-semibold">
                    <tr>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Survey #</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Priority</th>
                      <th className="py-2">Review Comments</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A7B8AC]/15">
                    {applications.map((app) => (
                      <tr key={app.id}>
                        <td className="py-2.5 pr-3 font-mono text-[#F5D77A] font-semibold">{app.request_code}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#F8FAF5]">{app.survey_number}</td>
                        <td className="py-2.5 pr-3">
                          <Badge variant={statusBadgeVariant(app.status)}>
                            {app.status.replace(/_/g, " ").toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-3 uppercase text-[#A7B8AC]">{app.priority}</td>
                        <td className="py-2.5 text-[#A7B8AC]">{app.review_comments || "Pending officer review"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Account Summary Card (Full Edit lives in /profile) */}
        <div className="xl:col-span-4 space-y-5">
          <Card
            eyebrow="ACCOUNT SUMMARY"
            title="Citizen Account"
            description={`${user?.district}, ${user?.state}`}
            actions={<UserIcon size={16} className="text-[#F5D77A]" />}
          >
            <div className="space-y-3 text-xs pb-4 mb-4 border-b border-[#D4AF37]/20">
              <div className="flex justify-between gap-2">
                <span className="text-[#A7B8AC]">Full Name</span>
                <span className="font-semibold text-[#F8FAF5]">{user?.full_name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A7B8AC]">Email</span>
                <span className="font-mono text-[#F8FAF5] truncate">{user?.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A7B8AC]">Role</span>
                <Badge variant="emerald">{user?.role.toUpperCase()}</Badge>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A7B8AC]">Location</span>
                <span className="text-[#F8FAF5]">{user?.district}, {user?.state}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <Link to="/profile" className="lt-btn lt-btn--secondary lt-btn--sm w-full no-underline">
                Manage Profile &amp; Language Settings
              </Link>
              <Link to="/documents/upload" className="lt-btn lt-btn--primary lt-btn--sm w-full no-underline">
                Upload Document for OCR
              </Link>
              <Link to="/assistant" className="lt-btn lt-btn--teal lt-btn--sm w-full no-underline">
                Ask AI Land Assistant
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
