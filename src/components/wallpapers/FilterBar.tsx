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
    <div className="flex flex-wrap items-center gap-3">
      {showSearch && (
        <div className="relative min-w-[220px] flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={16} />
          <input
            value={filters.query ?? ""}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Search wallpapers, tags, resolution"
            className="input pl-10"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onChange({ ...filters, category: undefined })}
          className={`min-h-[40px] cursor-pointer rounded-control border px-4 text-sm font-medium transition-colors duration-150 ${
            !filters.category
              ? "border-purple-core bg-purple-core text-white"
              : "border-line bg-elevated text-haze hover:border-purple-300 hover:text-ink"
          }`}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            onClick={() => onChange({ ...filters, category: category.slug })}
            className={`min-h-[40px] cursor-pointer rounded-control border px-4 text-sm font-medium capitalize transition-colors duration-150 ${
              filters.category === category.slug
                ? "border-purple-core bg-purple-core text-white"
                : "border-line bg-elevated text-haze hover:border-purple-300 hover:text-ink"
            }`}
          >
            {category.name}
          </button>
        ))}
      </div>

      <select
        aria-label="Sort wallpapers"
        value={filters.sort ?? "newest"}
        onChange={(e) => onChange({ ...filters, sort: e.target.value as WallpaperFilters["sort"] })}
        className="ml-auto min-h-[40px] rounded-control border border-line bg-elevated px-4 text-sm text-ink focus:border-purple-300 focus:outline-none"
      >
        <option value="newest">Newest</option>
        <option value="popular">Most downloaded</option>
        <option value="title">A to Z</option>
      </select>
    </div>
  );
}
