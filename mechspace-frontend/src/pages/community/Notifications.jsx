import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getApiErrorMessage,
  getCommunityNotifications,
  getCommunityUnreadCount,
  markAllCommunityNotificationsRead,
  markCommunityNotificationRead,
} from '../../api/axios';
import {
  CommunityFrame,
  CommunityHero,
  CommunityPagination,
  CommunityState,
} from './CommunityPrimitives';
import { formatCommunityDate } from './communityData';
import './Community.css';

function Notifications({ currentUser }) {
  const [result, setResult] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [countError, setCountError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        setLoading(true);
        setError('');
        return getCommunityNotifications(page, controller.signal);
      })
      .then(async (data) => {
        if (!controller.signal.aborted) {
          setResult(data);
          try {
            const unread = await getCommunityUnreadCount(controller.signal);
            if (!controller.signal.aborted) {
              setUnreadCount(unread.count);
              setCountError('');
            }
          } catch (requestError) {
            if (!controller.signal.aborted) {
              setCountError(
                getApiErrorMessage(requestError, 'Could not load the unread count.')
              );
            }
          }
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Could not load notifications.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [currentUser, page]);

  const markRead = async (notificationId) => {
    try {
      await markCommunityNotificationRead(notificationId);
      const wasUnread = result?.results.find(
        (notification) => notification.id === notificationId && !notification.is_read
      );
      setResult((current) => ({
        ...current,
        results: current.results.map((notification) => (
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )),
      }));
      if (wasUnread) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update this notification.'));
    }
  };

  const markAllRead = async () => {
    setBusy(true);
    setError('');
    try {
      await markAllCommunityNotificationsRead();
      setResult((current) => ({
        ...current,
        results: current.results.map((notification) => ({ ...notification, is_read: true })),
      }));
      setUnreadCount(0);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not mark notifications as read.'));
    } finally {
      setBusy(false);
    }
  };

  if (!currentUser) {
    return (
      <CommunityFrame current="notifications">
        <CommunityHero title="Your notifications" description="Sign in to see updates from your engineering community." />
        <section className="community-content community-shell">
          <Link className="community-button community-button-primary" to="/login">Sign in</Link>
        </section>
      </CommunityFrame>
    );
  }

  const notifications = result?.results || [];

  return (
    <CommunityFrame current="notifications">
      <CommunityHero
        description="Updates about discussions, tutorials, group membership and challenges."
        title="Notifications"
      />
      <section className="community-content community-shell">
        <div className="community-heading-row">
          <div>
            <p className="community-eyebrow">Your community activity</p>
            <h2>Recent notifications</h2>
            <p className="community-unread-summary">
              {unreadCount} unread {unreadCount === 1 ? 'notification' : 'notifications'}
            </p>
          </div>
          {notifications.some((item) => !item.is_read) && (
            <button className="community-button community-button-outline" disabled={busy} onClick={markAllRead} type="button">
              {busy ? 'Updating…' : 'Mark all as read'}
            </button>
          )}
        </div>
        {error && <p className="community-form-error" role="alert">{error}</p>}
        {countError && <p className="community-inline-error" role="alert">{countError}</p>}
        <CommunityState
          empty={!loading && !error && notifications.length === 0}
          error={error}
          loading={loading}
        />
        {!loading && !error && notifications.length > 0 && (
          <div className="community-notification-list">
            {notifications.map((notification) => (
              <article
                className={`community-notification${notification.is_read ? '' : ' is-unread'}`}
                key={notification.id}
              >
                <span aria-hidden="true" className="community-notification-mark">
                  {notification.is_read ? '•' : '●'}
                </span>
                <div>
                  <p>
                    {notification.actor_username ? (
                      <Link to={`/engineers/${encodeURIComponent(notification.actor_username)}`}>
                        {notification.actor_display_name}
                      </Link>
                    ) : notification.actor_display_name}
                    {' '}{notification.message.replace(`${notification.actor_display_name} `, '')}
                  </p>
                  <time dateTime={notification.created_at}>{formatCommunityDate(notification.created_at)}</time>
                </div>
                <div className="community-notification-actions">
                  {!notification.is_read && (
                    <button className="community-text-button" onClick={() => markRead(notification.id)} type="button">
                      Mark read
                    </button>
                  )}
                  {notification.target_url && (
                    <Link className="community-card-link" to={notification.target_url}>
                      View update →
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        <CommunityPagination count={result?.count} onChange={setPage} page={page} />
      </section>
    </CommunityFrame>
  );
}

export default Notifications;
