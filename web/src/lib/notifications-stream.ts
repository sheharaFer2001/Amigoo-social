import { API_URL, getAccessToken, refreshAccessToken } from './api';
import { NotificationItem } from './types';

interface ConnectStreamOptions {
  onNotification: (notification: NotificationItem) => void;
  signal: AbortSignal;
}

export async function connectNotificationStream({
  onNotification,
  signal,
}: ConnectStreamOptions): Promise<void> {
  let retryDelay = 1500;
  let refreshed = false;

  while (!signal.aborted) {
    try {
      let token = getAccessToken();
      if (!token) {
        token = await refreshAccessToken();
        if (!token || signal.aborted) return;
      }

      const response = await fetch(`${API_URL}/notifications/stream`, {
        method: 'GET',
        headers: {
          Accept: 'text/event-stream',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        signal,
      });

      if (response.status === 401 && !refreshed) {
        refreshed = true;
        const newToken = await refreshAccessToken();
        if (!newToken || signal.aborted) return;
        continue;
      }

      if (!response.ok || !response.body) {
        throw new Error(`SSE stream failed with status ${response.status}`);
      }

      refreshed = false;
      retryDelay = 1500;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? '';

        for (const block of blocks) {
          let eventName = 'message';
          const dataLines: string[] = [];

          for (const line of block.split(/\r?\n/)) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (eventName === 'notification' && dataLines.length > 0) {
            try {
              const payload = JSON.parse(
                dataLines.join('\n'),
              ) as NotificationItem;
              onNotification(payload);
            } catch {
              // Ignore malformed SSE payload
            }
          }
        }
      }
    } catch {
      if (signal.aborted) return;
      await new Promise((resolve) => setTimeout(resolve, retryDelay));
      retryDelay = Math.min(retryDelay * 2, 15000);
    }
  }
}
