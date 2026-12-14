import { Link } from "react-router-dom";
import { BrandMark, BrandWordmark } from "@/components/ui/BrandMark";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-elevated">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <BrandWordmark className="text-lg" />
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-haze">
            4K wallpapers for desktop and mobile, a Gemini-powered wallpaper and meme studio, and Moonie for MoonPay Q&amp;A.
          </p>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold text-ink">Browse</p>
          <ul className="space-y-2 text-sm text-haze">
            <li><Link to="/desktop" className="hover:text-ink">Desktop wallpapers</Link></li>
            <li><Link to="/mobile" className="hover:text-ink">Mobile wallpapers</Link></li>
            <li><Link to="/collections" className="hover:text-ink">Collections</Link></li>
            <li><Link to="/search" className="hover:text-ink">Search</Link></li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold text-ink">Create</p>
          <ul className="space-y-2 text-sm text-haze">
            <li><Link to="/studio" className="hover:text-ink">Wallpaper &amp; meme studio</Link></li>
            <li><Link to="/moonie" className="hover:text-ink">Chat with Moonie</Link></li>
            <li><Link to="/desktop?category=crypto-web3" className="hover:text-ink">Crypto / Web3</Link></li>
            <li><Link to="/mobile?category=amoled" className="hover:text-ink">AMOLED</Link></li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold text-ink">Platform</p>
          <ul className="space-y-2 text-sm text-haze">
            <li><Link to="/admin" className="hover:text-ink">Admin dashboard</Link></li>
            <li><Link to="/terms" className="hover:text-ink">Terms and conditions</Link></li>
            <li><Link to="/privacy" className="hover:text-ink">Privacy policy</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line py-6">
        <p className="container-page text-xs text-muted">
          © {new Date().getFullYear()} MOONpaper. An independent community project inspired by MoonPay, not affiliated with MoonPay Inc.
        </p>
      </div>
    </footer>
  );
}
