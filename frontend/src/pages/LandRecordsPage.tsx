import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CopyCheck,
  FileText,
  FolderPlus,
  GitMerge,
  Layers,
  MapPin,
  Search,
} from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import {
  EmptyState,
  SkeletonGrid,
  statusBadgeVariant,
} from "../components/dashboard/DashboardStates";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  createCitizenRecord,
  fetchLandRecordDetailById,
  fetchLandRecords,
  fetchRecordDuplicates,
  reviewRecordDuplicate,
  scanRecordDuplicates,
  updateLandRecordById,
  type LandDocumentItem,
  type LandRecordItem,
  type RecordDuplicateCandidateItem,
} from "../services/api";

export function LandRecordsPage() {
  const { recordId } = useParams<{ recordId?: string }>();
  const { user, accessToken } = useAuth();

  const [records, setRecords] = useState<LandRecordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedRecord, setSelectedRecord] = useState<LandRecordItem | null>(null);
  const [linkedDocs, setLinkedDocs] = useState<LandDocumentItem[]>([]);
  const [duplicates, setDuplicates] = useState<RecordDuplicateCandidateItem[]>([]);
  const [mergePrimaryChoice, setMergePrimaryChoice] = useState<Record<number, number>>({});
  const [mergeConfirm, setMergeConfirm] = useState<Record<number, boolean>>({});
  const [scanningDups, setScanningDups] = useState(false);

  const [q, setQ] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [villageFilter, setVillageFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<"survey_number" | "district" | "extent_acres" | "verification_status">("survey_number");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const [showAddForm, setShowAddForm] = useState(false);
  const [surveyNumber, setSurveyNumber] = useState("");
  const [title, setTitle] = useState("");
  const [stateVal, setStateVal] = useState(user?.state || INDIAN_STATES[0]);
  const [districtVal, setDistrictVal] = useState(
    user?.district || (STATE_DISTRICTS[INDIAN_STATES[0]]?.[0] ?? "")
  );
  const [taluk, setTaluk] = useState("");
  const [village, setVillage] = useState("");
  const [extentAcres, setExtentAcres] = useState("");
  const [ownershipSummary, setOwnershipSummary] = useState(user?.full_name || "");
  const [subdivisionEdit, setSubdivisionEdit] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadRecordsAndDups = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [recRes, dupRes] = await Promise.all([
        fetchLandRecords(accessToken, {
          q: q || undefined,
          district: districtFilter || undefined,
          village: villageFilter || undefined,
          status: statusFilter || undefined,
          page_size: 40,
        }),
        fetchRecordDuplicates(accessToken),
      ]);
      setRecords(recRes.items);
      setTotal(recRes.total);
      setDuplicates(dupRes);

      if (recordId) {
        const detail = await fetchLandRecordDetailById(accessToken, Number(recordId));
        setSelectedRecord(detail.record);
        setLinkedDocs(detail.documents);
      } else if (recRes.items.length > 0) {
        setSelectedRecord((prev) =>
          prev && recRes.items.some((r) => r.id === prev.id) ? prev : recRes.items[0]
        );
      } else {
        setSelectedRecord(null);
        setLinkedDocs([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load land records.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, districtFilter, q, recordId, statusFilter, villageFilter]);

  useEffect(() => {
    void loadRecordsAndDups();
  }, [loadRecordsAndDups]);

  useEffect(() => {
    if (!accessToken || !selectedRecord) return;
    void fetchLandRecordDetailById(accessToken, selectedRecord.id)
      .then((res) => setLinkedDocs(res.documents))
      .catch(() => setLinkedDocs([]));
  }, [accessToken, selectedRecord?.id]);

  const handleCreateRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const acres = Number(extentAcres);
    if (!Number.isFinite(acres) || acres <= 0) {
      setError("Enter a valid positive parcel extent in acres.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await createCitizenRecord(accessToken, {
        survey_number: surveyNumber.trim(),
        title: title.trim(),
        state: stateVal,
        district: districtVal,
        taluk: taluk.trim(),
        village: village.trim(),
        extent_acres: acres,
        land_type: "agricultural",
        ownership_summary: ownershipSummary.trim() || user?.full_name || "Self-Declared",
      });
      setSurveyNumber("");
      setTitle("");
      setTaluk("");
      setVillage("");
      setExtentAcres("");
      setShowAddForm(false);
      notify("Land record registered cleanly.");
      await loadRecordsAndDups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create land record.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSubdivision = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedRecord) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await updateLandRecordById(accessToken, selectedRecord.id, {
        subdivision_number: subdivisionEdit.trim() || undefined,
      });
      setSelectedRecord(updated);
      setSubdivisionEdit("");
      notify("Subdivision metadata saved.");
      await loadRecordsAndDups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update record.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleScanDuplicates = async () => {
    if (!accessToken) return;
    setScanningDups(true);
    setError(null);
    try {
      const found = await scanRecordDuplicates(accessToken);
      setDuplicates(found);
      notify(
        found.length > 0
          ? `Duplicate scan completed: ${found.length} flagged candidate pair(s).`
          : "Duplicate scan completed: zero overlapping/duplicate record pairs found."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duplicate scan failed.");
    } finally {
      setScanningDups(false);
    }
  };

  const handleReviewDuplicate = async (
    cand: RecordDuplicateCandidateItem,
    action: "confirm_distinct" | "dismiss" | "merge_into_primary"
  ) => {
    if (!accessToken) return;
    setError(null);
    const primaryId = mergePrimaryChoice[cand.id] || cand.source_record.id;
    try {
      await reviewRecordDuplicate(accessToken, cand.id, {
        action,
        primary_record_id: action === "merge_into_primary" ? primaryId : undefined,
      });
      notify(
        action === "merge_into_primary"
          ? `Safe merge completed into Record #${primaryId}. Linked documents and history preserved.`
          : `Duplicate candidate #${cand.id} marked as ${action.replace("_", " ")}.`
      );
      await loadRecordsAndDups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update duplicate pair.");
    }
  };

  const pendingDups = duplicates.filter((d) => d.review_status === "pending_review");

  const sortedRecords = [...records].sort((a, b) => {
    const mult = sortDir === "asc" ? 1 : -1;
    if (sortKey === "extent_acres") {
      return (a.extent_acres - b.extent_acres) * mult;
    }
    return String(a[sortKey] || "").localeCompare(String(b[sortKey] || "")) * mult;
  });

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageRecords = sortedRecords.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (field: typeof sortKey) => {
    if (sortKey === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(field);
      setSortDir("asc");
    }
    setCurrentPage(1);
  };

  return (
    <DashboardShell
      title="Land Records"
      subtitle="Searchable survey registry, subdivision details, linked documents, and safe duplicate merge review"
      breadcrumb="Land Records"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" isLoading={scanningDups} onClick={() => void handleScanDuplicates()}>
            <CopyCheck size={14} />
            Scan Duplicates
          </Button>
          <Button variant="primary" size="sm" onClick={() => setShowAddForm((prev) => !prev)}>
            <FolderPlus size={14} />
            {showAddForm ? "Close Form" : "Add Land Record"}
          </Button>
        </div>
      }
    >
      <ModuleGuideBanner
        whatItDoes="Central registry for managing survey/subdivision holdings, viewing attached documents, and reviewing duplicate records."
        whyNeeded="Keeps survey details organized cleanly and catches accidental double entries without overwriting records."
        howToUse="Search or filter records, select any record to inspect linked files, or click Scan Duplicates to review candidate pairs."
        requiredInputs="Survey Number, District, Taluk, Village, and land extent in acres."
        whatHappensNext="Flagged duplicates wait for your explicit approval before any safe merge preserves linked files under one primary record."
      />

      {toast ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      ) : null}
      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      {showAddForm ? (
        <Card eyebrow="REGISTER HOLDING" title="Add New Land Record">
          <form onSubmit={handleCreateRecord} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input
              required
              className="lt-input"
              placeholder="Survey Number (e.g. 301/4A)"
              value={surveyNumber}
              onChange={(e) => setSurveyNumber(e.target.value)}
            />
            <input
              required
              className="lt-input"
              placeholder="Title / Plot Name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <select
              aria-label="State"
              className="lt-select"
              value={stateVal}
              onChange={(e) => {
                setStateVal(e.target.value);
                setDistrictVal(STATE_DISTRICTS[e.target.value]?.[0] ?? "");
              }}
            >
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <select
              aria-label="District"
              className="lt-select"
              value={districtVal}
              onChange={(e) => setDistrictVal(e.target.value)}
            >
              {(STATE_DISTRICTS[stateVal] ?? []).map((dist) => (
                <option key={dist} value={dist}>{dist}</option>
              ))}
            </select>
            <input required className="lt-input" placeholder="Taluk" value={taluk} onChange={(e) => setTaluk(e.target.value)} />
            <input required className="lt-input" placeholder="Village" value={village} onChange={(e) => setVillage(e.target.value)} />
            <input required type="number" step="0.01" min="0.01" className="lt-input" placeholder="Extent (Acres)" value={extentAcres} onChange={(e) => setExtentAcres(e.target.value)} />
            <input className="lt-input" placeholder="Declared Holder Name" value={ownershipSummary} onChange={(e) => setOwnershipSummary(e.target.value)} />
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
                Save Record
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Duplicate Warning & Safe Merge Panel */}
      {pendingDups.length > 0 ? (
        <Card
          eyebrow="DATA QUALITY & SAFE MERGE"
          title={`Flagged Duplicate Candidates (${pendingDups.length})`}
          description="Uncertain pairs are never merged automatically. Compare side-by-side and choose Confirm Distinct or Safe Merge."
        >
          <div className="space-y-4">
            {pendingDups.map((cand) => {
              const chosenPrimary = mergePrimaryChoice[cand.id] || cand.source_record.id;
              const isConfirmed = !!mergeConfirm[cand.id];
              return (
                <div key={cand.id} className="rounded-xl border border-amber-500/40 bg-amber-950/35 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                      <AlertTriangle size={15} className="text-amber-400" />
                      <span>{cand.match_reason}</span>
                    </div>
                    <Badge variant="amber">{Math.round(cand.confidence_score * 100)}% Match Confidence</Badge>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    {[cand.source_record, cand.candidate_record].map((rec) => (
                      <label
                        key={rec.id}
                        className={`block rounded-lg border p-3 cursor-pointer ${
                          chosenPrimary === rec.id
                            ? "border-[#10B981] bg-[#0B2B20] ring-1 ring-[#10B981]"
                            : "border-[#D4AF37]/25 bg-[#071D16]/85"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#F8FAF5]">
                            #{rec.id} · {rec.survey_number}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#10B981]">
                            <input
                              type="radio"
                              name={`primary-${cand.id}`}
                              checked={chosenPrimary === rec.id}
                              onChange={() =>
                                setMergePrimaryChoice((prev) => ({ ...prev, [cand.id]: rec.id }))
                              }
                            />
                            Keep as Primary
                          </span>
                        </div>
                        <div className="font-semibold text-[#F8FAF5] mt-1">{rec.title}</div>
                        <div className="text-[#A7B8AC] mt-0.5">
                          {rec.village}, {rec.taluk}, {rec.district} · {rec.extent_acres} ac · {rec.document_count} doc(s)
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-[#F8FAF5]">
                      <input
                        type="checkbox"
                        checked={isConfirmed}
                        onChange={(e) =>
                          setMergeConfirm((prev) => ({ ...prev, [cand.id]: e.target.checked }))
                        }
                      />
                      <span>Confirm merging linked documents & history into Record #{chosenPrimary}</span>
                    </label>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleReviewDuplicate(cand, "confirm_distinct")}
                      >
                        Confirm Distinct
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleReviewDuplicate(cand, "dismiss")}
                      >
                        Dismiss
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!isConfirmed}
                        onClick={() => void handleReviewDuplicate(cand, "merge_into_primary")}
                      >
                        <GitMerge size={14} />
                        Safe Merge
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      {/* Filter Bar */}
      <Card elevated3d eyebrow="SEARCH & FILTERS" title={`Registered Holdings (${total})`}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4 text-xs">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-[#A7B8AC]" />
            <input
              type="text"
              className="lt-input pl-8"
              placeholder="Search survey no., title, village..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <input
            type="text"
            className="lt-input"
            placeholder="Filter by district..."
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
          />
          <input
            type="text"
            className="lt-input"
            placeholder="Filter by village..."
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
          />
          <select
            aria-label="Filter by verification status"
            className="lt-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in_review">In Review</option>
            <option value="verified">Verified</option>
            <option value="correction_requested">Correction Requested</option>
          </select>
        </div>

        {loading ? (
          <SkeletonGrid count={3} />
        ) : records.length === 0 ? (
          <EmptyState
            icon={<Layers size={20} />}
            title="No land records found"
            description="Add your first survey holding above or upload a document in Document Intelligence."
            action={
              <Button variant="primary" size="sm" onClick={() => setShowAddForm(true)}>
                <FolderPlus size={14} />
                Add Land Record
              </Button>
            }
          />
        ) : (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="overflow-x-auto rounded-xl border border-[#D4AF37]/25 bg-[#071D16]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#0B2B20] border-b border-[#D4AF37]/25 text-[#F5D77A] font-semibold uppercase tracking-wide text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("survey_number")}
                          className="inline-flex items-center gap-1 hover:text-[#F8FAF5] bg-transparent border-0 p-0 cursor-pointer font-semibold text-[#F5D77A]"
                        >
                          Survey # <ArrowUpDown size={11} />
                        </button>
                      </th>
                      <th className="py-2.5 px-3">Title &amp; Village</th>
                      <th className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("district")}
                          className="inline-flex items-center gap-1 hover:text-[#F8FAF5] bg-transparent border-0 p-0 cursor-pointer font-semibold text-[#F5D77A]"
                        >
                          District <ArrowUpDown size={11} />
                        </button>
                      </th>
                      <th className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort("extent_acres")}
                          className="inline-flex items-center gap-1 hover:text-[#F8FAF5] bg-transparent border-0 p-0 cursor-pointer font-semibold text-[#F5D77A]"
                        >
                          Extent <ArrowUpDown size={11} />
                        </button>
                      </th>
                      <th className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("verification_status")}
                          className="inline-flex items-center gap-1 hover:text-[#F8FAF5] bg-transparent border-0 p-0 cursor-pointer font-semibold text-[#F5D77A]"
                        >
                          Status <ArrowUpDown size={11} />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A7B8AC]/15">
                    {pageRecords.map((rec) => {
                      const active = selectedRecord?.id === rec.id;
                      return (
                        <tr
                          key={rec.id}
                          onClick={() => setSelectedRecord(rec)}
                          className={`cursor-pointer transition-colors ${
                            active ? "bg-[#10382A]" : "hover:bg-[#0B2B20]/70"
                          }`}
                        >
                          <td className="py-3 px-3 font-mono font-bold text-[#F5D77A] whitespace-nowrap">
                            {rec.survey_number}
                          </td>
                          <td className="py-3 px-3 min-w-[160px]">
                            <div className="font-semibold text-[#F8FAF5]">{rec.title}</div>
                            <div className="text-[11px] text-[#A7B8AC] flex items-center gap-1 mt-0.5">
                              <MapPin size={11} className="text-[#10B981] shrink-0" />
                              {rec.village}, {rec.taluk}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-[#F8FAF5] whitespace-nowrap">{rec.district}</td>
                          <td className="py-3 px-3 text-right font-mono text-[#F5D77A] whitespace-nowrap">
                            {rec.extent_acres} ac
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <Badge variant={statusBadgeVariant(rec.verification_status)}>
                              {rec.verification_status.replace("_", " ").toUpperCase()}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 ? (
                <div className="flex items-center justify-between text-xs text-[#A7B8AC] px-1">
                  <span className="font-mono">
                    Page {safePage} of {totalPages} · {sortedRecords.length} loaded
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={13} /> Prev
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next <ChevronRight size={13} />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-5">
              {selectedRecord ? (
                <div className="rounded-lg border border-[#D4AF37]/25 bg-[#071D16]/85 p-4 space-y-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-[#F5D77A]">
                        Survey {selectedRecord.survey_number}
                      </div>
                      <h3 className="text-base font-bold text-[#F8FAF5] mt-0.5">
                        {selectedRecord.title}
                      </h3>
                    </div>
                    <Link to="/gis-map">
                      <Button variant="secondary" size="sm">View in GIS Map</Button>
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 bg-[#0B2B20] border border-[#D4AF37]/22 rounded-lg p-3 text-[#F8FAF5]">
                    <div><span className="text-[#A7B8AC]">District:</span> <b>{selectedRecord.district}</b></div>
                    <div><span className="text-[#A7B8AC]">Taluk:</span> <b>{selectedRecord.taluk}</b></div>
                    <div><span className="text-[#A7B8AC]">Village:</span> <b>{selectedRecord.village}</b></div>
                    <div>
                      <span className="text-[#A7B8AC]">Extent:</span>{" "}
                      <b>{selectedRecord.extent_acres} ac ({selectedRecord.extent_hectares} ha)</b>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[#A7B8AC]">Declared Summary:</span>{" "}
                      <b>{selectedRecord.ownership_summary}</b>
                    </div>
                  </div>

                  <form onSubmit={handleSaveSubdivision} className="flex gap-2">
                    <input
                      type="text"
                      className="lt-input flex-1"
                      placeholder="Update subdivision no. (e.g. 4A)"
                      value={subdivisionEdit}
                      onChange={(e) => setSubdivisionEdit(e.target.value)}
                    />
                    <Button type="submit" variant="secondary" size="sm" isLoading={submitting}>
                      Save Subdivision
                    </Button>
                  </form>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F8FAF5]">
                        Attached Documents ({linkedDocs.length})
                      </span>
                      <Link to="/documents/upload" className="text-[#F5D77A] hover:underline">
                        Upload Document →
                      </Link>
                    </div>
                    {linkedDocs.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#D4AF37]/30 bg-[#0B2B20]/70 p-3 text-[#A7B8AC] text-center">
                        No documents linked to this record yet.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {linkedDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#D4AF37]/22 bg-[#0B2B20] px-3 py-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText size={13} className="text-[#10B981] shrink-0" />
                              <span className="truncate font-medium text-[#F8FAF5]">{doc.file_name}</span>
                            </div>
                            <Link
                              to={`/documents/ocr?doc=${doc.id}`}
                              className="text-[#F5D77A] hover:underline shrink-0"
                            >
                              Inspect OCR
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </Card>
    </DashboardShell>
  );
}
