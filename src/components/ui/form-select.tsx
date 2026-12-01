"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { fieldTrigger, menuCheck, menuMotion } from "@/components/ui/menu-styles";

/**
 * Drop-in replacements for native <select> inside plain HTML forms
 * (GET filter forms and server-action forms), styled like every other
 * dropdown on the platform.
 *
 * - The value is submitted through a field with the same `name`, so the
 *   server code reading FormData / searchParams is unchanged.
 * - `allLabel` adds an "All" choice that submits an empty value.
 * - `required` blocks submission with an inline message (no browser bubble).
 * - Resets with its form (form.reset()).
 */

export type FormSelectOption = { value: string; label: string; description?: string; icon?: ReactNode; disabled?: boolean };
export type FormSelectGroup = { label: string; options: FormSelectOption[] };

const ALL = "__all__";

/** Hidden value carrier with optional `required` constraint. */
function SubmittedValue({
  name,
  value,
  required,
  defaultValue,
  onInvalid,
  onReset
}: {
  name: string;
  value: string;
  required?: boolean;
  defaultValue: string;
  onInvalid: () => void;
  onReset: (value: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const handleReset = () => onReset(defaultValue);
    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, [defaultValue, onReset]);

  return (
    <input
      ref={ref}
      name={name}
      value={value}
      required={required}
      onChange={() => undefined}
      onInvalid={(event) => {
        event.preventDefault();
        onInvalid();
      }}
      tabIndex={-1}
      aria-hidden="true"
      className="sr-only"
    />
  );
}

function useFieldState(defaultValue: string) {
  const [value, setValue] = useState(defaultValue);
  const [invalid, setInvalid] = useState(false);
  return {
    value,
    invalid,
    setInvalid,
    choose: (next: string) => {
      setValue(next);
      setInvalid(false);
    },
    reset: setValue
  };
}

export function FormSelect({
  name,
  defaultValue = "",
  options,
  groups,
  placeholder = "Select…",
  allLabel,
  required,
  disabled,
  id,
  className,
  size = "default",
  "aria-label": ariaLabel,
  requiredMessage = "Please choose an option."
}: {
  name: string;
  defaultValue?: string;
  options?: FormSelectOption[];
  groups?: FormSelectGroup[];
  placeholder?: string;
  /** Adds a first "All" option that submits an empty value. */
  allLabel?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  size?: "sm" | "default" | "lg";
  "aria-label"?: string;
  requiredMessage?: string;
}) {
  const field = useFieldState(defaultValue);
  const errorId = useId();
  const selectValue = field.value === "" ? (allLabel ? ALL : "") : field.value;
  const renderOption = (option: FormSelectOption) => (
    <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
      {option.icon}
      {option.label}
    </SelectItem>
  );

  return (
    <div className="grid min-w-0 gap-1">
      <Select value={selectValue} onValueChange={(next) => field.choose(next === ALL ? "" : next)} disabled={disabled}>
        <SelectTrigger
          id={id}
          size={size}
          aria-label={ariaLabel}
          aria-invalid={field.invalid || undefined}
          aria-describedby={field.invalid ? errorId : undefined}
          className={className}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {allLabel ? (
            <>
              <SelectItem value={ALL}>{allLabel}</SelectItem>
              <SelectSeparator />
            </>
          ) : null}
          {options?.map(renderOption)}
          {groups?.map((group, index) => (
            <SelectGroup key={group.label}>
              {index > 0 || options?.length ? <SelectSeparator /> : null}
              <SelectLabel>{group.label}</SelectLabel>
              {group.options.map(renderOption)}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <SubmittedValue
        name={name}
        value={field.value}
        required={required}
        defaultValue={defaultValue}
        onInvalid={() => field.setInvalid(true)}
        onReset={field.reset}
      />
      {field.invalid ? <p id={errorId} className="text-xs font-semibold text-danger">{requiredMessage}</p> : null}
    </div>
  );
}

/** Searchable dropdown (Popover + Command) for long lists: riders, chefs, customers, areas. */
export function FormCombobox({
  name,
  defaultValue = "",
  options,
  groups,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No matches.",
  required,
  disabled,
  id,
  className,
  "aria-label": ariaLabel,
  requiredMessage = "Please choose an option."
}: {
  name: string;
  defaultValue?: string;
  options?: FormSelectOption[];
  groups?: FormSelectGroup[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  requiredMessage?: string;
}) {
  const field = useFieldState(defaultValue);
  const [open, setOpen] = useState(false);
  const errorId = useId();
  const listId = useId();
  const allGroups = useMemo(() => [...(options?.length ? [{ label: "", options }] : []), ...(groups ?? [])], [options, groups]);
  const selected = useMemo(() => allGroups.flatMap((group) => group.options).find((option) => option.value === field.value), [allGroups, field.value]);

  return (
    <div className="grid min-w-0 gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={id}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={ariaLabel}
            aria-invalid={field.invalid || undefined}
            aria-describedby={field.invalid ? errorId : undefined}
            disabled={disabled}
            data-state={open ? "open" : "closed"}
            className={cn(fieldTrigger, "group/combobox", className)}
          >
            <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted-foreground")}>
              {selected ? selected.label : placeholder}
            </span>
            <ChevronsUpDown className="size-4 text-primary/60" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent id={listId} align="start" sideOffset={6} className={cn("w-[var(--radix-popover-trigger-width)] min-w-64 p-0", menuMotion)}>
          <Command filter={(_value, search, keywords) => ((keywords ?? []).join(" ").toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0)}>
            <CommandInput placeholder={searchPlaceholder} />
            <CommandList>
              <CommandEmpty>{emptyText}</CommandEmpty>
              {allGroups.map((group) => (
                <CommandGroup key={group.label || "options"} heading={group.label || undefined}>
                  {group.options.map((option) => {
                    const isSelected = option.value === field.value;
                    return (
                      <CommandItem
                        key={option.value}
                        value={option.value}
                        keywords={[option.label, option.description ?? "", group.label]}
                        disabled={option.disabled}
                        onSelect={() => {
                          field.choose(option.value);
                          setOpen(false);
                        }}
                        className="pr-10"
                      >
                        {option.icon}
                        <span className="min-w-0 flex-1">
                          <span className={cn("block truncate", isSelected && "font-semibold text-primary")}>{option.label}</span>
                          {option.description ? <span className="block truncate text-xs font-normal text-muted-foreground">{option.description}</span> : null}
                        </span>
                        {isSelected ? (
                          <span className={cn(menuCheck, "absolute right-2.5")}>
                            <Check className="size-3.5 text-primary" strokeWidth={3} aria-hidden="true" />
                          </span>
                        ) : null}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <SubmittedValue
        name={name}
        value={field.value}
        required={required}
        defaultValue={defaultValue}
        onInvalid={() => field.setInvalid(true)}
        onReset={field.reset}
      />
      {field.invalid ? <p id={errorId} className="text-xs font-semibold text-danger">{requiredMessage}</p> : null}
    </div>
  );
}
