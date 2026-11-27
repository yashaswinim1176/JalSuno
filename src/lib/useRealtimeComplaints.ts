import { useCallback, useEffect, useRef, useState } from 'react';
import { ComplaintRecord, RealtimeComplaintEvent } from '../types';
import { fetchComplaints, loadComplaintsCache, saveComplaintsCache } from './api';

export function useRealtimeComplaints() {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>(() => loadComplaintsCache());
  const [connected, setConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const retryDelayRef = useRef(1000);
  const unmountedRef = useRef(false);

  const applyUpdate = useCallback(
    (updater: (prev: ComplaintRecord[]) => ComplaintRecord[]) => {
      setComplaints((prev) => {
        const next = updater(prev);
        saveComplaintsCache(next);
        return next;
      });
    },
    [],
  );

  const refreshComplaints = useCallback(async () => {
    try {
      const list = await fetchComplaints();
      setComplaints(list);
    } catch {
      // Keep cached complaints if offline
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    void refreshComplaints();

    const connect = () => {
      if (unmountedRef.current) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/realtime`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) return;
        setConnected(true);
        retryDelayRef.current = 1000;
      };

      ws.onmessage = (event) => {
        if (unmountedRef.current) return;
        try {
          const msg = JSON.parse(String(event.data)) as RealtimeComplaintEvent;
          if (msg.type === 'init' && Array.isArray(msg.complaints)) {
            setComplaints(msg.complaints);
            saveComplaintsCache(msg.complaints);
          } else if (msg.type === 'complaint:created' && msg.complaint) {
            // Idempotent create handler: skip if ID already exists
            applyUpdate((prev) => {
              if (prev.some((c) => c.id === msg.complaint.id)) {
                return prev.map((c) => (c.id === msg.complaint.id ? msg.complaint : c));
              }
              return [msg.complaint, ...prev];
            });
          } else if (msg.type === 'complaint:updated' && msg.complaint) {
            applyUpdate((prev) =>
              prev.some((c) => c.id === msg.complaint.id)
                ? prev.map((c) => (c.id === msg.complaint.id ? msg.complaint : c))
                : [msg.complaint, ...prev],
            );
          } else if (msg.type === 'complaint:deleted' && msg.id) {
            applyUpdate((prev) => prev.filter((c) => c.id.toUpperCase() !== msg.id.toUpperCase()));
          }
        } catch {
          // Ignore invalid payloads
        }
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        setConnected(false);
        const delay = retryDelayRef.current;
        retryDelayRef.current = Math.min(delay * 2, 12000);
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmountedRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, [applyUpdate, refreshComplaints]);

  const upsertLocal = useCallback(
    (complaint: ComplaintRecord) => {
      applyUpdate((prev) =>
        prev.some((c) => c.id === complaint.id)
          ? prev.map((c) => (c.id === complaint.id ? complaint : c))
          : [complaint, ...prev],
      );
    },
    [applyUpdate],
  );

  const removeLocal = useCallback(
    (id: string) => {
      applyUpdate((prev) => prev.filter((c) => c.id.toUpperCase() !== id.toUpperCase()));
    },
    [applyUpdate],
  );

  return {
    complaints,
    connected,
    refreshComplaints,
    upsertLocal,
    removeLocal,
  };
}
