import { useState, useEffect, useCallback } from 'react';

const INITIAL_BALANCE = 10000; // $10,000 USD

const getStorageKey = (userId) => `paper_trading_${userId}`;

export const usePaperTrading = (userId) => {
  const [portfolio, setPortfolio] = useState({
    balance: INITIAL_BALANCE,
    positions: [],
    trades: [],
    totalDeposited: INITIAL_BALANCE
  });

  // Load portfolio from localStorage
  useEffect(() => {
    if (!userId) return;
    const stored = localStorage.getItem(getStorageKey(userId));
    if (stored) {
      setPortfolio(JSON.parse(stored));
    }
  }, [userId]);

  // Save portfolio to localStorage
  const savePortfolio = useCallback((newPortfolio) => {
    if (!userId) return;
    localStorage.setItem(getStorageKey(userId), JSON.stringify(newPortfolio));
    setPortfolio(newPortfolio);
  }, [userId]);

  const executeBuy = useCallback((coinId, coinSymbol, coinName, quantity, price, predictionDirection = null) => {
    const totalCost = quantity * price;
    
    if (totalCost > portfolio.balance) {
      return { success: false, error: 'Insufficient balance' };
    }

    const trade = {
      id: Date.now().toString(),
      type: 'BUY',
      coinId,
      coinSymbol,
      coinName,
      quantity,
      price,
      total: totalCost,
      timestamp: new Date().toISOString(),
      predictionDirection
    };

    // Check if we already have a position for this coin
    const existingPositionIndex = portfolio.positions.findIndex(p => p.coinId === coinId);
    let newPositions = [...portfolio.positions];

    if (existingPositionIndex >= 0) {
      // Average the entry price
      const existing = newPositions[existingPositionIndex];
      const totalQuantity = existing.quantity + quantity;
      const avgPrice = ((existing.quantity * existing.entryPrice) + (quantity * price)) / totalQuantity;
      newPositions[existingPositionIndex] = {
        ...existing,
        quantity: totalQuantity,
        entryPrice: avgPrice,
        totalInvested: existing.totalInvested + totalCost
      };
    } else {
      newPositions.push({
        id: Date.now().toString(),
        coinId,
        coinSymbol,
        coinName,
        quantity,
        entryPrice: price,
        totalInvested: totalCost,
        openedAt: new Date().toISOString(),
        predictionDirection
      });
    }

    const newPortfolio = {
      ...portfolio,
      balance: portfolio.balance - totalCost,
      positions: newPositions,
      trades: [trade, ...portfolio.trades]
    };

    savePortfolio(newPortfolio);
    return { success: true, trade };
  }, [portfolio, savePortfolio]);

  const executeSell = useCallback((coinId, quantity, currentPrice) => {
    const positionIndex = portfolio.positions.findIndex(p => p.coinId === coinId);
    
    if (positionIndex < 0) {
      return { success: false, error: 'No position found for this coin' };
    }

    const position = portfolio.positions[positionIndex];
    
    if (quantity > position.quantity) {
      return { success: false, error: 'Insufficient quantity to sell' };
    }

    const totalValue = quantity * currentPrice;
    const costBasis = (position.totalInvested / position.quantity) * quantity;
    const realizedPnL = totalValue - costBasis;
    const pnlPercentage = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;

    const trade = {
      id: Date.now().toString(),
      type: 'SELL',
      coinId,
      coinSymbol: position.coinSymbol,
      coinName: position.coinName,
      quantity,
      price: currentPrice,
      total: totalValue,
      timestamp: new Date().toISOString(),
      realizedPnL,
      pnlPercentage,
      predictionDirection: position.predictionDirection,
      predictionCorrect: position.predictionDirection ? 
        (position.predictionDirection === 'bullish' ? realizedPnL > 0 : realizedPnL < 0) : null
    };

    let newPositions = [...portfolio.positions];
    
    if (quantity === position.quantity) {
      // Close the entire position
      newPositions.splice(positionIndex, 1);
    } else {
      // Partial sell
      const remainingQuantity = position.quantity - quantity;
      const remainingInvested = position.totalInvested - costBasis;
      newPositions[positionIndex] = {
        ...position,
        quantity: remainingQuantity,
        totalInvested: remainingInvested
      };
    }

    const newPortfolio = {
      ...portfolio,
      balance: portfolio.balance + totalValue,
      positions: newPositions,
      trades: [trade, ...portfolio.trades]
    };

    savePortfolio(newPortfolio);
    return { success: true, trade };
  }, [portfolio, savePortfolio]);

  const resetPortfolio = useCallback(() => {
    const newPortfolio = {
      balance: INITIAL_BALANCE,
      positions: [],
      trades: [],
      totalDeposited: INITIAL_BALANCE
    };
    savePortfolio(newPortfolio);
  }, [savePortfolio]);

  const calculatePortfolioValue = useCallback((currentPrices) => {
    let positionsValue = 0;
    const positionsWithPnL = portfolio.positions.map(position => {
      const currentPrice = currentPrices[position.coinId]?.usd || position.entryPrice;
      const currentValue = position.quantity * currentPrice;
      const unrealizedPnL = currentValue - position.totalInvested;
      const pnlPercentage = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;
      positionsValue += currentValue;
      
      return {
        ...position,
        currentPrice,
        currentValue,
        unrealizedPnL,
        pnlPercentage
      };
    });

    const totalValue = portfolio.balance + positionsValue;
    const totalPnL = totalValue - portfolio.totalDeposited;
    const totalPnLPercentage = (totalPnL / portfolio.totalDeposited) * 100;

    // Calculate win rate from closed trades
    const closedTrades = portfolio.trades.filter(t => t.type === 'SELL');
    const winningTrades = closedTrades.filter(t => t.realizedPnL > 0);
    const winRate = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;

    // Calculate max drawdown
    let peak = portfolio.totalDeposited;
    let maxDrawdown = 0;
    let runningValue = portfolio.totalDeposited;
    
    portfolio.trades.forEach(trade => {
      if (trade.type === 'SELL') {
        runningValue += trade.realizedPnL;
        if (runningValue > peak) peak = runningValue;
        const drawdown = ((peak - runningValue) / peak) * 100;
        if (drawdown > maxDrawdown) maxDrawdown = drawdown;
      }
    });

    return {
      balance: portfolio.balance,
      positionsValue,
      totalValue,
      totalPnL,
      totalPnLPercentage,
      positions: positionsWithPnL,
      trades: portfolio.trades,
      winRate,
      maxDrawdown,
      totalTrades: closedTrades.length
    };
  }, [portfolio]);

  return {
    portfolio,
    executeBuy,
    executeSell,
    resetPortfolio,
    calculatePortfolioValue
  };
};
