import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FilterBar } from "@/components/wallpapers/FilterBar";
import { WallpaperGrid } from "@/components/wallpapers/WallpaperGrid";
import { useWallpapers } from "@/hooks/useWallpapers";
import { useDeviceType } from "@/hooks/useDeviceType";
import { getCategories } from "@/services/categories.service";
import type { Category, WallpaperFilters } from "@/types";

export function Archive() {
  const deviceType = useDeviceType();
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get("category") || undefined;

  const [categories, setCategories] = useState<Category[]>([]);
  const [filters, setFilters] = useState<WallpaperFilters>({
    device_type: deviceType,
    category: initialCategory,
    sort: "newest",
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      device_type: deviceType,
    }));
  }, [deviceType]);

  useEffect(() => {
    const cat = searchParams.get("category") || undefined;
    setFilters((prev) => ({
      ...prev,
      category: cat,
    }));
  }, [searchParams]);

  useEffect(() => {
    getCategories().then(setCategories);
  }, []);

  const { wallpapers, loading } = useWallpapers(filters);
  const isMobile = deviceType === "mobile";

  return (
    <div className="container-page py-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink sm:text-5xl">
            Archive
          </h1>
          <p className="mt-1.5 text-sm text-muted sm:text-base">
            {isMobile
              ? "Portrait AMOLED editions matched to your phone."
              : "4K widescreen editions matched to your display."}
          </p>
        </div>

        {!loading && (
          <p className="text-xs font-medium text-muted tabular">
            {wallpapers.length} {wallpapers.length === 1 ? "edition" : "editions"}
          </p>
        )}
      </div>

      <div className="mb-6">
        <FilterBar
          categories={categories}
          filters={filters}
          onChange={(next) => setFilters({ ...next, device_type: deviceType })}
        />
      </div>

      <WallpaperGrid
        wallpapers={wallpapers}
        loading={loading}
        emptyTitle="Nothing here yet."
        emptyDescription="New wallpapers for your screen are landing soon — try another category."
      />
    </div>
  );
}
