import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { BrandMark, BrandWordmark } from "@/components/ui/BrandMark";
import { SearchIcon, MenuIcon } from "@/components/ui/Icons";

const links = [
  { to: "/", label: "Archive" },
  { to: "/desktop", label: "Desktop" },
  { to: "/mobile", label: "Mobile" },
  { to: "/collections", label: "Collections" },
  { to: "/studio", label: "Studio" },
  { to: "/moonie", label: "Moonie" },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-void">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <NavLink to="/" className="flex items-center gap-2.5">
          <BrandMark size={30} />
          <BrandWordmark className="text-lg" />
        </NavLink>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              className={({ isActive }) =>
                `rounded-control px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? "bg-surface text-ink"
                    : "text-haze hover:bg-elevated hover:text-ink"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            aria-label="Search wallpapers"
            onClick={() => navigate("/search")}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control border border-line bg-elevated text-haze transition-colors duration-150 hover:border-purple-300 hover:text-ink"
          >
            <SearchIcon size={17} />
          </button>

          <NavLink
            to="/studio"
            className="hidden min-h-[44px] items-center rounded-control bg-purple-core px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-purple-600 sm:inline-flex"
          >
            Create
          </NavLink>

          <button
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control border border-line bg-elevated text-ink md:hidden"
          >
            <MenuIcon size={18} />
          </button>
        </div>
      </div>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} links={links} />
    </header>
  );
}
