import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { WallpaperGrid } from "@/components/wallpapers/WallpaperGrid";
import { CollectionCard } from "@/components/collections/CollectionCard";
import { WallpaperImage } from "@/components/ui/WallpaperImage";
import { SkeletonBlock } from "@/components/ui/Loader";
import { getFeaturedWallpapers, getTrendingWallpapers, getLatestWallpapers } from "@/services/wallpapers.service";
import { getCategories } from "@/services/categories.service";
import { getCollections } from "@/services/collections.service";
import type { Category, Collection, Wallpaper } from "@/types";

export function Home() {
  const [featured, setFeatured] = useState<Wallpaper[]>([]);
  const [trending, setTrending] = useState<Wallpaper[]>([]);
  const [latest, setLatest] = useState<Wallpaper[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getFeaturedWallpapers(8),
      getTrendingWallpapers(8),
      getLatestWallpapers(8),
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

  // Pick up to 3 real wallpapers from the live archive for the hero showcase
  const heroPool = [...featured, ...latest, ...trending].filter(
    (w, i, arr) => arr.findIndex((x) => x.id === w.id) === i
  );
  const heroLead = heroPool.find((w) => w.device_type === "pc") ?? heroPool[0];
  const heroRest = heroPool.filter((w) => w.id !== heroLead?.id).slice(0, 2);

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-line bg-void">
        <div className="container-page grid gap-10 py-14 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:py-20">
          <div>
            <h1 className="font-display text-4xl font-bold leading-[1.02] text-ink sm:text-6xl lg:text-[64px]">
              Wallpapers, memes, and Moonie in one purple studio.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-haze sm:text-lg">
              Browse 4K desktop and AMOLED mobile wallpapers, generate custom art and crypto memes with Gemini, or chat with Moonie about MoonPay.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/studio">
                <Button size="md">Open Create Studio</Button>
              </Link>
              <Link to="/moonie">
                <Button size="md" variant="secondary">
                  Chat with Moonie
                </Button>
              </Link>
              <Link to="/desktop">
                <Button size="md" variant="ghost">
                  Browse archive
                </Button>
              </Link>
            </div>
          </div>

          {/* Live archive hero preview grid */}
          <div className="grid grid-cols-2 gap-3">
            {loading || !heroLead ? (
              <>
                <SkeletonBlock className="col-span-2 aspect-[16/9]" />
                <SkeletonBlock className="aspect-[4/3]" />
                <SkeletonBlock className="aspect-[4/3]" />
              </>
            ) : (
              <>
                <Link
                  to={`/wallpaper/${heroLead.slug}`}
                  className="group col-span-2 overflow-hidden rounded-card border border-line bg-elevated transition-colors duration-150 hover:border-purple-300"
                >
                  <WallpaperImage
                    src={heroLead.image_url}
                    alt={heroLead.title}
                    aspect="landscape"
                    loading="eager"
                    imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                  />
                </Link>
                {heroRest.map((w) => (
                  <Link
                    key={w.id}
                    to={`/wallpaper/${w.slug}`}
                    className="group overflow-hidden rounded-card border border-line bg-elevated transition-colors duration-150 hover:border-purple-300"
                  >
                    <WallpaperImage
                      src={w.image_url}
                      alt={w.title}
                      aspect="wide"
                      loading="eager"
                      imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                    />
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Studio & Moonie callout strip */}
      <section className="container-page pt-12">
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            to="/studio"
            className="flex flex-col justify-between rounded-card border border-line bg-elevated p-6 transition-colors duration-150 hover:border-purple-300"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">Wallpaper &amp; Meme Studio</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-haze">
                Pick 16:9 desktop, 9:16 mobile, or 1:1 meme formats. Render clean MoonPay-toned visuals with Gemini and save directly to PNG or your archive.
              </p>
            </div>
            <span className="mt-5 inline-block text-sm font-medium text-purple-300">
              Launch Studio &rarr;
            </span>
          </Link>

          <Link
            to="/moonie"
            className="flex flex-col justify-between rounded-card border border-line bg-elevated p-6 transition-colors duration-150 hover:border-purple-300"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">Ask Moonie</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-haze">
                Trained on MoonPay Balance, Pots, Agents, PayBox, fees, and security. Ask questions or tell Moonie to generate a wallpaper or meme right in the chat.
              </p>
            </div>
            <span className="mt-5 inline-block text-sm font-medium text-purple-300">
              Open chat &rarr;
            </span>
          </Link>
        </div>
      </section>

      <div className="container-page space-y-16 py-16">
        <Section title="Featured wallpapers" description="Selected from the current desktop and mobile archive." to="/desktop">
          <WallpaperGrid wallpapers={featured} loading={loading} skeletonCount={8} />
        </Section>

        <section>
          <SectionHeading title="Categories" description="Filter the archive by screen type or theme." />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.slice(0, 6).map((category) => (
              <Link
                key={category.id}
                to={`/${category.type === "mobile" ? "mobile" : "desktop"}?category=${category.slug}`}
                className="flex flex-col items-start justify-between rounded-card border border-line bg-elevated p-4 transition-colors duration-150 hover:border-purple-300"
              >
                <span className="font-display text-base font-semibold capitalize text-ink">
                  {category.name}
                </span>
                <span className="mt-2 text-xs text-muted">
                  {category.type === "both" ? "Desktop & mobile" : category.type === "pc" ? "Desktop" : "Mobile"}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <Section title="Most downloaded" description="Top wallpapers across desktop and mobile." to="/mobile">
          <WallpaperGrid wallpapers={trending} loading={loading} skeletonCount={8} />
        </Section>

        <section>
          <SectionHeading title="Collections" description="Wallpapers grouped by palette and mood." to="/collections" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {collections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} />
            ))}
          </div>
        </section>

        <Section title="Latest additions" description="Recently added to the archive." to="/desktop">
          <WallpaperGrid wallpapers={latest} loading={loading} skeletonCount={8} />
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
