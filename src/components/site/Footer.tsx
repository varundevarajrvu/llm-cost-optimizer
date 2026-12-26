import Link from "next/link";
import { PRICING_VERSION } from "@/data/pricing";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { Wordmark } from "../Wordmark";

const LINKS = [
  { href: "/optimize", label: "Optimize" },
  { href: "/models", label: "Models" },
  { href: "/methodology", label: "Methodology" },
  { href: "/privacy", label: "Privacy" },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="page flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[46ch] text-sm text-muted">
          <Wordmark />
          <p className="mt-3">
            A free, open-source planning tool. Prices checked {formatDate(PRICING_VERSION)}. Not
            affiliated with the providers or projects it mentions. {BRAND.partner} is a fictional
            company from the assignment this was built for.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="-mx-3 flex flex-wrap text-[15px]">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="flex min-h-11 items-center px-3 text-ink/80 hover:text-ink"
                >
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <a
                href={BRAND.githubUrl}
                rel="noopener noreferrer"
                className="flex min-h-11 items-center px-3 text-ink/80 hover:text-ink"
              >
                Source code
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
