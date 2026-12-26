"use client";

import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BriefDatePicker } from "@/components/brief-date-picker";
import { InstrumentListControls } from "@/components/instrument-list-controls";
import {
  createWatchlist,
  getBrief,
  getInstruments,
  getWatchlists,
  updateWatchlistInstruments,
  type ApiBriefCard,
  type ApiInstrument,
  type ApiWatchlist,
} from "@/lib/api-client";
import { formatChange, formatDate, formatVolumeRatio, getErrorMessage } from "@/lib/utils";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const groupOrder: readonly ApiBriefCard["group"][] = [
  "Critical",
  "Caution",
  "Info",
  "No flags",
];

function formatCurrency(value: number | null): string {
  return value === null ? "—" : currencyFormatter.format(value);
}

function SkeletonBar({ className = "" }: { className?: string }) {
  return <span className={`skeleton-bar ${className}`} />;
}

function BriefCardsSkeleton() {
  return (
    <div className="brief-groups">
      {["skeleton-group-primary", "skeleton-group-secondary"].map((group) => (
        <section className="brief-group" key={group} aria-hidden="true">
          <div className="group-heading">
            <SkeletonBar className="skeleton-group-title" />
            <SkeletonBar className="skeleton-group-count" />
          </div>
          <div className="stock-card-list">
            {[0, 1].map((card) => (
              <article className="stock-card skeleton-stock-card" key={card}>
                <div className="stock-card-header">
                  <div className="skeleton-instrument">
                    <SkeletonBar className="skeleton-symbol" />
                    <SkeletonBar className="skeleton-company" />
                  </div>
                  <SkeletonBar className="skeleton-flags" />
                </div>
                <SkeletonBar className="skeleton-sentence" />
                <div className="skeleton-metrics">
                  {[0, 1, 2, 3, 4].map((metric) => (
                    <div className="skeleton-metric" key={metric}>
                      <SkeletonBar className="skeleton-metric-label" />
                      <SkeletonBar className="skeleton-metric-value" />
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function WatchlistCardsSkeleton() {
  return (
    <div className="watchlist-rows skeleton-watchlist-rows" aria-hidden="true">
      {[0, 1, 2, 3].map((card) => (
        <div className="watchlist-row" key={card}>
          <div className="watchlist-details">
            <SkeletonBar className="skeleton-symbol" />
            <SkeletonBar className="skeleton-company" />
          </div>
          <SkeletonBar className="skeleton-remove-button" />
        </div>
      ))}
    </div>
  );
}

function DashboardSkeleton({ view }: { view: "brief" | "watchlist" }) {
  const isWatchlist = view === "watchlist";

  return (
    <div
      className="dashboard-skeleton"
      role="status"
      aria-busy="true"
      aria-label={`Loading ${isWatchlist ? "watchlist" : "daily brief"}`}
    >
      <div className="summary-strip skeleton-summary" aria-hidden="true">
        {(isWatchlist ? [0, 1] : [0, 1, 2, 3]).map((item) => (
          <SkeletonBar className="skeleton-summary-item" key={item} />
        ))}
      </div>
      <div className="toolbar skeleton-controls" aria-hidden="true">
        <div className="skeleton-search">
          <SkeletonBar className="skeleton-search-line" />
        </div>
        <div className="skeleton-add-controls">
          <SkeletonBar className="skeleton-add-label" />
          <SkeletonBar className="skeleton-select" />
          <SkeletonBar className="skeleton-add-button" />
        </div>
      </div>
      {isWatchlist ? <WatchlistCardsSkeleton /> : <BriefCardsSkeleton />}
      <span className="sr-only">
        Loading {isWatchlist ? "watchlist" : "daily brief"} data.
      </span>
    </div>
  );
}

function FlagBadges({ card }: { card: ApiBriefCard }) {
  if (card.status === "insufficient-history") {
    return <span className="status-note">Not enough history · no flags</span>;
  }
  if (card.status === "no-data") {
    return <span className="status-note">No data for this date · no flags</span>;
  }
  if (card.flags.length === 0) return <span className="status-note">No flags</span>;

  return (
    <span className="flag-list">
      {card.flags.map((flag) => (
        <Badge
          className={`flag-badge flag-${flag.level.toLowerCase()}`}
          key={`${flag.name}-${flag.level}`}
          variant="outline"
        >
          {flag.name} · {flag.level}
        </Badge>
      ))}
    </span>
  );
}

function StockCard({ card }: { card: ApiBriefCard }) {
  const closeValue =
    card.status === "insufficient-history"
      ? "Not enough history"
      : card.status === "no-data"
        ? "No data for this date"
        : formatCurrency(card.close);

  return (
    <article className={`stock-card${card.status !== "ready" ? " stock-card-status" : ""}`}>
      <header className="stock-card-header">
        <div className="stock-card-instrument">
          <h3>{card.symbol}</h3>
          <span>{card.name}</span>
        </div>
        <div className="stock-card-flags" aria-label={`${card.symbol} flags`}>
          <FlagBadges card={card} />
        </div>
      </header>
      <p className="stock-sentence">{card.message}</p>
      <dl className="stock-metrics">
        <div className="stock-metric">
          <dt>Day change</dt>
          <dd>{formatChange(card.dayChangePercent)}</dd>
        </div>
        <div className="stock-metric">
          <dt>Close</dt>
          <dd>{closeValue}</dd>
        </div>
        <div className="stock-metric">
          <dt>Volume ratio</dt>
          <dd>{formatVolumeRatio(card.volumeRatio)}</dd>
        </div>
        <div className="stock-metric">
          <dt>Prior 20-day high</dt>
          <dd>{formatCurrency(card.previousHigh)}</dd>
        </div>
        <div className="stock-metric">
          <dt>Prior 20-day low</dt>
          <dd>{formatCurrency(card.previousLow)}</dd>
        </div>
      </dl>
    </article>
  );
}

export function BriefDashboard() {
  const [view, setView] = useState<"brief" | "watchlist">("brief");
  const [selectedDate, setSelectedDate] = useState("");
  const [instruments, setInstruments] = useState<ApiInstrument[]>([]);
  const [watchlists, setWatchlists] = useState<ApiWatchlist[]>([]);
  const [selectedWatchlistId, setSelectedWatchlistId] = useState<number | null>(
    null,
  );
  const [brief, setBrief] = useState<Awaited<ReturnType<typeof getBrief>> | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [isInitializing, setIsInitializing] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [retryKind, setRetryKind] = useState<"initial" | "brief" | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [membershipVersion, setMembershipVersion] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([getInstruments(), getWatchlists()])
      .then(([availableInstruments, savedWatchlists]) => {
        if (!active) return;
        setInstruments(availableInstruments);
        setWatchlists(savedWatchlists);
        setSelectedWatchlistId(savedWatchlists[0]?.id ?? null);
        setRetryKind(null);
      })
      .catch((error: unknown) => {
        if (active) {
          setApiError(getErrorMessage(error));
          setRetryKind("initial");
        }
      })
      .finally(() => {
        if (active) setIsInitializing(false);
      });

    return () => {
      active = false;
    };
  }, [retryCount]);

  useEffect(() => {
    if (selectedWatchlistId === null) return;

    let active = true;

    getBrief(selectedWatchlistId, selectedDate || undefined)
      .then((result) => {
        if (!active) return;
        setBrief(result);
        setRetryKind(null);
        if (!selectedDate) setSelectedDate(result.date);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setBrief(null);
        setApiError(getErrorMessage(error));
        setRetryKind("brief");
      });

    return () => {
      active = false;
    };
  }, [membershipVersion, selectedDate, selectedWatchlistId]);

  const selectedWatchlist =
    watchlists.find(({ id }) => id === selectedWatchlistId) ?? null;
  const isBriefLoading =
    selectedWatchlistId !== null && brief === null && apiError === null;
  const watchlistInstrumentIds =
    selectedWatchlist?.instruments.map(({ instrumentId }) => instrumentId) ?? [];
  const query = search.trim().toLocaleLowerCase();
  const filteredBriefCards = useMemo(
    () =>
      (brief?.cards ?? []).filter(
        (card) =>
          card.symbol.toLocaleLowerCase().includes(query) ||
          card.name.toLocaleLowerCase().includes(query),
      ),
    [brief?.cards, query],
  );
  const filteredWatchlist = (selectedWatchlist?.instruments ?? [])
    .map(({ instrument }) => instrument)
    .filter(
        (instrument) =>
          instrument.symbol.toLocaleLowerCase().includes(query) ||
          instrument.name.toLocaleLowerCase().includes(query),
    );
  const groupedCards = groupOrder
    .map((group) => ({
      group,
      cards: filteredBriefCards.filter((card) => card.group === group),
    }))
    .filter(({ cards }) => cards.length > 0);

  async function handleCreateWatchlist() {
    setIsMutating(true);
    setApiError(null);
    try {
      const created = await createWatchlist("Morning", "Daily briefing");
      setWatchlists((current) => [...current, created]);
      setSelectedWatchlistId(created.id);
      setBrief(null);
      setRetryKind(null);
      setSelectedDate("");
    } catch (error) {
      setApiError(getErrorMessage(error));
      setRetryKind(null);
    } finally {
      setIsMutating(false);
    }
  }

  async function saveMembership(instrumentIds: number[]) {
    if (!selectedWatchlist) return;

    setIsMutating(true);
    setApiError(null);
    try {
      const updated = await updateWatchlistInstruments(
        selectedWatchlist.id,
        instrumentIds,
      );
      setWatchlists((current) =>
        current.map((watchlist) =>
          watchlist.id === updated.id ? updated : watchlist,
        ),
      );
      setBrief(null);
      setMembershipVersion((version) => version + 1);
    } catch (error) {
      setApiError(getErrorMessage(error));
      setRetryKind(null);
    } finally {
      setIsMutating(false);
    }
  }

  async function addToWatchlist(instrument: ApiInstrument) {
    if (!watchlistInstrumentIds.includes(instrument.id)) {
      await saveMembership([...watchlistInstrumentIds, instrument.id]);
    }
  }

  function removeFromWatchlist(instrumentId: number) {
    void saveMembership(
      watchlistInstrumentIds.filter((currentId) => currentId !== instrumentId),
    );
  }

  function handleWatchlistChange(value: string) {
    const id = Number(value);
    setApiError(null);
    setRetryKind(null);
    setBrief(null);
    setSelectedWatchlistId(Number.isSafeInteger(id) ? id : null);
  }

  function retryRequests() {
    setApiError(null);
    setRetryKind(null);
    if (retryKind === "initial" || selectedWatchlistId === null) {
      setIsInitializing(true);
      setRetryCount((count) => count + 1);
    } else {
      setBrief(null);
      setMembershipVersion((version) => version + 1);
    }
  }

  function handleDateChange(value: string) {
    setApiError(null);
    setRetryKind(null);
    setBrief(null);
    setSelectedDate(value);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setView("brief")} type="button">
          Mini Morning Brief
        </button>
        <nav className="primary-nav" aria-label="Main navigation">
          <button
            aria-current={view === "brief" ? "page" : undefined}
            className={view === "brief" ? "nav-link active" : "nav-link"}
            onClick={() => setView("brief")}
            type="button"
          >
            Daily brief
          </button>
          <button
            aria-current={view === "watchlist" ? "page" : undefined}
            className={view === "watchlist" ? "nav-link active" : "nav-link"}
            onClick={() => setView("watchlist")}
            type="button"
          >
            Watchlist
          </button>
        </nav>
        <div className="date-control">
          <BriefDatePicker
            value={selectedDate}
            onChange={handleDateChange}
            disabled={!selectedWatchlist}
          />
        </div>
      </header>

      <main className="page-content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">
              {view === "brief" ? "Dated stock record" : "Personal stock list"}
            </p>
            <h1>{view === "brief" ? "Morning brief" : "Watchlist"}</h1>
            <p className="page-description">
              {view === "brief"
                ? "Calculated facts and rule flags for your watchlist."
                : "Add or remove instruments from the list used in your brief."}
            </p>
          </div>
          <span className="sample-label">API-connected data</span>
        </div>

        {apiError && (
          <div className="api-error" role="alert">
            <strong>Could not complete the API request.</strong>
            <span>{apiError}</span>
            {retryKind !== null && !isInitializing && (
              <Button
                className="remove-button"
                onClick={retryRequests}
                type="button"
                variant="outline"
              >
                Try again
              </Button>
            )}
          </div>
        )}

        {isInitializing ? (
          <DashboardSkeleton view={view} />
        ) : selectedWatchlist === null ? (
          watchlists.length === 0 && !apiError ? (
            <div className="empty-state" role="status">
              <strong>No watchlist yet.</strong>
              <span>Create a watchlist to start adding instruments.</span>
              <Button
                className="add-button"
                disabled={isMutating}
                onClick={handleCreateWatchlist}
                type="button"
              >
                Create Morning watchlist
              </Button>
            </div>
          ) : null
        ) : view === "brief" ? (
          <>
            <div className="summary-strip" aria-label="Brief summary">
              <span>
                <strong>{brief?.summary.stockCount ?? "—"}</strong> stocks
              </span>
              <span>
                <strong>{brief?.summary.critical ?? "—"}</strong> Critical
              </span>
              <span>
                <strong>{brief?.summary.caution ?? "—"}</strong> Caution
              </span>
              <span>
                <strong>{brief?.summary.info ?? "—"}</strong> Info
              </span>
            </div>
            <InstrumentListControls
              searchValue={search}
              onSearchChange={setSearch}
              searchLabel="Search stocks in the brief"
              instruments={instruments}
              watchlistInstrumentIds={watchlistInstrumentIds}
              onAdd={addToWatchlist}
              disabled={isMutating}
            />
            {isBriefLoading ? (
              <div
                className="brief-loading-skeleton"
                role="status"
                aria-busy="true"
                aria-label={`Loading brief for ${formatDate(selectedDate)}`}
              >
                <BriefCardsSkeleton />
              </div>
            ) : !brief ? (
              <div className="empty-state" role="status">
                <strong>Brief unavailable.</strong>
                <span>Check the API connection and try again.</span>
              </div>
            ) : watchlistInstrumentIds.length === 0 ? (
              <div className="empty-state" role="status">
                <strong>Your watchlist is empty.</strong>
                <span>Add an available instrument to include it in the brief.</span>
              </div>
            ) : !brief.dateAvailable ? (
              <div className="empty-state" role="status">
                <strong>No market data for {formatDate(brief.date)}.</strong>
                <span>Choose a date with market data to view a brief.</span>
              </div>
            ) : groupedCards.length === 0 ? (
              <div className="empty-state" role="status">
                <strong>No stocks match “{search.trim()}”.</strong>
                <span>Try another name or symbol.</span>
              </div>
            ) : (
              <div className="brief-groups">
                {groupedCards.map(({ group, cards }) => {
                  const flagCount = cards.reduce(
                    (total, card) => total + card.flags.length,
                    0,
                  );
                  return (
                    <section className="brief-group" key={group}>
                      <div className="group-heading">
                        <h2>{group}</h2>
                        <span>
                          {group === "No flags"
                            ? `${cards.length} ${cards.length === 1 ? "stock" : "stocks"}`
                            : `${flagCount} ${flagCount === 1 ? "flag" : "flags"}`}
                        </span>
                      </div>
                      <div className="stock-card-list">
                        {cards.map((card) => (
                          <StockCard key={card.symbol} card={card} />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
            <p className="brief-footnote">
              Facts and flags come from the API. Stock order follows flag level, then
              absolute day change.
            </p>
          </>
        ) : (
          <>
            <div className="summary-strip" aria-label="Watchlist summary">
              <span>
                <strong>{watchlistInstrumentIds.length}</strong> stocks
              </span>
              <span>{formatDate(selectedDate)} brief date</span>
              {watchlists.length > 1 && (
                <label className="watchlist-picker">
                  <span>Watchlist</span>
                  <select
                    aria-label="Select watchlist"
                    onChange={(event) => handleWatchlistChange(event.target.value)}
                    value={selectedWatchlist.id}
                  >
                    {watchlists.map((watchlist) => (
                      <option key={watchlist.id} value={watchlist.id}>
                        {watchlist.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <InstrumentListControls
              searchValue={search}
              onSearchChange={setSearch}
              searchLabel="Search your watchlist"
              instruments={instruments}
              watchlistInstrumentIds={watchlistInstrumentIds}
              onAdd={addToWatchlist}
              disabled={isMutating}
            />
            {filteredWatchlist.length === 0 ? (
              <div className="empty-state" role="status">
                <strong>
                  {watchlistInstrumentIds.length === 0
                    ? "Your watchlist is empty."
                    : `No stocks match “${search.trim()}”.`}
                </strong>
                <span>
                  {watchlistInstrumentIds.length === 0
                    ? "Add an available instrument to include it in the brief."
                    : "Try another name or symbol."}
                </span>
              </div>
            ) : (
              <ul className="watchlist-rows" aria-label="Stocks in your watchlist">
                {filteredWatchlist.map((instrument) => (
                  <li className="watchlist-row" key={instrument.id}>
                    <div className="watchlist-details">
                      <div className="watchlist-instrument">
                        <strong>{instrument.symbol}</strong>
                        <span>{instrument.name}</span>
                      </div>
                      {instrument.sector && (
                        <span className="watchlist-sector">{instrument.sector}</span>
                      )}
                    </div>
                    <Button
                      aria-label={`Remove ${instrument.symbol} from watchlist`}
                      className="remove-button"
                      disabled={isMutating}
                      onClick={() => removeFromWatchlist(instrument.id)}
                      type="button"
                      variant="outline"
                    >
                      <Trash2 aria-hidden="true" size={14} />
                      <span className="sr-only">Remove</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
}
