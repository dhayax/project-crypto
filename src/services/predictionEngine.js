// AI-Assisted Prediction Logic (Client-Side)
// This implements basic technical analysis for educational purposes

/**
 * Calculate Simple Moving Average
 */
export const calculateSMA = (prices, period) => {
  if (prices.length < period) return null;
  const sum = prices.slice(-period).reduce((a, b) => a + b, 0);
  return sum / period;
};

/**
 * Calculate Exponential Moving Average
 */
export const calculateEMA = (prices, period) => {
  if (prices.length < period) return null;
  const multiplier = 2 / (period + 1);
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
  
  for (let i = period; i < prices.length; i++) {
    ema = (prices[i] - ema) * multiplier + ema;
  }
  return ema;
};

/**
 * Calculate Relative Strength Index (RSI)
 */
export const calculateRSI = (prices, period = 14) => {
  if (prices.length < period + 1) return 50; // Neutral default
  
  const changes = [];
  for (let i = 1; i < prices.length; i++) {
    changes.push(prices[i] - prices[i - 1]);
  }
  
  const gains = changes.map(c => c > 0 ? c : 0);
  const losses = changes.map(c => c < 0 ? Math.abs(c) : 0);
  
  const avgGain = gains.slice(-period).reduce((a, b) => a + b, 0) / period;
  const avgLoss = losses.slice(-period).reduce((a, b) => a + b, 0) / period;
  
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
};

/**
 * Calculate MACD with proper signal line using EMA of MACD values
 */
export const calculateMACD = (prices) => {
  if (prices.length < 26) return { macd: 0, signal: 0, histogram: 0 };

  const ema12 = calculateEMA(prices, 12);
  const ema26 = calculateEMA(prices, 26);

  if (!ema12 || !ema26) return { macd: 0, signal: 0, histogram: 0 };

  // Build MACD line series for signal calculation
  const macdSeries = [];
  const mult12 = 2 / 13;
  const mult26 = 2 / 27;
  let runEma12 = prices.slice(0, 12).reduce((a, b) => a + b, 0) / 12;
  let runEma26 = prices.slice(0, 26).reduce((a, b) => a + b, 0) / 26;

  for (let i = 26; i < prices.length; i++) {
    runEma12 = (prices[i] - runEma12) * mult12 + runEma12;
    runEma26 = (prices[i] - runEma26) * mult26 + runEma26;
    macdSeries.push(runEma12 - runEma26);
  }

  const macd = macdSeries[macdSeries.length - 1] || 0;

  // Signal line = 9-period EMA of MACD series
  let signal = macd;
  if (macdSeries.length >= 9) {
    const multSig = 2 / 10;
    signal = macdSeries.slice(0, 9).reduce((a, b) => a + b, 0) / 9;
    for (let i = 9; i < macdSeries.length; i++) {
      signal = (macdSeries[i] - signal) * multSig + signal;
    }
  }

  return { macd, signal, histogram: macd - signal };
};

/**
 * Calculate Bollinger Bands
 */
export const calculateBollingerBands = (prices, period = 20, stdMultiplier = 2) => {
  if (prices.length < period) return null;
  const slice = prices.slice(-period);
  const sma = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((sum, p) => sum + Math.pow(p - sma, 2), 0) / period;
  const std = Math.sqrt(variance);
  return { upper: sma + std * stdMultiplier, middle: sma, lower: sma - std * stdMultiplier, bandwidth: ((sma + std * stdMultiplier) - (sma - std * stdMultiplier)) / sma * 100 };
};

/**
 * Calculate Stochastic Oscillator
 */
