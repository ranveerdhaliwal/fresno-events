import styles from "./ScheduleNotice.module.css";

interface ScheduleNoticeProps {
  children: string;
  noticeId: string;
  retryId: string;
  onRetry: () => void;
}

export function ScheduleNotice({ children, noticeId, retryId, onRetry }: ScheduleNoticeProps) {
  return (
    <div className={styles.notice} role="alert" data-testid={noticeId}>
      {children}
      <button type="button" data-testid={retryId} onClick={onRetry}>Retry</button>
    </div>
  );
}
