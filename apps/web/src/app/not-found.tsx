import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <Logo />
      <p className="mt-10 text-xs font-semibold uppercase tracking-[0.2em] text-accent">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">This page is not in the market</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
        The link may be stale, or the page may have moved. Head back to the landing page or explore the markets.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link href="/en">
          <Button>Go to homepage</Button>
        </Link>
        <Link href="/en/assets">
          <Button variant="secondary">Browse markets</Button>
        </Link>
      </div>
    </div>
  );
}