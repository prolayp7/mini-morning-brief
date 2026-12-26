"use client";

import { useId, useState, type SubmitEvent } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ApiInstrument } from "@/lib/api-client";

type InstrumentListControlsProps = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchLabel: string;
  instruments: readonly ApiInstrument[];
  watchlistInstrumentIds: readonly number[];
  onAdd: (instrument: ApiInstrument) => Promise<void>;
  disabled: boolean;
};

export function InstrumentListControls({
  searchValue,
  onSearchChange,
  searchLabel,
  instruments,
  watchlistInstrumentIds,
  onAdd,
  disabled,
}: InstrumentListControlsProps) {
  const instrumentSelectId = useId();
  const [isAdding, setIsAdding] = useState(false);
  const available = instruments.filter(
    ({ id, isActive }) => isActive && !watchlistInstrumentIds.includes(id),
  );
  const [selectedId, setSelectedId] = useState(
    available[0]?.id.toString() ?? "",
  );
  const effectiveSelectedId = available.some(
    ({ id }) => id.toString() === selectedId,
  )
    ? selectedId
    : (available[0]?.id.toString() ?? "");

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = available.find(
      ({ id }) => id.toString() === effectiveSelectedId,
    );
    if (!selected) return;

    setIsAdding(true);
    try {
      await onAdd(selected);
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <div className="toolbar instrument-controls">
      <label className="search-control">
        <span className="sr-only">{searchLabel}</span>
        <Search aria-hidden="true" size={14} strokeWidth={1.7} />
        <Input
          className="search-input"
          type="search"
          placeholder="Search by name or symbol"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </label>
      <form
        aria-busy={isAdding}
        className="add-stock-form"
        onSubmit={handleSubmit}
      >
        {available.length > 0 ? (
          <>
            <label htmlFor={instrumentSelectId}>
              Add an available instrument
            </label>
            <div className="add-stock-controls">
              <select
                id={instrumentSelectId}
                value={effectiveSelectedId}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {available.map((instrument) => (
                  <option key={instrument.id} value={instrument.id}>
                    {instrument.symbol} — {instrument.name}
                  </option>
                ))}
              </select>
              <Button
                className="add-confirm-button"
                type="submit"
                disabled={!effectiveSelectedId || disabled || isAdding}
              >
                {isAdding && (
                  <LoaderCircle
                    aria-hidden="true"
                    className="add-progress-indicator"
                    size={15}
                  />
                )}
                <span aria-live="polite" aria-atomic="true">
                  {isAdding ? "Adding…" : "Add to watchlist"}
                </span>
              </Button>
            </div>
          </>
        ) : (
          <p>All available instruments are already on your watchlist.</p>
        )}
      </form>
    </div>
  );
}
