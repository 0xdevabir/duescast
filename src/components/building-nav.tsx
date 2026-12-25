"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const PAGES = [["", "Forecast"], ["components", "Components"], ["scenarios", "Scenarios"], ["proposal", "Owner proposal"], ["lending", "Lending line"], ["history", "History"], ["settings", "Settings"]] as const;

export function BuildingNav({ id }: { id: string }) {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);
  const items = PAGES.map(([slug, label]) => {
    const href = slug ? `/app/${id}/${slug}` : `/app/${id}`;
    return { href, label, here: slug ? path.startsWith(href) : path === href };
  });
  const list = (item: string, here: string, ul: string) => (
    <ul className={ul}>
      {items.map((i) => (
        <li key={i.href}>
          <Link href={i.href} aria-current={i.here ? "page" : undefined} className={`flex min-h-11 items-center text-ink no-underline ${item} ${i.here ? here : ""}`}>{i.label}</Link>
        </li>
      ))}
    </ul>
  );
  return (
    <nav aria-label="This building" className="print:hidden">
      <details ref={menu} className="border-b border-steel md:hidden">
        <summary className="flex min-h-11 items-center font-semibold">{items.find((i) => i.here)?.label ?? "Pages"}</summary>
        {list("border-t border-steel", "font-semibold", "pb-2 pl-[1.1em]")}
      </details>
      {list("border-b-4 border-transparent pt-1 hover:border-steel-deep", "!border-verdigris font-semibold", "hidden flex-wrap gap-x-7 border-b border-steel text-sm md:flex")}
    </nav>
  );
}
