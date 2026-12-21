import React, { useState } from "react";
import { Button, Dropdown, Input } from "antd";
import { CirclePlus, ListFilter } from "lucide-react";
import { useCompactShell } from "../mobile/useCompactShell";
import FormDrawer from "./FormDrawer";
import "./FilterBar.css";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterField {
  key: string;
  label: string;
  options: FilterOption[];
  /** Empty means "any". */
  value?: string;
  onChange: (value: string | undefined) => void;
}

interface FilterBarProps {
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };
  filters?: FilterField[];
  /** Filters shown beside the search. The rest sit behind "Filters". */
  visible?: number;
  /** Other controls that belong behind "Filters", such as a date range. */
  more?: React.ReactNode;
  /** How many controls in `more` are in use. */
  moreCount?: number;
  onClear?: () => void;
}

const FilterChip: React.FC<{ field: FilterField }> = ({ field }) => {
  const selected = field.options.find((option) => option.value === field.value);
  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        selectable: true,
        selectedKeys: selected ? [selected.value] : [],
        items: field.options.map((option) => ({ key: option.value, label: option.label })),
        // Picking the current choice again clears it.
        onClick: ({ key }) => field.onChange(key === field.value ? undefined : key),
      }}
    >
      <Button
        className={`filter-chip${selected ? " filter-chip--on" : ""}`}
        icon={<CirclePlus size={14} />}
      >
        {field.label}
        {selected ? <span className="filter-chip__value">{selected.label}</span> : null}
      </Button>
    </Dropdown>
  );
};

/** Search box and filter chips above a table. */
const FilterBar: React.FC<FilterBarProps> = ({
  search,
  filters = [],
  visible = 2,
  more,
  moreCount = 0,
  onClear,
}) => {
  const compact = useCompactShell();
  const [open, setOpen] = useState(false);
  const inline = filters.slice(0, visible);
  const behind = filters.slice(visible);
  const behindCount = behind.filter((field) => field.value).length + moreCount;
  const active = filters.some((field) => field.value) || moreCount > 0 || Boolean(search?.value);

  return (
    <div className={`filter-bar${compact ? " filter-bar--compact" : ""}`}>
      {search ? (
        <Input
          allowClear
          className="filter-bar__search"
          value={search.value}
          placeholder={search.placeholder ?? "Search"}
          aria-label={search.placeholder ?? "Search"}
          onChange={(event) => search.onChange(event.target.value)}
        />
      ) : null}
      <div className="filter-bar__chips">
        {inline.map((field) => (
          <FilterChip key={field.key} field={field} />
        ))}
        {behind.length > 0 || more ? (
          <Button icon={<ListFilter size={14} />} onClick={() => setOpen(true)}>
            {behindCount > 0 ? `Filters (${behindCount})` : "Filters"}
          </Button>
        ) : null}
        {active && onClear ? (
          <Button type="text" onClick={onClear}>
            Clear
          </Button>
        ) : null}
      </div>
      <FormDrawer open={open} title="Filters" width={360} onClose={() => setOpen(false)}>
        <div className="filter-bar__more">
          {behind.map((field) => (
            <FilterChip key={field.key} field={field} />
          ))}
          {more}
        </div>
      </FormDrawer>
    </div>
  );
};

export default FilterBar;
