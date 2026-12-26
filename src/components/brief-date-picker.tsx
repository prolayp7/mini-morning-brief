"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatDate } from "@/lib/utils";

type BriefDatePickerProps = {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
};

function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function BriefDatePicker({
  value,
  onChange,
  disabled,
}: BriefDatePickerProps) {
  const [open, setOpen] = useState(false);
  const selectedDate = value ? new Date(`${value}T00:00:00`) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          aria-label={value ? `Brief date: ${formatDate(value)}` : "Select brief date"}
          className="date-picker-trigger"
          disabled={disabled}
          type="button"
          variant="outline"
        >
          <span>{value ? formatDate(value) : "Select date"}</span>
          <CalendarDays aria-hidden="true" size={16} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="date-picker-popover">
        <Calendar
          mode="single"
          selected={selectedDate}
          defaultMonth={selectedDate}
          onSelect={(date) => {
            if (!date) return;
            onChange(toDateInputValue(date));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
