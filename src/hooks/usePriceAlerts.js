import { useState, useEffect, useCallback, useRef } from 'react';

const STORAGE_KEY = 'crypto_price_alerts';

export const usePriceAlerts = () => {
  const [alerts, setAlerts] = useState([]);
  const audioRef = useRef(null);
  const notifiedAlerts = useRef(new Set());

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setAlerts(JSON.parse(stored));
    }

    // Create audio element for notifications
    audioRef.current = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2teleVH/MIjtm13mH/jw/cqF/KJ7L2/wm7t3V+zu6JBwbG7Xz7uMfYF4iJ+2vp6Mf3V0fZCnuL6wopSKhYaJk5meo56TiIB8fYeMk5makImFg4iNk5iXkY2LiYqMj5KUk5GNioiJi42QkpKRjo2LiouNj5GSko+NjIuLjI6QkZGQjo2Mi4yNj5CRkI+OjYyMjY6PkJCQj46NjY2Njo+QkI+Ojo2NjY6Oj5CPj46OjY2Ojo6Pj4+Pjo6Ojo6Ojo6Pj4+Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6O');
  }, []);

  const saveAlerts = useCallback((newAlerts) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newAlerts));
    setAlerts(newAlerts);
  }, []);

  const addAlert = useCallback((coinId, coinSymbol, coinName, targetPrice, condition) => {
    const alert = {
      id: Date.now().toString(),
      coinId,
      coinSymbol,
      coinName,
      targetPrice,
      condition, // 'above' or 'below'
      createdAt: new Date().toISOString(),
      triggered: false
    };
    saveAlerts([...alerts, alert]);
    return alert;
  }, [alerts, saveAlerts]);

  const removeAlert = useCallback((alertId) => {
    saveAlerts(alerts.filter(a => a.id !== alertId));
    notifiedAlerts.current.delete(alertId);
  }, [alerts, saveAlerts]);

  const checkAlerts = useCallback((currentPrices) => {
    const triggeredAlerts = [];
    
    alerts.forEach(alert => {
      if (alert.triggered || notifiedAlerts.current.has(alert.id)) return;
      
      const currentPrice = currentPrices[alert.coinId]?.usd;
      if (!currentPrice) return;

      const isTriggered = alert.condition === 'above' 
        ? currentPrice >= alert.targetPrice
        : currentPrice <= alert.targetPrice;

      if (isTriggered) {
        triggeredAlerts.push({
          ...alert,
          currentPrice
        });
        notifiedAlerts.current.add(alert.id);
      }
    });

    if (triggeredAlerts.length > 0) {
      // Play notification sound
      if (audioRef.current) {
        audioRef.current.play().catch(() => {});
      }

      // Show browser notification if permitted
      if (Notification.permission === 'granted') {
        triggeredAlerts.forEach(alert => {
          new Notification(`Price Alert: ${alert.coinSymbol}`, {
            body: `${alert.coinSymbol} is now ${alert.condition === 'above' ? 'above' : 'below'} $${alert.targetPrice.toLocaleString()}. Current: $${alert.currentPrice.toLocaleString()}`,
            icon: '/favicon.ico'
          });
        });
      }

      // Mark alerts as triggered
      const updatedAlerts = alerts.map(a => 
        triggeredAlerts.find(t => t.id === a.id) ? { ...a, triggered: true } : a
      );
      saveAlerts(updatedAlerts);
    }

    return triggeredAlerts;
  }, [alerts, saveAlerts]);

  const requestNotificationPermission = useCallback(async () => {
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }, []);

  return {
    alerts,
    addAlert,
    removeAlert,
    checkAlerts,
    requestNotificationPermission
  };
};