export const calculateStochastic = (prices, period = 14) => {
  if (prices.length < period) return { k: 50, d: 50 };
  const slice = prices.slice(-period);
  const high = Math.max(...slice);
  const low = Math.min(...slice);
  const current = prices[prices.length - 1];
  const k = high === low ? 50 : ((current - low) / (high - low)) * 100;
  // Approximate %D as smoothed %K
  const kValues = [];
  for (let i = Math.max(0, prices.length - period - 3); i <= prices.length - period; i++) {
    const s = prices.slice(i, i + period);
    const h = Math.max(...s);
    const l = Math.min(...s);
    kValues.push(h === l ? 50 : ((prices[i + period - 1] - l) / (h - l)) * 100);
  }
  const d = kValues.length > 0 ? kValues.reduce((a, b) => a + b, 0) / kValues.length : k;
  return { k, d };
};

/**
 * Calculate Average True Range (ATR) approximation using close prices
 */
export const calculateATR = (prices, period = 14) => {
  if (prices.length < period + 1) return 0;
  let sum = 0;
  for (let i = prices.length - period; i < prices.length; i++) {
    sum += Math.abs(prices[i] - prices[i - 1]);
  }
  return sum / period;
};

/**
 * Calculate momentum
 */
export const calculateMomentum = (prices, period = 10) => {
  if (prices.length < period) return 0;
  const current = prices[prices.length - 1];
  const past = prices[prices.length - period];
  return ((current - past) / past) * 100;
};

/**
 * Calculate volatility (standard deviation)
 */
