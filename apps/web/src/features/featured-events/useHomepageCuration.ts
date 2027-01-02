import { usePacificDay } from "@/hooks/usePacificDay";
import { useCatalog } from "../discovery/useCatalog";
import { picks, ordered } from "../discovery/catalog";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  toFeatureCardViewModel,
  toPopularViewModels,
} from "@/lib/event-view-model";
import type {
  FeatureCardViewModel,
  PopularEventViewModel,
} from "@/lib/event-view-model";
import { getHomepageCuration } from "@/services/events.service";
import { eventsKeys } from "@/services/events.queryKeys";

import { dedupeEventItems, dedupeFeaturedItems } from "./featured-dedupe.utils";

export interface HomepageCurationViewModel {
  featuredCards: FeatureCardViewModel[];
  biggestMonth: PopularEventViewModel[];
  source: "api" | "mock";
  generatedAt: string;
}

export function useHomepageCuration() {
  const today = usePacificDay();
  const catalog = useCatalog();
  const query = useQuery({
    queryKey: [...eventsKeys.homepage(), today],
    queryFn: ({ signal }) => getHomepageCuration(signal),
    staleTime: 1000 * 60 * 5,
  });

  const viewModel = useMemo<HomepageCurationViewModel | null>(() => {
    if (!query.data && !catalog.data) {
      return null;
    }

    const now = new Date();
    const pool = [
      ...(catalog.data ?? []),
      ...(query.data?.featured ?? []).map((s) => s.item),
      ...(query.data?.biggestMonth ?? []),
    ];
    const pins = (query.data?.featured ?? []).filter(
      (s) => s.source === "pinned" && ordered([s.item], now).length,
    );
    const ranked = dedupeEventItems(picks(pool, now)).filter(
      (x) => x.event.status === "scheduled",
    );
    const auto = dedupeFeaturedItems([
      ...pins,
      ...ranked
        .filter((x) => !pins.some((p) => p.item.event.id === x.event.id))
        .map((item) => ({ item })),
    ])
      .filter((x) => !pins.some((p) => p.item.event.id === x.item.event.id))
      .map((x) => ({
        ...toFeatureCardViewModel(x.item),
        title: displayTitle(x.item.event.title),
      }));
    const illustrated = auto.filter((x) => x.imageUrl);
    const remaining = [...illustrated, ...auto.filter((x) => !x.imageUrl)];
    const featuredCards = Array.from({ length: 7 }, (_, i) => {
      const pin = pins.find((x) => x.position === i + 1);
      return pin
        ? { ...toFeatureCardViewModel(pin.item), isPinned: true }
        : remaining.shift();
    }).filter((x): x is FeatureCardViewModel => Boolean(x));
    const biggestMonth = dedupeEventItems(picks(pool, now, true))
      .slice(0, 10)
      .flatMap((item, index) =>
        toPopularViewModels([item], 1).map((row) => ({
          ...row,
          rank: index + 1,
          title: displayTitle(row.title),
        })),
      );

    return {
      featuredCards,
      biggestMonth,
      source: query.data?.source ?? "api",
      generatedAt: query.data?.generatedAt ?? now.toISOString(),
    };
  }, [query.data, catalog.data]);

  return { ...query, viewModel };
}

// Keep the full promoter title on the detail page and ticket listing.
function displayTitle(title: string) {
  return /^NYE 2027! DECADES PARTY/i.test(title)
    ? "New Year’s Eve Decades Party"
    : title.trim();
}
