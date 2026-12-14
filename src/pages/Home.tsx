import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { WallpaperGrid } from "@/components/wallpapers/WallpaperGrid";
import { CollectionCard } from "@/components/collections/CollectionCard";
import { WallpaperImage } from "@/components/ui/WallpaperImage";
import { SkeletonBlock } from "@/components/ui/Loader";
import { useDeviceType } from "@/hooks/useDeviceType";
import { getFeaturedWallpapers, getTrendingWallpapers, getLatestWallpapers } from "@/services/wallpapers.service";
import { getCategories } from "@/services/categories.service";
import { getCollections } from "@/services/collections.service";
import type { Category, Collection, Wallpaper } from "@/types";

export function Home() {
  const deviceType = useDeviceType();
  const isMobile = deviceType === "mobile";

  const [featured, setFeatured] = useState<Wallpaper[]>([]);
  const [trending, setTrending] = useState<Wallpaper[]>([]);
  const [latest, setLatest] = useState<Wallpaper[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getFeaturedWallpapers(16),
      getTrendingWallpapers(16),
      getLatestWallpapers(16),
      getCategories(),
      getCollections(),
    ]).then(([f, t, l, c, col]) => {
      setFeatured(f);
      setTrending(t);
      setLatest(l);
      setCategories(c);
      setCollections(col.slice(0, 4));
      setLoading(false);
    });
  }, []);

  const matchDevice = (list: Wallpaper[]) => {
    const matched = list.filter((w) => w.device_type === deviceType);
    return (matched.length > 0 ? matched : list).slice(0, 8);
  };

  const featuredList = matchDevice(featured);
  const trendingList = matchDevice(trending);
  const latestList = matchDevice(latest);

  const heroPool = [...featuredList, ...latestList, ...trendingList].filter(
    (w, i, arr) => arr.findIndex((x) => x.id === w.id) === i
  );
  const heroLead = heroPool[0];
  const heroRest = heroPool.filter((w) => w.id !== heroLead?.id).slice(0, 2);

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-line bg-void">
        <div className="container-page grid gap-10 py-14 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:py-20">
          <div>
            <h1 className="font-display text-4xl font-bold leading-[1.02] text-ink sm:text-6xl lg:text-[64px]">
              Curated 4K wallpapers and Moonie in one purple archive.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-haze sm:text-lg">
              {isMobile
                ? "AMOLED and lock-screen wallpapers sized for your phone, curated collections, and Moonie — your conversational MoonPay companion."
                : "4K and ultrawide wallpapers sized for your display, curated collections, and Moonie — your conversational MoonPay companion."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/archive">
                <Button size="md">Browse archive</Button>
              </Link>
              <Link to="/moonie">
                <Button size="md" variant="secondary">
                  Chat with Moonie
                </Button>
              </Link>
              <Link to="/collections">
                <Button size="md" variant="ghost">
                  Collections
                </Button>
              </Link>
            </div>
          </div>

          {/* Live archive hero preview grid */}
          <div className="grid grid-cols-2 gap-3">
            {loading || !heroLead ? (
              isMobile ? (
                <>
                  <SkeletonBlock className="aspect-[9/16]" />
                  <SkeletonBlock className="aspect-[9/16]" />
                </>
              ) : (
                <>
                  <SkeletonBlock className="col-span-2 aspect-[16/9]" />
                  <SkeletonBlock className="aspect-[4/3]" />
                  <SkeletonBlock className="aspect-[4/3]" />
                </>
              )
            ) : isMobile ? (
              heroPool.slice(0, 2).map((w) => (
                <Link
                  key={w.id}
                  to={`/wallpaper/${w.slug}`}
                  className="wallpaper-card group overflow-hidden rounded-card border border-line bg-elevated"
                >
                  <WallpaperImage
                    src={w.image_url}
                    alt={w.title}
                    aspect="portrait"
                    loading="eager"
                    imgClassName="wallpaper-card-img"
                  />
                </Link>
              ))
            ) : (
              <>
                <Link
                  to={`/wallpaper/${heroLead.slug}`}
                  className="wallpaper-card group col-span-2 overflow-hidden rounded-card border border-line bg-elevated"
                >
                  <WallpaperImage
                    src={heroLead.image_url}
                    alt={heroLead.title}
                    aspect="landscape"
                    loading="eager"
                    imgClassName="wallpaper-card-img"
                  />
                </Link>
                {heroRest.map((w) => (
                  <Link
                    key={w.id}
                    to={`/wallpaper/${w.slug}`}
                    className="wallpaper-card group overflow-hidden rounded-card border border-line bg-elevated"
                  >
                    <WallpaperImage
                      src={w.image_url}
                      alt={w.title}
                      aspect="wide"
                      loading="eager"
                      imgClassName="wallpaper-card-img"
                    />
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Archive & Moonie callout strip */}
      <section className="container-page pt-12">
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            to="/archive"
            className="wallpaper-card flex flex-col justify-between rounded-card border border-line bg-elevated p-6"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">4K Wallpaper Archive</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-haze">
                {isMobile
                  ? "Browse curated 9:16 AMOLED wallpapers in obsidian and MoonPay violet, matched to your phone."
                  : "Browse curated 16:9 desktop wallpapers in obsidian and MoonPay violet, matched to your display."}
              </p>
            </div>
            <span className="mt-5 inline-block text-sm font-medium text-purple-300">
              Browse Archive &rarr;
            </span>
          </Link>

          <Link
            to="/moonie"
            className="wallpaper-card flex flex-col justify-between rounded-card border border-line bg-elevated p-6"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">Ask Moonie</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-haze">
                Conversational AI companion fluent in MoonPay Balance, Pots, Agents, PayBox, fees, and security — or just drop in to chat.
              </p>
            </div>
            <span className="mt-5 inline-block text-sm font-medium text-purple-300">
              Open chat &rarr;
            </span>
          </Link>
        </div>
      </section>

      <div className="container-page space-y-16 py-16">
        <Section
          title="Featured wallpapers"
          description={isMobile ? "Handpicked for mobile screens." : "Handpicked for desktop displays."}
          to="/archive"
        >
          <WallpaperGrid wallpapers={featuredList} loading={loading} skeletonCount={8} />
        </Section>

        <section>
          <SectionHeading title="Categories" description="Filter the archive by theme." />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.slice(0, 6).map((category) => (
              <Link
                key={category.id}
                to={`/archive?category=${category.slug}`}
                className="wallpaper-card flex flex-col items-start justify-between rounded-card border border-line bg-elevated p-4"
              >
                <span className="font-display text-base font-semibold capitalize text-ink">
                  {category.name}
                </span>
                <span className="mt-2 text-xs text-muted">Explore &rarr;</span>
              </Link>
            ))}
          </div>
        </section>

        <Section
          title="Most downloaded"
          description={isMobile ? "Top phone wallpapers right now." : "Top desktop wallpapers right now."}
          to="/archive"
        >
          <WallpaperGrid wallpapers={trendingList} loading={loading} skeletonCount={8} />
        </Section>

        <section>
          <SectionHeading title="Collections" description="Wallpapers grouped by palette and mood." to="/collections" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {collections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} />
            ))}
          </div>
        </section>

        <Section
          title="Latest additions"
          description="Recently added to the archive."
          to="/archive"
        >
          <WallpaperGrid wallpapers={latestList} loading={loading} skeletonCount={8} />
        </Section>
      </div>
    </div>
  );
}

function SectionHeading({ title, description, to }: { title: string; description: string; to?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">{title}</h2>
        <p className="mt-1 text-sm text-haze">{description}</p>
      </div>
      {to && (
        <Link to={to} className="hidden shrink-0 text-sm font-medium text-purple-300 hover:text-ink sm:inline">
          View all
        </Link>
      )}
    </div>
  );
}

function Section({
  title,
  description,
  to,
  children,
}: {
  title: string;
  description: string;
  to: string;
  children: ReactNode;
}) {
  return (
    <section>
      <SectionHeading title={title} description={description} to={to} />
      {children}
    </section>
  );
}
