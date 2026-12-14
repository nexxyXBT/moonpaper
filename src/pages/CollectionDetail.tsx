import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCollectionBySlug, getCollectionWallpapers } from "@/services/collections.service";
import type { Collection, Wallpaper } from "@/types";
import { WallpaperGrid } from "@/components/wallpapers/WallpaperGrid";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

export function CollectionDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [collection, setCollection] = useState<Collection | null | undefined>(undefined);
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    getCollectionBySlug(slug).then(async (col) => {
      setCollection(col);
      if (col) {
        const items = await getCollectionWallpapers(col);
        setWallpapers(items);
      }
      setLoading(false);
    });
  }, [slug]);

  if (collection === null) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Collection not found."
          description="This collection may have been unpublished or removed."
          action={
            <Link to="/collections">
              <Button variant="secondary">Back to collections</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <div className="border-b border-line bg-elevated">
        <div className="container-page py-12 sm:py-16">
          <h1 className="font-display text-4xl font-bold text-ink sm:text-5xl">
            {collection?.name ?? "\u00A0"}
          </h1>
          {collection?.description && (
            <p className="mt-3 max-w-xl text-base text-haze">{collection.description}</p>
          )}
        </div>
      </div>

      <div className="container-page py-12">
        <WallpaperGrid wallpapers={wallpapers} loading={loading} skeletonCount={6} />
      </div>
    </div>
  );
}
