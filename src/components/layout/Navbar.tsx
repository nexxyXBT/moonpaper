import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { BrandMark, BrandWordmark } from "@/components/ui/BrandMark";
import { SearchIcon, MenuIcon } from "@/components/ui/Icons";

const links = [
  { to: "/archive", label: "Archive" },
  { to: "/collections", label: "Collections" },
  { to: "/moonie", label: "Moonie" },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-void/90 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <NavLink to="/" className="flex items-center gap-2.5">
          <BrandMark size={28} />
          <BrandWordmark className="text-lg" />
        </NavLink>

        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `relative py-5 text-sm font-medium transition-colors duration-150 ${
                  isActive ? "text-ink" : "text-muted hover:text-ink"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>{link.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-ink"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            aria-label="Search wallpapers"
            onClick={() => navigate("/search")}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control text-muted transition-colors duration-150 hover:bg-surface hover:text-ink active:scale-[0.97]"
          >
            <SearchIcon size={18} />
          </button>

          <button
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control text-ink transition-colors duration-150 hover:bg-surface active:scale-[0.97] md:hidden"
          >
            <MenuIcon size={19} />
          </button>
        </div>
      </div>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} links={links} />
    </header>
  );
}
