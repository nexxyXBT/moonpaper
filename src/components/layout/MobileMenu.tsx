import { useEffect } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import { BrandMark } from "@/components/ui/BrandMark";
import { CloseIcon, SearchIcon } from "@/components/ui/Icons";

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  links: { to: string; label: string }[];
}

export function MobileMenu({ open, onClose, links }: MobileMenuProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 md:hidden ${
        open ? "pointer-events-auto" : "pointer-events-none"
      }`}
      aria-hidden={!open}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-[#09090B]/85 backdrop-blur-sm transition-opacity duration-200 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        className={`absolute right-0 top-0 bottom-0 flex w-[82%] max-w-xs flex-col border-l border-line bg-[#121216] p-5 shadow-2xl transition-transform duration-200 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark size={26} />
            <span className="font-display text-base font-bold text-ink">Menu</span>
          </div>
          <button
            aria-label="Close menu"
            onClick={onClose}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control border border-line bg-surface text-ink"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <nav className="flex flex-col gap-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              onClick={onClose}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center rounded-control px-4 text-base font-medium transition-colors ${
                  isActive ? "bg-surface text-ink" : "text-haze hover:text-ink"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
          <NavLink
            to="/search"
            onClick={onClose}
            className="flex min-h-[44px] items-center gap-2 rounded-control px-4 text-base font-medium text-haze hover:text-ink"
          >
            <SearchIcon size={16} /> Search
          </NavLink>
          <NavLink
            to="/admin"
            onClick={onClose}
            className="mt-4 flex min-h-[44px] items-center rounded-control border border-line bg-surface px-4 text-sm font-medium text-haze hover:text-ink"
          >
            Admin dashboard
          </NavLink>
        </nav>
      </div>
    </div>,
    document.body
  );
}
