import type { Category, WallpaperFilters } from "@/types";
import { SearchIcon } from "@/components/ui/Icons";

interface FilterBarProps {
  categories: Category[];
  filters: WallpaperFilters;
  onChange: (next: WallpaperFilters) => void;
  showSearch?: boolean;
}

export function FilterBar({ categories, filters, onChange, showSearch = false }: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
      {showSearch && (
        <div className="relative min-w-[220px] flex-1">
          <SearchIcon
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            size={16}
          />
          <input
            value={filters.query ?? ""}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Search wallpapers, tags, resolution"
            className="input pl-10"
          />
        </div>
      )}

      <div
        role="tablist"
        aria-label="Filter by category"
        className="flex flex-wrap items-center gap-x-5 gap-y-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!filters.category}
          onClick={() => onChange({ ...filters, category: undefined })}
          className={`relative min-h-[44px] cursor-pointer text-sm font-medium transition-colors duration-150 ${
            !filters.category ? "text-ink" : "text-muted hover:text-ink"
          }`}
        >
          All
          {!filters.category && (
            <span aria-hidden="true" className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-ink" />
          )}
        </button>

        {categories.map((category) => {
          const active = filters.category === category.slug;
          return (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange({ ...filters, category: category.slug })}
              className={`relative min-h-[44px] cursor-pointer text-sm font-medium capitalize transition-colors duration-150 ${
                active ? "text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {category.name}
              {active && (
                <span aria-hidden="true" className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-ink" />
              )}
            </button>
          );
        })}
      </div>

      <select
        aria-label="Sort wallpapers"
        value={filters.sort ?? "newest"}
        onChange={(e) => onChange({ ...filters, sort: e.target.value as WallpaperFilters["sort"] })}
        className="min-h-[44px] cursor-pointer rounded-control bg-transparent px-2 text-sm font-medium text-muted transition-colors duration-150 hover:text-ink focus:text-ink focus:outline-none"
      >
        <option value="newest" className="bg-elevated text-ink">Newest</option>
        <option value="popular" className="bg-elevated text-ink">Most downloaded</option>
        <option value="title" className="bg-elevated text-ink">A to Z</option>
      </select>
    </div>
  );
}
