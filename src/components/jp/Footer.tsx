import { SporynMark } from "./SporynMark";
import { Link } from "@tanstack/react-router";
import { Instagram, Mail, MapPin, Phone } from "lucide-react";
import { cities } from "@/data/landing";

// Partner (venue-owner) app. Set VITE_PARTNER_URL in your host's env vars.
const PARTNER_URL = (import.meta.env["VITE_PARTNER_URL"] as string | undefined) || "#";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface/40">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Link to="/" className="flex items-center gap-2">
            <span className="gradient-primary flex h-8 w-8 items-center justify-center rounded-lg font-display text-xl text-primary-foreground">
              <SporynMark className="h-5 w-5" />
            </span>
            <span className="font-display text-2xl leading-none tracking-wide">SPORYN</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">
            Kanpur ka apna sports network. Book venues, host games, and find your crew — sab ek
            jagah.
          </p>
          <div className="mt-5 flex gap-3">
            {[Instagram, Mail, Phone].map((Icon, i) => (
              <a
                key={i}
                href="#"
                aria-label="Sporyn social link"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-lg">Company</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            <li>
              <Link to="/about" className="hover:text-primary">
                About
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-primary">
                Contact
              </Link>
            </li>
            <li>
              <a
                href={PARTNER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary"
              >
                List your venue
              </a>
            </li>
            <li>
              <Link to="/suggest" className="hover:text-primary">
                Suggest a feature
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-primary">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-primary">
                Terms & Conditions
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-lg">Cities</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {cities.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                {c.name}
                {c.live ? (
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                    Live
                  </span>
                ) : (
                  <span className="text-[10px] uppercase tracking-wide">Coming soon</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-border px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} JustPlay Sports Pvt. Ltd. · Made in Kanpur, India.
          </p>
          <div className="flex gap-4 text-xs text-muted-foreground">
            <Link to="/privacy" className="hover:text-primary">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-primary">
              Terms & Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}