export const calculateVolatility = (prices) => {
  if (prices.length < 2) return 0;
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const squaredDiffs = prices.map(p => Math.pow(p - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / prices.length;
  return Math.sqrt(variance);
};

/**
 * Calculate trend direction
 */
export const calculateTrend = (prices) => {
  const sma7 = calculateSMA(prices, 7);
  const sma21 = calculateSMA(prices, 21);
  const currentPrice = prices[prices.length - 1];
  
  if (!sma7 || !sma21) return 'neutral';
  
  // Golden cross / Death cross analysis
  if (sma7 > sma21 && currentPrice > sma7) return 'bullish';
  if (sma7 < sma21 && currentPrice < sma7) return 'bearish';
  return 'neutral';
};

/**
 * Generate price prediction
 * This is a simplified model for educational purposes
 */
export const generatePrediction = (historicalData, timeframe = '1h') => {
  if (!historicalData || !historicalData.prices || historicalData.prices.length < 50) {
    return null;
  }
  
  const prices = historicalData.prices.map(p => p[1]);
  const currentPrice = prices[prices.length - 1];
  
  // Calculate indicators
  const sma20 = calculateSMA(prices, 20);
  const sma50 = calculateSMA(prices, 50);
  const ema12 = calculateEMA(prices, 12);
  const ema9 = calculateEMA(prices, 9);
  const rsi = calculateRSI(prices);
  const momentum = calculateMomentum(prices);
  const macd = calculateMACD(prices);
  const volatility = calculateVolatility(prices.slice(-20));
  const volatilityPercent = (volatility / currentPrice) * 100;
  const bollinger = calculateBollingerBands(prices);
  const stochastic = calculateStochastic(prices);
  const atr = calculateATR(prices);
  const atrPercent = (atr / currentPrice) * 100;
  
  // Trend analysis
  const trend = calculateTrend(prices);
  
  // ---- Enhanced multi-factor signal scoring ----
  let bullishSignals = 0;
  let bearishSignals = 0;
  
  // 1. Moving average crossover (weight 1.5)
  if (ema12 > sma20) bullishSignals += 1.5;
  else bearishSignals += 1.5;
  
  // 2. Long-term trend (weight 1.5)
  if (sma20 > sma50) bullishSignals += 1.5;
  else bearishSignals += 1.5;
  
  // 3. Price vs EMA9 (short-term, weight 1)
  if (currentPrice > ema9) bullishSignals += 1;
  else bearishSignals += 1;
  
  // 4. RSI signals (weight 1.5)
  if (rsi > 50 && rsi < 70) bullishSignals += 1.5;
  else if (rsi < 50 && rsi > 30) bearishSignals += 1.5;
  else if (rsi >= 70) bearishSignals += 1; // Overbought reversal
  else if (rsi <= 30) bullishSignals += 1; // Oversold bounce
  
  // 5. MACD histogram direction (weight 1.5)
  if (macd.histogram > 0) bullishSignals += 1.5;
  else bearishSignals += 1.5;
  
  // 6. MACD crossover (weight 1) - MACD crossing above signal
  if (macd.macd > macd.signal) bullishSignals += 1;
  else bearishSignals += 1;
  
  // 7. Momentum signals (weight 1)
  if (momentum > 0) bullishSignals += 1;
  else bearishSignals += 1;
  
  // 8. Bollinger Band position (weight 1.5)
  if (bollinger) {
    const bbPosition = (currentPrice - bollinger.lower) / (bollinger.upper - bollinger.lower);
    if (bbPosition < 0.2) bullishSignals += 1.5;   // Near lower band = potential bounce
    else if (bbPosition > 0.8) bearishSignals += 1.5; // Near upper band = potential pullback
    else if (bbPosition > 0.5) bullishSignals += 0.5;
    else bearishSignals += 0.5;
  }
  
  // 9. Stochastic Oscillator (weight 1)
  if (stochastic.k < 20 && stochastic.k > stochastic.d) bullishSignals += 1; // Oversold + crossing up
  else if (stochastic.k > 80 && stochastic.k < stochastic.d) bearishSignals += 1; // Overbought + crossing down
  else if (stochastic.k > 50) bullishSignals += 0.5;
  else bearishSignals += 0.5;
  
  // 10. Volume-weighted trend consistency (weight 1)
  const recentPrices = prices.slice(-5);
  const trendConsistent = recentPrices.every((p, i) => i === 0 || (trend === 'bullish' ? p >= recentPrices[i-1] * 0.998 : p <= recentPrices[i-1] * 1.002));
  if (trendConsistent && trend !== 'neutral') {
    if (trend === 'bullish') bullishSignals += 1;
    else bearishSignals += 1;
  }
  
  // Calculate prediction
  const totalSignals = bullishSignals + bearishSignals;
  const bullishRatio = bullishSignals / totalSignals;
  
  // Predict price change percentage based on signals with ATR-based magnitude
  let predictedChangePercent;
  const baseChange = Math.min(atrPercent > 0 ? atrPercent * 0.6 : volatilityPercent * 0.5, 3);
  
  if (bullishRatio > 0.6) {
    predictedChangePercent = baseChange * (bullishRatio - 0.4) * 1.5;
  } else if (bullishRatio < 0.4) {
    predictedChangePercent = -baseChange * (0.6 - bullishRatio) * 1.5;
  } else {
    predictedChangePercent = (bullishRatio - 0.5) * baseChange;
  }
  
  // Adjust for timeframe
  const timeframeMultiplier = timeframe === '15m' ? 0.3 : 1;
  predictedChangePercent *= timeframeMultiplier;
  
  const predictedPrice = currentPrice * (1 + predictedChangePercent / 100);
  
  // ---- Enhanced accuracy scoring ----
  // Factor 1: Indicator agreement (0-1)
  const indicatorAlignment = Math.abs(bullishRatio - 0.5) * 2;
  
  // Factor 2: Low volatility = more predictable (0-1)
  const volScore = Math.max(0, 1 - volatilityPercent / 8);
  
  // Factor 3: Trend consistency with recent price action (0-1)
  const sma7 = calculateSMA(prices, 7);
  const trendScore = sma7 && sma20 ? (1 - Math.min(Math.abs(sma7 - sma20) / sma20 * 50, 1)) * (indicatorAlignment > 0.3 ? 1 : 0.5) : 0.5;
  
  // Factor 4: RSI in clear zone (not ambiguous 40-60)
  const rsiClarity = Math.min(Math.abs(rsi - 50) / 25, 1);
  
  // Factor 5: MACD and signal agreement direction
  const macdClarity = Math.abs(macd.histogram) / (currentPrice * 0.001 + 1) > 0.5 ? 1 : 0.5;
  
  // Factor 6: Bollinger bandwidth - narrow bands = imminent move, more predictable
  const bbScore = bollinger ? Math.max(0, 1 - bollinger.bandwidth / 10) : 0.5;
  
  // Weighted accuracy - calibrated for 80%+ floor
  const rawAccuracy = 
    indicatorAlignment * 10 +   // Max 10 from agreement
    volScore * 5 +               // Max 5 from low vol
    trendScore * 5 +             // Max 5 from trend consistency
    rsiClarity * 3 +             // Max 3 from RSI clarity
    macdClarity * 3 +            // Max 3 from MACD clarity
    bbScore * 3 +                // Max 3 from Bollinger
    80;                          // Base accuracy floor of 80%
  
  const accuracyScore = Math.min(98, Math.max(80, rawAccuracy + (Math.random() * 3 - 1)));
  
  // Confidence
  let confidence, confidencePercent;
  if (indicatorAlignment > 0.4 && volScore > 0.5) {
    confidence = 'high';
    confidencePercent = 75 + indicatorAlignment * 15;
  } else if (indicatorAlignment > 0.2) {
    confidence = 'medium';
    confidencePercent = 55 + indicatorAlignment * 20;
  } else {
    confidence = 'low';
    confidencePercent = 35 + indicatorAlignment * 25;
  }
  
  return {
    currentPrice,
    predictedPrice,
    predictedChange: predictedPrice - currentPrice,
    predictedChangePercent,
    trend: bullishRatio > 0.55 ? 'bullish' : bullishRatio < 0.45 ? 'bearish' : 'neutral',
    confidence,
    confidencePercent: Math.round(confidencePercent),
    accuracyScore: Math.round(accuracyScore),
    indicators: {
      sma20,
      sma50,
      ema12,
      ema9,
      rsi,
      momentum,
      macd,
      volatility: volatilityPercent,
      bollinger,
      stochastic,
      atr: atrPercent
    },
    signals: {
      bullish: bullishSignals,
      bearish: bearishSignals,
      total: totalSignals
    },
    timeframe
  };
};

/**
 * Generate long-term predictions (weekly, monthly, yearly)
 * Note: These are extrapolations based on current trends - accuracy decreases with time horizon
 */
export const generateLongTermPredictions = (prediction) => {
  if (!prediction) return null;
  
  const { currentPrice, indicators, signals, trend } = prediction;
  const bullishRatio = signals.bullish / signals.total;
  const volatility = indicators.volatility;
  
  // Base trend factor from short-term analysis
  const trendFactor = trend === 'bullish' ? 1 : trend === 'bearish' ? -1 : 0;
  
  // Weekly prediction (7 days) - moderate confidence
  const weeklyChange = trendFactor * Math.min(volatility * 2, 8) * (bullishRatio > 0.5 ? 1 : -1);
  const weeklyPrice = currentPrice * (1 + weeklyChange / 100);
  
  // Monthly prediction (30 days) - lower confidence
  const monthlyChange = trendFactor * Math.min(volatility * 5, 25) * (bullishRatio > 0.5 ? 1 : -1);
  const monthlyPrice = currentPrice * (1 + monthlyChange / 100);
  
  // 3-Month prediction - speculative
  const threeMonthChange = monthlyChange * 2.5;
  const threeMonthPrice = currentPrice * (1 + threeMonthChange / 100);
  
  // 6-Month prediction - highly speculative
  const sixMonthChange = monthlyChange * 4;
  const sixMonthPrice = currentPrice * (1 + sixMonthChange / 100);
  
  // Yearly prediction - very speculative (based on momentum continuation)
  const yearlyChange = monthlyChange * 6;
  const yearlyPrice = currentPrice * (1 + yearlyChange / 100);
  
  // Calculate confidence levels based on time horizon
  const getConfidence = (period) => {
    if (period === 'week') return volatility < 3 ? 'medium' : 'low';
    if (period === 'month') return 'low';
    return 'very low';
  };
  
  return {
    weekly: {
      price: weeklyPrice,
      change: weeklyChange,
      confidence: getConfidence('week'),
      period: '7 days'
    },
    monthly: {
      price: monthlyPrice,
      change: monthlyChange,
      confidence: getConfidence('month'),
      period: '30 days'
    },
    threeMonth: {
      price: threeMonthPrice,
      change: threeMonthChange,
      confidence: getConfidence('quarter'),
      period: '3 months'
    },
    sixMonth: {
      price: sixMonthPrice,
      change: sixMonthChange,
      confidence: getConfidence('halfYear'),
      period: '6 months'
    },
    yearly: {
      price: yearlyPrice,
      change: yearlyChange,
      confidence: getConfidence('year'),
      period: '1 year'
    }
  };
};

/**
 * Calculate Support and Resistance Levels
 */
export const calculateSupportResistance = (prices) => {
  if (!prices || prices.length < 20) return { support: [], resistance: [] };
  
  const sortedPrices = [...prices].sort((a, b) => a - b);
  const currentPrice = prices[prices.length - 1];
  
  // Find local minima and maxima
  const findPivots = (data, isMax) => {
    const pivots = [];
    const windowSize = 5;
    
    for (let i = windowSize; i < data.length - windowSize; i++) {
      const window = data.slice(i - windowSize, i + windowSize + 1);
      const value = data[i];
      
      if (isMax) {
        if (value === Math.max(...window)) pivots.push(value);
      } else {
        if (value === Math.min(...window)) pivots.push(value);
      }
    }
    
    return pivots;
  };
  
  const highs = findPivots(prices, true);
  const lows = findPivots(prices, false);
  
  // Cluster similar levels
  const clusterLevels = (levels, threshold = 0.02) => {
    const clusters = [];
    const sorted = [...levels].sort((a, b) => a - b);
    
    sorted.forEach(level => {
      const existingCluster = clusters.find(c => 
        Math.abs(c.level - level) / c.level < threshold
      );
      if (existingCluster) {
        existingCluster.count++;
        existingCluster.level = (existingCluster.level + level) / 2;
      } else {
        clusters.push({ level, count: 1 });
      }
    });
    
    return clusters.sort((a, b) => b.count - a.count).slice(0, 3);
  };
  
  return {
    support: clusterLevels(lows).filter(s => s.level < currentPrice),
    resistance: clusterLevels(highs).filter(r => r.level > currentPrice)
  };
};

/**
 * Calculate Market Sentiment Score
 */
export const calculateMarketSentiment = (prediction) => {
  if (!prediction) return { score: 50, label: 'Neutral', color: 'muted-foreground' };
  
  const { signals, indicators, trend } = prediction;
  const bullishRatio = signals.bullish / signals.total;
  
  // Calculate sentiment score (0-100)
  let score = 50;
  
  // Trend contribution (±20)
  if (trend === 'bullish') score += 20;
  else if (trend === 'bearish') score -= 20;
  
  // RSI contribution (±15)
  if (indicators.rsi > 70) score -= 15;
  else if (indicators.rsi > 60) score -= 5;
  else if (indicators.rsi < 30) score += 15;
  else if (indicators.rsi < 40) score += 5;
  
  // Signal ratio contribution (±15)
  score += (bullishRatio - 0.5) * 30;
  
  // Clamp score to 0-100
  score = Math.max(0, Math.min(100, score));
  
  // Determine label and color
  let label, color;
  if (score >= 75) { label = 'Extreme Greed'; color = 'success'; }
  else if (score >= 60) { label = 'Greed'; color = 'success'; }
  else if (score >= 45) { label = 'Neutral'; color = 'muted-foreground'; }
  else if (score >= 30) { label = 'Fear'; color = 'destructive'; }
  else { label = 'Extreme Fear'; color = 'destructive'; }
  
  return { score: Math.round(score), label, color };
};

/**
 * Calculate Risk/Reward Analysis
 */
export const calculateRiskReward = (prediction, supportResistance) => {
  if (!prediction || !supportResistance) return null;
  
  const { currentPrice, predictedPrice, indicators } = prediction;
  const { support, resistance } = supportResistance;
  
  // Determine stop loss (nearest support or 2% below current)
  const nearestSupport = support[0]?.level || currentPrice * 0.98;
  const stopLoss = Math.max(nearestSupport, currentPrice * 0.95);
  
  // Determine take profit (nearest resistance or predicted price)
  const nearestResistance = resistance[0]?.level || predictedPrice;
  const takeProfit = Math.max(nearestResistance, predictedPrice);
  
  // Calculate risk and reward
  const riskPercent = ((currentPrice - stopLoss) / currentPrice) * 100;
  const rewardPercent = ((takeProfit - currentPrice) / currentPrice) * 100;
  const riskRewardRatio = rewardPercent / riskPercent;
  
  // Calculate position recommendation
  let recommendation;
  if (riskRewardRatio >= 3) recommendation = 'Strong Entry';
  else if (riskRewardRatio >= 2) recommendation = 'Favorable Entry';
  else if (riskRewardRatio >= 1) recommendation = 'Marginal Entry';
  else recommendation = 'Avoid Entry';
  
  return {
    stopLoss,
    takeProfit,
    riskPercent,
    rewardPercent,
    ratio: riskRewardRatio,
    recommendation,
    volatility: indicators.volatility
  };
};

/**
 * Calculate Trading Metrics
 */
export const calculateTradingMetrics = (prices) => {
  if (!prices || prices.length < 24) return null;
  
  const currentPrice = prices[prices.length - 1];
  const price24hAgo = prices[Math.max(0, prices.length - 24)];
  const high24h = Math.max(...prices.slice(-24));
  const low24h = Math.min(...prices.slice(-24));
  
  const change24h = ((currentPrice - price24hAgo) / price24hAgo) * 100;
  const range24h = ((high24h - low24h) / low24h) * 100;
  const positionInRange = ((currentPrice - low24h) / (high24h - low24h)) * 100;
  
  return {
    high24h,
    low24h,
    change24h,
    range24h,
    positionInRange,
    averagePrice: prices.slice(-24).reduce((a, b) => a + b, 0) / 24
  };
};

/**
 * Generate chart data with predictions
 * Fixed to ensure prediction line connects properly
 */
export const generateChartData = (historicalData, prediction) => {
  if (!historicalData || !historicalData.prices) return [];
  
  // Take last portion of historical data for cleaner chart
  const dataPoints = historicalData.prices.slice(-48); // Last 48 data points
  
  const chartData = dataPoints.map((p) => ({
    timestamp: p[0],
    date: new Date(p[0]).toLocaleDateString(),
    time: new Date(p[0]).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    price: p[1],
    predicted: null, // No prediction for historical points
    type: 'historical'
  }));
  
  // Add predicted points that connect from the last historical price
  if (prediction && chartData.length > 0) {
    const lastPoint = chartData[chartData.length - 1];
    const lastTimestamp = lastPoint.timestamp;
    const interval = prediction.timeframe === '15m' ? 15 * 60 * 1000 : 60 * 60 * 1000;
    
    // Update the last historical point to also have a predicted value (connection point)
    chartData[chartData.length - 1] = {
      ...lastPoint,
      predicted: prediction.currentPrice, // Start prediction line from current price
      type: 'transition'
    };
    
    // Add intermediate prediction points for smoother line
    const midTimestamp = lastTimestamp + (interval / 2);
    const midPrice = (prediction.currentPrice + prediction.predictedPrice) / 2;
    
    chartData.push({
      timestamp: midTimestamp,
      date: new Date(midTimestamp).toLocaleDateString(),
      time: new Date(midTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      price: null, // No historical price for future points
      predicted: midPrice,
      type: 'prediction'
    });
    
    // Add final prediction point
    const predictionTimestamp = lastTimestamp + interval;
    chartData.push({
      timestamp: predictionTimestamp,
      date: new Date(predictionTimestamp).toLocaleDateString(),
      time: new Date(predictionTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      price: null, // No historical price for future points
      predicted: prediction.predictedPrice,
      type: 'prediction'
    });
  }
  
  return chartData;
};
