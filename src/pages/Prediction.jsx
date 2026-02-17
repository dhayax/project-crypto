import { motion } from 'framer-motion';
import { useState, useMemo, useCallback } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Activity,
  Target,
  BarChart3,
  AlertCircle,
  RefreshCw,
  Bell,
  BellRing,
  X,
  Info,
  Zap,
  Shield,
  Clock,
  LineChart,
  Gauge,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  Layers,
  ThermometerSun,
  DollarSign,
  Percent,
  Eye,
  TrendingUp as TrendUp,
  Crosshair,
  AlertTriangle,
  ChevronRight,
  Sparkles,
  Brain,
  Rocket,
  CircleDot
} from 'lucide-react';
import Header from '../components/Layout/Header';
import Footer from '../components/Layout/Footer';
import NewsTicker from '../components/News/NewsTicker';
import PriceChart from '../components/Charts/PriceChart';
import CoinSearch from '../components/Prediction/CoinSearch';
import { useCryptoData } from '../hooks/useCryptoData';
import { 
  generateLongTermPredictions, 
  calculateSupportResistance, 
  calculateMarketSentiment,
  calculateRiskReward,
  calculateTradingMetrics
} from '../services/predictionEngine';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/skeleton';
import { Input } from '../components/ui/input';
import { Progress } from '../components/ui/progress';
import { toast } from 'sonner';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../components/ui/accordion';

const formatPrice = (price) => {
  if (!price) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: price < 1 ? 6 : 2
  }).format(price);
};

const formatPercent = (percent) => {
  if (!percent && percent !== 0) return '0.00%';
  const sign = percent >= 0 ? '+' : '';
  return `${sign}${percent.toFixed(2)}%`;
};

const formatLargeNumber = (num) => {
  if (!num) return 'N/A';
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  return formatPrice(num);
};

