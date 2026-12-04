import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@ui/card";
import { Button } from "@ui/button";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { OrgFilters } from "@/components/orgs/OrgFilters";
import { OrgTable } from "@/components/orgs/OrgTable";
import { usePlatformOrgs } from "@/hooks/usePlatformOrgs";
import { authFetch } from "@/lib/api";

export default function OrgList() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Search, paging, filter states
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [plan, setPlan] = useState(searchParams.get("plan") ?? "all");
  const [status, setStatus] = useState(searchParams.get("status") ?? "all");
  const [trialFilter, setTrialFilter] = useState(searchParams.get("trialFilter") ?? "all");
  const [hasStripeSub, setHasStripeSub] = useState(searchParams.get("hasStripeSub") ?? "all");
  const [storageOver90, setStorageOver90] = useState(searchParams.get("storageOver90") ?? "all");
  const [seatOverLimit, setSeatOverLimit] = useState(searchParams.get("seatOverLimit") ?? "all");
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") ?? "createdAt");
  const [sortOrder, setSortOrder] = useState(searchParams.get("sortOrder") ?? "desc");
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [isExporting, setIsExporting] = useState(false);
  const limit = 20;

  // Debounced search
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Sync URL params
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (plan && plan !== "all") params.set("plan", plan);
    if (status && status !== "all") params.set("status", status);
    if (trialFilter && trialFilter !== "all") params.set("trialFilter", trialFilter);
    if (hasStripeSub && hasStripeSub !== "all") params.set("hasStripeSub", hasStripeSub);
    if (storageOver90 && storageOver90 !== "all") params.set("storageOver90", storageOver90);
    if (seatOverLimit && seatOverLimit !== "all") params.set("seatOverLimit", seatOverLimit);
    if (sortBy && sortBy !== "createdAt") params.set("sortBy", sortBy);
    if (sortOrder && sortOrder !== "desc") params.set("sortOrder", sortOrder);
    if (page > 1) params.set("page", String(page));
    setSearchParams(params, { replace: true });
  }, [
    debouncedSearch,
    plan,
    status,
    trialFilter,
    hasStripeSub,
    storageOver90,
    seatOverLimit,
    sortBy,
    sortOrder,
    page,
    setSearchParams,
  ]);

  const { data, isLoading, isError, error, refetch, isFetching } =
    usePlatformOrgs({
      page,
      limit,
      search: debouncedSearch,
      plan: plan === "all" ? "" : plan,
      status: status === "all" ? "" : status,
      trialFilter: trialFilter === "all" ? "" : trialFilter,
      hasStripeSub: hasStripeSub === "all" ? "" : hasStripeSub,
      storageOver90: storageOver90 === "all" ? "" : storageOver90,
      seatOverLimit: seatOverLimit === "all" ? "" : seatOverLimit,
      sortBy,
      sortOrder,
    });

  const totalPages = data ? Math.ceil(data.total / limit) : 0;

  const handlePlanChange = useCallback((v: string) => {
    setPlan(v);
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((v: string) => {
    setStatus(v);
    setPage(1);
  }, []);

  const handleTrialFilterChange = useCallback((v: string) => {
    setTrialFilter(v);
    setPage(1);
  }, []);

  const handleHasStripeSubChange = useCallback((v: string) => {
    setHasStripeSub(v);
    setPage(1);
  }, []);

  const handleStorageOver90Change = useCallback((v: string) => {
    setStorageOver90(v);
    setPage(1);
  }, []);

  const handleSeatOverLimitChange = useCallback((v: string) => {
    setSeatOverLimit(v);
    setPage(1);
  }, []);

  const handleSortByChange = useCallback((v: string) => {
    setSortBy(v);
    setPage(1);
  }, []);

  const handleSortOrderChange = useCallback((v: string) => {
    setSortOrder(v);
    setPage(1);
  }, []);

  const handleExportCsv = async () => {
    if (isExporting) return;
    setIsExporting(true);

    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (plan && plan !== "all") params.set("plan", plan);
    if (status && status !== "all") params.set("status", status);
    if (trialFilter && trialFilter !== "all") params.set("trialFilter", trialFilter);
    if (hasStripeSub && hasStripeSub !== "all") params.set("hasStripeSub", hasStripeSub);
    if (storageOver90 && storageOver90 !== "all") params.set("storageOver90", storageOver90);
    if (seatOverLimit && seatOverLimit !== "all") params.set("seatOverLimit", seatOverLimit);
    if (sortBy) params.set("sortBy", sortBy);
    if (sortOrder) params.set("sortOrder", sortOrder);

    try {
      const res = await authFetch(`/api/platform/orgs/export.csv?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to export CSV");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `organizations-export-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Export failed");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <AdminHeader title="Organizations" />
      <main className="flex-1 overflow-y-auto p-8 space-y-6">
        {/* Filters */}
        <OrgFilters
          search={search}
          plan={plan}
          status={status}
          trialFilter={trialFilter}
          hasStripeSub={hasStripeSub}
          storageOver90={storageOver90}
          seatOverLimit={seatOverLimit}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSearchChange={setSearch}
          onPlanChange={handlePlanChange}
          onStatusChange={handleStatusChange}
          onTrialFilterChange={handleTrialFilterChange}
          onHasStripeSubChange={handleHasStripeSubChange}
          onStorageOver90Change={handleStorageOver90Change}
          onSeatOverLimitChange={handleSeatOverLimitChange}
          onSortByChange={handleSortByChange}
          onSortOrderChange={handleSortOrderChange}
          onExportCsv={handleExportCsv}
          isExporting={isExporting}
        />

        {/* Error */}
        {isError && (
          <Card className="p-8 text-center border-border">
            <div className="flex flex-col items-center gap-4">
              <AlertCircle className="w-8 h-8 text-amber-500" />
              <p className="text-sm text-muted-foreground">
                {error instanceof Error
                  ? error.message
                  : "Failed to load organizations"}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw
                  size={14}
                  className={isFetching ? "animate-spin mr-1" : "mr-1"}
                />
                Retry
              </Button>
            </div>
          </Card>
        )}

        {/* Table */}
        {!isError && (
          <OrgTable orgs={data?.orgs ?? []} isLoading={isLoading} />
        )}

        {/* Pagination */}
        {data && totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * limit + 1}–
              {Math.min(page * limit, data.total)} of {data.total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft size={16} />
                Previous
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
