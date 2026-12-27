import { ConfirmedActionForm } from "@/components/ui/confirmed-action-form";
import { SaveSubmitButton } from "@/components/account/save-feedback";
import {ListPagination} from "@/components/workspace/list-pagination";
import Link from "next/link";
import {
  markAllSalesNotificationsReadAction,
  markSalesNotificationReadAction,
} from "@/app/actions/sales-notifications";
import { listSalesNotifications } from "@/lib/sales-notifications/service";
const when = (date: Date) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
export default async function SalesNotificationsPage({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const query=await searchParams;
  const { items, unreadCount,page,hasMore } = await listSalesNotifications(query.page??1);
  return (
    <main className="workspace-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Sales</p>
          <h1>Notifications</h1>
          <p>Updates that need your attention, newest first.</p>
        </div>
        {unreadCount > 0 && (
          <ConfirmedActionForm action={markAllSalesNotificationsReadAction} successMessage="All notifications marked as read">
            <SaveSubmitButton pendingLabel="Working…" className="button secondary">Mark all as read</SaveSubmitButton>
          </ConfirmedActionForm>
        )}
      </div>
      <section className="card">
        <p aria-live="polite">{unreadCount} unread</p>
        {items.length === 0 ? (
          <div className="empty-state">
            <h2>You’re all caught up</h2>
            <p>No Sales notifications yet.</p>
          </div>
        ) : (
          <div className="notification-list">
            {items.map((item) => (
              <article
                key={item.id}
                className={
                  item.readAt ? "notification-item" : "notification-item unread"
                }
              >
                <div>
                  <h2 className="notification-title">
                    {item.title}
                    {!item.readAt && (
                      <span className="notification-unread-label">Unread</span>
                    )}
                  </h2>
                  <p>{item.body}</p>
                  <time dateTime={item.createdAt.toISOString()}>
                    {when(item.createdAt)}
                  </time>
                </div>
                <ConfirmedActionForm action={markSalesNotificationReadAction} successMessage="Notification marked as read">
                  <input type="hidden" name="id" value={item.id} />
                  {item.navigationTarget ? (
                    <Link
                      className="button secondary"
                      href={item.navigationTarget}
                    >
                      Open
                    </Link>
                  ) : null}
                  {!item.readAt && (
                    <SaveSubmitButton pendingLabel="Working…" className="button secondary">Mark read</SaveSubmitButton>
                  )}
                </ConfirmedActionForm>
              </article>
            ))}
          </div>
        )}
      </section>
      <ListPagination path="/workspace/notifications" query={query} page={page} hasMore={hasMore}/>
    </main>
  );
}