// Optimized Price Alert Manager
const PriceAlertManager = ({ currentPrice, coinSymbol, coinId }) => {
  const [alerts, setAlerts] = useState(() => {
    try {
      const saved = localStorage.getItem(`priceAlerts_${coinId}`);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [newAlertPrice, setNewAlertPrice] = useState('');
  const [alertType, setAlertType] = useState('above');

  const saveAlerts = useCallback((newAlerts) => {
    setAlerts(newAlerts);
    localStorage.setItem(`priceAlerts_${coinId}`, JSON.stringify(newAlerts));
  }, [coinId]);

  const addAlert = () => {
    const price = parseFloat(newAlertPrice);
    if (!price || price <= 0) {
      toast.error('Please enter a valid price');
      return;
    }
    const newAlert = { id: Date.now(), price, type: alertType, triggered: false };
    saveAlerts([...alerts, newAlert]);
    setNewAlertPrice('');
    toast.success(`Alert set for ${coinSymbol} ${alertType === 'above' ? '↑' : '↓'} ${formatPrice(price)}`);
  };

  const removeAlert = (id) => {
    saveAlerts(alerts.filter(a => a.id !== id));
    toast.info('Alert removed');
  };

  return (
    <div className="glass-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <BellRing className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">Price Alerts</h3>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="flex gap-2 flex-1 min-w-[200px]">
          <Input
            type="number"
            placeholder="Target price..."
            value={newAlertPrice}
            onChange={(e) => setNewAlertPrice(e.target.value)}
            className="flex-1"
          />
          <select
            value={alertType}
            onChange={(e) => setAlertType(e.target.value)}
            className="px-3 py-2 rounded-lg bg-muted border border-border text-sm"
          >
            <option value="above">Above ↑</option>
            <option value="below">Below ↓</option>
          </select>
        </div>
        <Button onClick={addAlert} size="sm">
          <Bell className="h-4 w-4 mr-1" /> Set
        </Button>
      </div>
      {alerts.length > 0 ? (
        <div className="space-y-2 max-h-32 overflow-y-auto">
          {alerts.map((alert) => (
            <div key={alert.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50 border border-border text-sm">
              <div className="flex items-center gap-2">
                {alert.type === 'above' ? <ArrowUpRight className="h-3 w-3 text-success" /> : <ArrowDownRight className="h-3 w-3 text-destructive" />}
                <span className="font-mono">{formatPrice(alert.price)}</span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => removeAlert(alert.id)} className="h-6 w-6 p-0">
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-2">No alerts set</p>
      )}
    </div>
  );
};

// Compact Indicator Card
const IndicatorCard = ({ name, value, status, icon: Icon }) => {
  const statusColors = { bullish: 'text-success', bearish: 'text-destructive', neutral: 'text-muted-foreground' };
  return (
    <div className="p-4 rounded-xl bg-muted/30 border border-border">
      <div className="flex items-center gap-2 mb-2">
        {Icon && <Icon className="h-4 w-4 text-primary" />}
        <span className="text-sm text-muted-foreground">{name}</span>
      </div>
      <p className={`text-xl font-mono font-bold ${statusColors[status]}`}>{value}</p>
    </div>
  );
};

const Prediction = () => {
  const [selectedCoin, setSelectedCoin] = useState('bitcoin');
  const [timeframe, setTimeframe] = useState('1h');
  const { coins, prices, prediction, chartData, loading, error, addCoin, removeCoin, refetch, historicalData } = useCryptoData(selectedCoin, timeframe);

  const getTrendIcon = (trend) => {
    if (trend === 'bullish') return <TrendingUp className="h-5 w-5" />;
    if (trend === 'bearish') return <TrendingDown className="h-5 w-5" />;
    return <Minus className="h-5 w-5" />;
  };

  const getTrendColor = (trend) => {
    if (trend === 'bullish') return 'text-success';
    if (trend === 'bearish') return 'text-destructive';
    return 'text-muted-foreground';
  };

  const getConfidenceBadge = (confidence) => {
    const colors = {
      high: 'bg-success/10 text-success border-success/20',
      medium: 'bg-warning/10 text-warning border-warning/20',
      low: 'bg-muted text-muted-foreground border-border'
    };
    return colors[confidence] || colors.low;
  };

  const selectedCoinData = coins.find(c => c.id === selectedCoin) || { name: selectedCoin };
  const currentPrice = prices?.[selectedCoin]?.usd;

  const handleSelectCoin = useCallback((coin) => {
    addCoin(coin);
    setSelectedCoin(coin.id);
  }, [addCoin]);

  const handleRemoveCoin = useCallback((e, coinId) => {
    e.stopPropagation();
    if (coins.length > 1) {
      removeCoin(coinId);
      if (selectedCoin === coinId) {
        setSelectedCoin(coins.find(c => c.id !== coinId)?.id || 'bitcoin');
      }
    }
  }, [coins, removeCoin, selectedCoin]);

  // Memoized calculations for performance
  const longTermPredictions = useMemo(() => {
    return prediction ? generateLongTermPredictions(prediction) : null;
  }, [prediction]);

  const advancedMetrics = useMemo(() => {
    if (!prediction || !historicalData?.prices) return null;
    const priceValues = historicalData.prices.map(p => p[1]);
    return {
      supportResistance: calculateSupportResistance(priceValues),
      sentiment: calculateMarketSentiment(prediction),
      riskReward: calculateRiskReward(prediction, calculateSupportResistance(priceValues)),
      tradingMetrics: calculateTradingMetrics(priceValues)
    };
  }, [prediction, historicalData]);

  const getRSIStatus = (rsi) => rsi > 70 ? 'bearish' : rsi < 30 ? 'bullish' : 'neutral';
  const getMomentumStatus = (momentum) => momentum > 1 ? 'bullish' : momentum < -1 ? 'bearish' : 'neutral';

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <NewsTicker />
      <Header />
      
      <main className="flex-1 py-6">
        <div className="container mx-auto px-4">
          {/* Compact Header */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                <Brain className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold">AI Price Prediction</h1>
                <p className="text-sm text-muted-foreground">Real-time technical analysis & market insights</p>
              </div>
            </div>
          </motion.div>

          {/* Search, Coin Selection & Timeframe - Compact Layout */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="mb-6">
            <div className="glass-card p-4">
              <div className="flex flex-wrap gap-4 items-center justify-between">
                <div className="flex-1 min-w-[250px] max-w-md">
                  <CoinSearch onSelectCoin={handleSelectCoin} onAddCoin={addCoin} currentCoins={coins} />
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1 p-1 bg-muted rounded-lg">
                    <Button variant={timeframe === '15m' ? 'default' : 'ghost'} size="sm" onClick={() => setTimeframe('15m')}>15m</Button>
                    <Button variant={timeframe === '1h' ? 'default' : 'ghost'} size="sm" onClick={() => setTimeframe('1h')}>1h</Button>
                  </div>
                  <Button variant="outline" size="sm" onClick={refetch}><RefreshCw className="h-4 w-4" /></Button>
                </div>
              </div>
              
              {/* Coin Pills */}
              <div className="flex flex-wrap gap-2 mt-4">
                {coins.map((coin) => {
                  const coinPrice = prices?.[coin.id];
                  const change24h = coinPrice?.usd_24h_change;
                  const isSelected = selectedCoin === coin.id;
                  return (
                    <motion.button
                      key={coin.id}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setSelectedCoin(coin.id)}
                      className={`relative flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${
                        isSelected ? 'bg-primary/10 border-primary/50 shadow-md' : 'bg-card border-border hover:border-primary/30'
                      }`}
                    >
                      {coins.length > 1 && (
                        <button onClick={(e) => handleRemoveCoin(e, coin.id)} className="absolute -top-1 -right-1 p-0.5 rounded-full bg-muted hover:bg-destructive/20">
                          <X className="h-3 w-3" />
                        </button>
                      )}
                      <span className="font-bold text-sm">{coin.symbol}</span>
                      {coinPrice && (
                        <span className={`text-xs font-mono ${change24h >= 0 ? 'text-success' : 'text-destructive'}`}>
                          {formatPercent(change24h)}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2"><Skeleton className="h-80 w-full rounded-xl" /></div>
              <Skeleton className="h-80 w-full rounded-xl" />
            </div>
          ) : error ? (
            <div className="glass-card p-12 text-center">
              <AlertCircle className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-xl font-semibold mb-2">Unable to Load Data</h3>
              <p className="text-muted-foreground mb-6">Please try again.</p>
              <Button onClick={refetch}><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
            </div>
          ) : prediction ? (
            <div className="space-y-6">
              {/* Main Grid Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column - Prediction & Chart */}
                <div className="lg:col-span-2 space-y-6">
                  {/* Main Prediction Card - Compact */}
                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <div className="flex items-center gap-3">
                        <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${prediction.trend === 'bullish' ? 'bg-success/20' : prediction.trend === 'bearish' ? 'bg-destructive/20' : 'bg-muted'}`}>
                          {getTrendIcon(prediction.trend)}
                        </div>
                        <div>
                          <h2 className="text-xl font-bold capitalize">{selectedCoinData?.name || selectedCoin}</h2>
                          <p className="text-sm text-muted-foreground">{timeframe === '15m' ? '15-Min' : '1-Hour'} Prediction</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Accuracy Badge */}
                        <Badge variant="outline" className={`${prediction.accuracyScore >= 70 ? 'bg-success/10 text-success border-success/20' : prediction.accuracyScore >= 50 ? 'bg-warning/10 text-warning border-warning/20' : 'bg-muted text-muted-foreground border-border'}`}>
                          <Target className="h-3 w-3 mr-1" />{prediction.accuracyScore}% Accuracy
                        </Badge>
                        <Badge variant="outline" className={getConfidenceBadge(prediction.confidence)}>
                          <Gauge className="h-3 w-3 mr-1" />{String(prediction.confidence).toUpperCase()}
                        </Badge>
                        <Badge variant="outline" className={`${getTrendColor(prediction.trend)} bg-current/10 border-current/20`}>
                          {prediction.trend.toUpperCase()}
                        </Badge>
                      </div>
                    </div>

                    {/* Price Cards - Compact Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                      <div className="p-4 rounded-xl bg-muted/50 border border-border">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                          <Activity className="h-3 w-3" />Current
                        </div>
                        <p className="text-lg font-bold font-mono">{formatPrice(prediction.currentPrice)}</p>
                      </div>
                      <div className={`p-4 rounded-xl border ${prediction.trend === 'bullish' ? 'bg-success/10 border-success/30' : prediction.trend === 'bearish' ? 'bg-destructive/10 border-destructive/30' : 'bg-muted/50 border-border'}`}>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                          <Target className="h-3 w-3" />Predicted
                        </div>
                        <p className={`text-lg font-bold font-mono ${getTrendColor(prediction.trend)}`}>{formatPrice(prediction.predictedPrice)}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-muted/50 border border-border">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                          <Percent className="h-3 w-3" />Change
                        </div>
                        <p className={`text-lg font-bold font-mono ${getTrendColor(prediction.trend)}`}>{formatPercent(prediction.predictedChangePercent)}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-muted/50 border border-border">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                          <Zap className="h-3 w-3" />RSI
                        </div>
                        <p className={`text-lg font-bold font-mono ${prediction.indicators.rsi > 70 ? 'text-destructive' : prediction.indicators.rsi < 30 ? 'text-success' : ''}`}>
                          {prediction.indicators.rsi.toFixed(1)}
                        </p>
                      </div>
                    </div>

                    {/* Accuracy & Signal Strength */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Prediction Accuracy */}
                      <div className="p-3 rounded-lg bg-muted/30 border border-border">
                        <div className="flex justify-between items-center mb-2 text-sm">
                          <span className="font-medium flex items-center gap-1">
                            <Target className="h-3 w-3 text-primary" />Model Accuracy
                          </span>
                          <span className={`font-mono font-bold ${prediction.accuracyScore >= 70 ? 'text-success' : prediction.accuracyScore >= 50 ? 'text-warning' : 'text-muted-foreground'}`}>
                            {prediction.accuracyScore}%
                          </span>
                        </div>
                        <Progress value={prediction.accuracyScore} className="h-2" />
                        <p className="text-xs text-muted-foreground mt-1">
                          Based on indicator alignment and market conditions
                        </p>
                      </div>

                      {/* Signal Strength Bar */}
                      <div className="p-3 rounded-lg bg-muted/30 border border-border">
                        <div className="flex justify-between items-center mb-2 text-sm">
                          <span className="font-medium">Signal Distribution</span>
                          <div className="flex gap-3 text-xs">
                            <span className="text-success">● {prediction.signals.bullish.toFixed(1)} Bullish</span>
                            <span className="text-destructive">● {prediction.signals.bearish.toFixed(1)} Bearish</span>
                          </div>
                        </div>
                        <div className="h-3 bg-muted rounded-full overflow-hidden flex">
                          <div className="bg-success h-full" style={{ width: `${(prediction.signals.bullish / prediction.signals.total) * 100}%` }} />
                          <div className="bg-destructive h-full" style={{ width: `${(prediction.signals.bearish / prediction.signals.total) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  </motion.div>

                  {/* Chart */}
                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} key={`chart-${selectedCoin}-${timeframe}`}>
                    <PriceChart coinId={selectedCoin} timeframe={timeframe} chartData={chartData} prediction={prediction} loading={loading} />
                  </motion.div>

                  {/* Long-Term Predictions */}
                  {longTermPredictions && (
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-card p-5">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold flex items-center gap-2">
                          <Rocket className="h-4 w-4 text-primary" />Long-Term Outlook
                        </h3>
                        <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20 text-xs">
                          <AlertCircle className="h-3 w-3 mr-1" />Speculative
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {[
                          { label: '7 Days', data: longTermPredictions.weekly },
                          { label: '30 Days', data: longTermPredictions.monthly },
                          { label: '3 Months', data: longTermPredictions.threeMonth },
                          { label: '6 Months', data: longTermPredictions.sixMonth },
                          { label: '1 Year', data: longTermPredictions.yearly }
                        ].map((item) => (
                          <div key={item.label} className={`p-3 rounded-lg border ${item.data.change >= 0 ? 'bg-success/5 border-success/20' : 'bg-destructive/5 border-destructive/20'}`}>
                            <span className="text-xs text-muted-foreground block mb-1">{item.label}</span>
                            <p className={`text-base font-bold font-mono ${item.data.change >= 0 ? 'text-success' : 'text-destructive'}`}>
                              {formatPercent(item.data.change)}
                            </p>
                            <p className="text-xs font-mono text-muted-foreground">{formatPrice(item.data.price)}</p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </div>

                {/* Right Column - Analytics */}
                <div className="space-y-6">
                  {/* Market Sentiment */}
                  {advancedMetrics?.sentiment && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="glass-card p-5">
                      <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <ThermometerSun className="h-4 w-4 text-primary" />Market Sentiment
                      </h3>
                      <div className="flex flex-col items-center">
                        <div className="relative w-28 h-28 mb-3">
                          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                            <circle cx="50" cy="50" r="40" fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
                            <circle cx="50" cy="50" r="40" fill="none" stroke={advancedMetrics.sentiment.score >= 50 ? 'hsl(var(--success))' : 'hsl(var(--destructive))'} strokeWidth="10" strokeDasharray={`${advancedMetrics.sentiment.score * 2.51} 251`} strokeLinecap="round" />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-2xl font-bold">{advancedMetrics.sentiment.score}</span>
                          </div>
                        </div>
                        <Badge variant="outline" className={`text-${advancedMetrics.sentiment.color}`}>{advancedMetrics.sentiment.label}</Badge>
                      </div>
                    </motion.div>
                  )}

                  {/* Risk/Reward */}
                  {advancedMetrics?.riskReward && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 }} className="glass-card p-5">
                      <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <Scale className="h-4 w-4 text-primary" />Risk/Reward
                      </h3>
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-center">
                            <span className="text-xs text-muted-foreground block">Stop Loss</span>
                            <span className="font-mono font-bold text-destructive text-sm">{formatPrice(advancedMetrics.riskReward.stopLoss)}</span>
                          </div>
                          <div className="p-3 rounded-lg bg-success/10 border border-success/20 text-center">
                            <span className="text-xs text-muted-foreground block">Take Profit</span>
                            <span className="font-mono font-bold text-success text-sm">{formatPrice(advancedMetrics.riskReward.takeProfit)}</span>
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-muted/50 border border-border text-center">
                          <span className="text-xs text-muted-foreground block">R:R Ratio</span>
                          <span className="font-mono font-bold text-lg">1:{advancedMetrics.riskReward.ratio.toFixed(2)}</span>
                        </div>
                        <Badge variant="outline" className={`w-full justify-center py-1.5 ${advancedMetrics.riskReward.ratio >= 2 ? 'bg-success/10 text-success' : advancedMetrics.riskReward.ratio >= 1 ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>
                          {advancedMetrics.riskReward.recommendation}
                        </Badge>
                      </div>
                    </motion.div>
                  )}

                  {/* Support & Resistance */}
                  {advancedMetrics?.supportResistance && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="glass-card p-5">
                      <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <Layers className="h-4 w-4 text-primary" />Key Levels
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <span className="text-xs text-muted-foreground flex items-center gap-1 mb-2"><ArrowUpRight className="h-3 w-3 text-destructive" />Resistance</span>
                          {advancedMetrics.supportResistance.resistance.slice(0, 2).map((level, i) => (
                            <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-destructive/5 border border-destructive/20 mb-1">
                              <span className="font-mono text-sm">{formatPrice(level.level)}</span>
                              <span className="text-xs text-muted-foreground">{level.count}x</span>
                            </div>
                          ))}
                          {advancedMetrics.supportResistance.resistance.length === 0 && <p className="text-xs text-muted-foreground">No levels detected</p>}
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground flex items-center gap-1 mb-2"><ArrowDownRight className="h-3 w-3 text-success" />Support</span>
                          {advancedMetrics.supportResistance.support.slice(0, 2).map((level, i) => (
                            <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-success/5 border border-success/20 mb-1">
                              <span className="font-mono text-sm">{formatPrice(level.level)}</span>
                              <span className="text-xs text-muted-foreground">{level.count}x</span>
                            </div>
                          ))}
                          {advancedMetrics.supportResistance.support.length === 0 && <p className="text-xs text-muted-foreground">No levels detected</p>}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Price Alerts */}
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}>
                    <PriceAlertManager currentPrice={currentPrice} coinSymbol={selectedCoinData?.symbol || 'BTC'} coinId={selectedCoin} />
                  </motion.div>
                </div>
              </div>

              {/* 24h Trading Metrics */}
              {advancedMetrics?.tradingMetrics && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass-card p-5">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-primary" />24-Hour Trading Metrics
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
                    <div className="p-3 rounded-lg bg-muted/30 border border-border">
                      <span className="text-xs text-muted-foreground block mb-1">24h High</span>
                      <span className="font-mono font-bold text-success">{formatPrice(advancedMetrics.tradingMetrics.high24h)}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30 border border-border">
                      <span className="text-xs text-muted-foreground block mb-1">24h Low</span>
                      <span className="font-mono font-bold text-destructive">{formatPrice(advancedMetrics.tradingMetrics.low24h)}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30 border border-border">
                      <span className="text-xs text-muted-foreground block mb-1">24h Change</span>
                      <span className={`font-mono font-bold ${advancedMetrics.tradingMetrics.change24h >= 0 ? 'text-success' : 'text-destructive'}`}>
                        {formatPercent(advancedMetrics.tradingMetrics.change24h)}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30 border border-border">
                      <span className="text-xs text-muted-foreground block mb-1">Range</span>
                      <span className="font-mono font-bold">{advancedMetrics.tradingMetrics.range24h.toFixed(2)}%</span>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30 border border-border">
                      <span className="text-xs text-muted-foreground block mb-1">Avg Price</span>
                      <span className="font-mono font-bold">{formatPrice(advancedMetrics.tradingMetrics.averagePrice)}</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/20 border border-border">
                    <div className="flex justify-between items-center mb-2 text-sm">
                      <span className="text-muted-foreground">Position in 24h Range</span>
                      <span className="font-mono">{advancedMetrics.tradingMetrics.positionInRange.toFixed(1)}%</span>
                    </div>
                    <div className="h-3 bg-gradient-to-r from-destructive via-warning to-success rounded-full overflow-hidden relative">
                      <div className="absolute top-0 bottom-0 w-1 bg-foreground rounded-full transform -translate-x-1/2" style={{ left: `${advancedMetrics.tradingMetrics.positionInRange}%` }} />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Technical Indicators Grid */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="glass-card p-5">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />Technical Indicators
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                  <IndicatorCard name="RSI (14)" value={prediction.indicators.rsi.toFixed(1)} status={getRSIStatus(prediction.indicators.rsi)} icon={Zap} />
                  <IndicatorCard name="SMA 20" value={formatPrice(prediction.indicators.sma20)} status={prediction.currentPrice > prediction.indicators.sma20 ? 'bullish' : 'bearish'} icon={LineChart} />
                  <IndicatorCard name="SMA 50" value={formatPrice(prediction.indicators.sma50)} status={prediction.currentPrice > prediction.indicators.sma50 ? 'bullish' : 'bearish'} icon={LineChart} />
                  <IndicatorCard name="EMA 12" value={formatPrice(prediction.indicators.ema12)} status={prediction.currentPrice > prediction.indicators.ema12 ? 'bullish' : 'bearish'} icon={TrendUp} />
                  <IndicatorCard name="Momentum" value={formatPercent(prediction.indicators.momentum)} status={getMomentumStatus(prediction.indicators.momentum)} icon={Rocket} />
                  <IndicatorCard name="MACD" value={prediction.indicators.macd.histogram.toFixed(4)} status={prediction.indicators.macd.histogram > 0 ? 'bullish' : 'bearish'} icon={BarChart3} />
                  <IndicatorCard name="Stochastic %K" value={prediction.indicators.stochastic?.k?.toFixed(1) || '50'} status={prediction.indicators.stochastic?.k > 80 ? 'bearish' : prediction.indicators.stochastic?.k < 20 ? 'bullish' : 'neutral'} icon={Gauge} />
                  <IndicatorCard name="Bollinger BW" value={`${prediction.indicators.bollinger?.bandwidth?.toFixed(2) || '0'}%`} status="neutral" icon={Layers} />
                  <IndicatorCard name="ATR" value={`${prediction.indicators.atr?.toFixed(2) || '0'}%`} status="neutral" icon={Activity} />
                  <IndicatorCard name="Volatility" value={`${prediction.indicators.volatility.toFixed(2)}%`} status="neutral" icon={Activity} />
                </div>
              </motion.div>

              {/* FAQ Accordion */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="glass-card p-5">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Info className="h-4 w-4 text-primary" />Understanding Predictions
                </h3>
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="methodology">
                    <AccordionTrigger className="text-sm">How is the prediction calculated?</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground text-sm">
                      Our engine uses 10 weighted technical indicators: SMA (20/50), EMA (9/12), RSI, MACD with signal crossover, Bollinger Bands position, Stochastic Oscillator, ATR-based magnitude, momentum, and trend consistency analysis. Accuracy is scored by combining indicator alignment, volatility conditions, RSI clarity, and MACD signal strength.
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="confidence">
                    <AccordionTrigger className="text-sm">What does confidence level mean?</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground text-sm">
                      HIGH = Strong indicator agreement | MEDIUM = Moderate consensus | LOW = Mixed or conflicting signals
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="limitations">
                    <AccordionTrigger className="text-sm">What are the limitations?</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground text-sm">
                      Technical analysis cannot predict news events, regulations, or market manipulation. Crypto markets are highly volatile. This is for educational purposes only.
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </motion.div>

              {/* Disclaimer */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="flex items-start gap-3 p-4 rounded-xl bg-warning/5 border border-warning/20">
                <Shield className="h-5 w-5 text-warning flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-warning text-sm mb-1">Disclaimer</h4>
                  <p className="text-muted-foreground text-xs">
                    All predictions are AI-assisted for educational purposes only. Not financial advice. Crypto investments carry significant risk. Always do your own research.
                  </p>
                </div>
              </motion.div>
            </div>
          ) : null}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Prediction;
