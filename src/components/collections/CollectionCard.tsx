import { Link } from "react-router-dom";
import type { Collection } from "@/types";
import { WallpaperImage } from "@/components/ui/WallpaperImage";

export function CollectionCard({ collection }: { collection: Collection }) {
  return (
    <Link
      to={`/collections/${collection.slug}`}
      className="group block overflow-hidden rounded-card border border-line bg-elevated transition-colors duration-150 hover:border-purple-300"
    >
      <WallpaperImage
        src={collection.cover_image}
        alt={collection.name}
        aspect="wide"
        className="rounded-none"
        imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />
      <div className="border-t border-line p-4">
        <p className="font-display text-lg font-semibold text-ink">{collection.name}</p>
        <p className="mt-1 text-xs text-muted tabular">{collection.wallpaper_ids.length} wallpapers</p>
      </div>
    </Link>
  );
}
