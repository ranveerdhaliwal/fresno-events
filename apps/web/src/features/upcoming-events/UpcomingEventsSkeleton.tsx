import { EventRowSkeleton } from "@/components/EventRowSkeleton";
import patternStyles from "@/styles/patterns.module.css";
import { Skeleton } from "@/components/Skeleton";
import { UpcomingDetailPanelSkeleton } from "@/components/UpcomingDetailPanelSkeleton";

import styles from "./UpcomingEvents.module.css";

function SectionBlockSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <section data-testid="section-block-skeleton" className={styles.sectionBlock}>
      <div className={styles.toolbar}>
        <Skeleton height={14} width={120} />
        <Skeleton height={12} width={160} />
      </div>
      <div className={patternStyles.list}>
        {Array.from({ length: rows }, (_, index) => (
          <EventRowSkeleton key={index} />
        ))}
      </div>
    </section>
  );
}

export function UpcomingEventsSkeleton() {
  return (
    <div className={styles.wrap} data-testid="upcoming-events-skeleton" aria-busy="true">
      <div className={patternStyles.browseSplit}>
        <div className={styles.listCol}>
          <SectionBlockSkeleton rows={3} />
          <SectionBlockSkeleton rows={4} />
        </div>
        <div className={patternStyles.detailCol}>
          <UpcomingDetailPanelSkeleton />
        </div>
      </div>
    </div>
  );
}
