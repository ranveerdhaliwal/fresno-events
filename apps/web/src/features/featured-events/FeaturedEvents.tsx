import { Link } from "@tanstack/react-router";
import { Bookmark } from "lucide-react";
import { SaveButton } from "@/features/discovery/SaveButton";
import { useSaved } from "@/features/discovery/useSaved";
import { FeatureCard } from "@/components/FeatureCard";
import { PopularList } from "@/components/PopularList";
import { SectionTitle } from "@/components/SectionTitle";
import { AdminEditLink } from "@/features/admin-mode/AdminEditLink";
import { useIsMobile } from "@/hooks/useIsMobile";

import { partitionFeaturedCards } from "./featured-events.utils";
import { useHomepageCuration } from "./useHomepageCuration";
import { FeaturedEventsSkeleton } from "./FeaturedEventsSkeleton";
import styles from "./FeaturedEvents.module.css";

export function FeaturedEvents() {
  const { viewModel, isLoading, isError, refetch } = useHomepageCuration();
  const isMobile = useIsMobile();
  const { items } = useSaved();

  if (isLoading) {
    return <FeaturedEventsSkeleton />;
  }

  const cards = viewModel?.featuredCards ?? [];
  const biggestMonth = viewModel?.biggestMonth ?? [];
  const { heroes, small } = partitionFeaturedCards(cards, isMobile);

  return (
    <section className={styles.section} data-testid="featured-events">
      <div className={styles.header}>
        <SectionTitle script="what's" size="md" scriptJoin="tight">
          HAPPENING
        </SectionTitle>
        <Link
          to="/saved"
          className={styles.saved}
          aria-label={items.length ? "Saved (" + items.length + ")" : "Saved"}
        >
          <Bookmark aria-hidden size={17} />
          <span>Saved</span>
          {items.length > 0 && items.length}
        </Link>
      </div>

      {isError && (
        <div role="alert" data-testid="featured-events-error">
          Featured picks couldn’t refresh.{" "}
          <button type="button" data-testid="featured-events-retry" onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      )}
      <div className={styles.layout}>
        <div className={styles.grid}>
          <div className={styles.heroes}>
            {heroes.map((card) => (
              <div key={card.id} className={styles.cardWrap}>
                <FeatureCard card={card} variant="hero" />
                <SaveButton overlay event={card} />
                <AdminEditLink eventId={card.id} className={styles.adminEdit} />
              </div>
            ))}
          </div>
          <div className={styles.smallRow}>
            {small.map((card) => (
              <div key={card.id} className={styles.cardWrap}>
                <FeatureCard card={card} variant="small" />
                <SaveButton overlay event={card} />
                <AdminEditLink eventId={card.id} className={styles.adminEdit} />
              </div>
            ))}
          </div>
        </div>
        {biggestMonth.length > 0 && (
          <aside className={styles.side}>
            <PopularList
              title="BIGGEST EVENTS THIS MONTH"
              events={biggestMonth}
              renderAdminEdit={(eventId) => <AdminEditLink eventId={eventId} />}
            />
          </aside>
        )}
      </div>
    </section>
  );
}
