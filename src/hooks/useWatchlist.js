import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'crypto_watchlist';

const DEFAULT_WATCHLIST = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin' },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum' },
  { id: 'solana', symbol: 'SOL', name: 'Solana' }
];

export const useWatchlist = () => {
  const [watchlist, setWatchlist] = useState([]);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setWatchlist(JSON.parse(stored));
    } else {
      setWatchlist(DEFAULT_WATCHLIST);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_WATCHLIST));
    }
  }, []);

  const addToWatchlist = useCallback((coin) => {
    setWatchlist(prev => {
      if (prev.find(c => c.id === coin.id)) return prev;
      const newList = [...prev, coin];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newList));
      return newList;
    });
  }, []);

  const removeFromWatchlist = useCallback((coinId) => {
    setWatchlist(prev => {
      const newList = prev.filter(c => c.id !== coinId);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newList));
      return newList;
    });
  }, []);

  const isInWatchlist = useCallback((coinId) => {
    return watchlist.some(c => c.id === coinId);
  }, [watchlist]);

  return {
    watchlist,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist
  };
};
