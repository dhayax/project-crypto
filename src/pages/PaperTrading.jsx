import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  TrendingUp, TrendingDown, Wallet, History, PieChart, RefreshCw,
  ArrowUpRight, ArrowDownRight, LogOut, Search, DollarSign, Target,
  Award, AlertTriangle, CheckCircle, XCircle, BarChart3, Activity,
  Percent, LineChart, Briefcase, ArrowRight, Zap, Scale, Clock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/contexts/AuthContext';
import { usePaperTrading } from '@/hooks/usePaperTrading';
import { useCryptoPrices } from '@/hooks/useCryptoData';
import { searchCoins, fetchCryptoData } from '@/services/cryptoApi';
import NewsTicker from '@/components/News/NewsTicker';
import { useLiveNews } from '@/hooks/useCryptoData';
import { useToast } from '@/hooks/use-toast';
import {
  LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart, PieChart as RechartsPieChart, Pie, Cell
} from 'recharts';

const toFiniteNumber = (value, fallback = 0) => {
  if (value === null || value === undefined) return fallback;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const formatFixed = (value, digits, fallback = '0') => {
  if (value === null || value === undefined) return fallback;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return n.toFixed(digits);
};

const formatCurrency = (value, decimals = 2) => {
  if (value === null || value === undefined) return '$0.00';
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(n);
};

const formatPercent = (value) => {
  if (value === null || value === undefined) return '0.00%';
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return '0.00%';
  const sign = n >= 0 ? '+' : '';
  return `${sign}${n.toFixed(2)}%`;
};

const CHART_COLORS = ['hsl(var(--primary))', 'hsl(var(--success))', 'hsl(var(--warning))', 'hsl(var(--destructive))', 'hsl(142 76% 36%)', 'hsl(45 93% 47%)'];

const PaperTrading = () => {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const { news } = useLiveNews();
  const { portfolio, executeBuy, executeSell, resetPortfolio, calculatePortfolioValue } = usePaperTrading(user?.id);

  const [selectedCoin, setSelectedCoin] = useState('bitcoin');
  const [selectedCoinData, setSelectedCoinData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [tradeAmount, setTradeAmount] = useState('');
  const [tradeType, setTradeType] = useState('buy');
  const [tradeDialogOpen, setTradeDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [loadingCoinData, setLoadingCoinData] = useState(false);

  const trackedCoinIds2 = useMemo(() => {
    const base = ['bitcoin', 'ethereum', 'solana', 'cardano', 'ripple'];
    const positionIds = (portfolio?.positions || []).map((p) => p?.coinId).filter(Boolean);
    return Array.from(new Set([...base, selectedCoin, ...positionIds]));
  }, [portfolio?.positions, selectedCoin]);

  const { prices } = useCryptoPrices(trackedCoinIds2);

  // Fetch coin data when selectedCoin changes
  useEffect(() => {
    const loadCoinData = async () => {
      setLoadingCoinData(true);
      try {
        const data = await fetchCryptoData(selectedCoin);
        setSelectedCoinData(data);
      } catch (err) {
        console.error('Failed to fetch coin data:', err);
      } finally {
        setLoadingCoinData(false);
      }
    };
    loadCoinData();
  }, [selectedCoin]);

  // Search coins
  useEffect(() => {
    const searchHandler = async () => {
      if (searchQuery.length >= 2) {
        const results = await searchCoins(searchQuery);
        setSearchResults(results);
      } else {
        setSearchResults([]);
      }
    };
    const timer = setTimeout(searchHandler, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const portfolioStats = useMemo(() => {
    // Use empty object fallback so UI doesn't crash while prices load.
    return calculatePortfolioValue(prices || {});
  }, [prices, calculatePortfolioValue]);

  const currentPrice =
    toFiniteNumber(prices?.[selectedCoin]?.usd, NaN) ||
    toFiniteNumber(selectedCoinData?.market_data?.current_price?.usd, 0);
  const priceChange24h =
    toFiniteNumber(prices?.[selectedCoin]?.usd_24h_change, NaN) ||
    toFiniteNumber(selectedCoinData?.market_data?.price_change_percentage_24h, 0);

  const handleSelectCoin = useCallback((coinId) => {
    setSelectedCoin(coinId);
    setSearchQuery('');
    setSearchResults([]);
  }, []);

  const handleTrade = () => {
    const amount = parseFloat(tradeAmount);
    if (!amount || amount <= 0 || isNaN(amount)) {
      toast({ title: 'Invalid amount', description: 'Please enter a valid positive number', variant: 'destructive' });
      return;
    }

    if (currentPrice <= 0) {
      toast({ title: 'Price unavailable', description: 'Cannot execute trade without valid price data', variant: 'destructive' });
      return;
    }

    // Use portfolio.balance directly from hook for most accurate balance
    const availableBalance = toFiniteNumber(portfolio.balance, 0);

    if (tradeType === 'buy') {
      // Validate amount doesn't exceed available balance
      if (amount > availableBalance + 1e-9) {
        toast({ 
          title: 'Insufficient Balance', 
          description: `You only have ${formatCurrency(availableBalance)} available. Maximum trade: ${formatCurrency(availableBalance)}`,
          variant: 'destructive' 
        });
        return;
      }

      const quantity = amount / currentPrice;
      const result = executeBuy(
        selectedCoin,
        selectedCoinData?.symbol?.toUpperCase() || selectedCoin.toUpperCase().slice(0, 3),
        selectedCoinData?.name || selectedCoin,
        quantity,
        currentPrice,
        null
      );
      if (result.success) {
        toast({ 
          title: 'Buy Order Executed', 
          description: `Bought ${formatFixed(quantity, 6, '0.000000')} ${selectedCoinData?.symbol?.toUpperCase() || selectedCoin.toUpperCase()} for ${formatCurrency(amount)}. Remaining balance: ${formatCurrency(availableBalance - amount)}` 
        });
        setTradeAmount('');
        setTradeDialogOpen(false);
      } else {
        toast({ title: 'Trade Failed', description: result.error, variant: 'destructive' });
      }
    } else {
      const position = portfolio.positions?.find(p => p.coinId === selectedCoin);
      if (!position) {
        toast({ title: 'No position', description: 'You don\'t have any holdings of this coin to sell', variant: 'destructive' });
        return;
      }
      
        const maxSellValue = toFiniteNumber(position.quantity, 0) * currentPrice;
      const actualAmount = Math.min(amount, maxSellValue);
      const quantity = actualAmount / currentPrice;
      
      if (quantity <= 0) {
        toast({ title: 'Invalid quantity', description: 'Cannot sell zero or negative quantity', variant: 'destructive' });
        return;
      }

      const result = executeSell(selectedCoin, quantity, currentPrice);
      if (result.success) {
        toast({ 
          title: 'Sell Order Executed', 
            description: `Sold ${formatFixed(quantity, 6, '0.000000')} ${position.coinSymbol} for ${formatCurrency(actualAmount)}` 
        });
        setTradeAmount('');
        setTradeDialogOpen(false);
      } else {
        toast({ title: 'Trade Failed', description: result.error, variant: 'destructive' });
      }
    }
  };

  const handleReset = () => {
    resetPortfolio();
    toast({ title: 'Portfolio Reset', description: 'Your portfolio has been reset to $10,000' });
    setResetDialogOpen(false);
  };

  // Generate equity curve data
  const equityCurve = useMemo(() => {
    if (!portfolioStats?.trades) return [];
    let runningValue = 10000;
    const curve = [{ time: 'Start', value: 10000, date: '' }];
    
    [...portfolioStats.trades].reverse().forEach((trade) => {
      if (trade.type === 'SELL' && trade.realizedPnL !== undefined) {
        runningValue += trade.realizedPnL;
        curve.push({
          time: new Date(trade.timestamp).toLocaleDateString(),
          value: runningValue,
          date: trade.timestamp
        });
      }
    });
    
    if (portfolioStats.totalValue !== runningValue) {
      curve.push({ time: 'Now', value: portfolioStats.totalValue, date: new Date().toISOString() });
    }
    
    return curve;
  }, [portfolioStats]);

  // Portfolio allocation data for pie chart
  const allocationData = useMemo(() => {
    if (!portfolioStats?.positions || portfolioStats.positions.length === 0) return [];
    
    const totalValue = toFiniteNumber(portfolioStats.totalValue, 0);
    const cash = toFiniteNumber(portfolioStats.balance, 0);
    const cashPercent = totalValue > 0 ? (cash / totalValue) * 100 : 0;
    
    const data = portfolioStats.positions.map((p, i) => ({
      name: p.coinSymbol,
      value: p.currentValue || 0,
      percent: totalValue > 0 ? ((p.currentValue || 0) / totalValue) * 100 : 0,
      color: CHART_COLORS[i % CHART_COLORS.length]
    }));
    
    if (cashPercent > 0.5) {
      data.push({
        name: 'Cash',
        value: cash,
        percent: cashPercent,
        color: 'hsl(var(--muted-foreground))'
      });
    }
    
    return data;
  }, [portfolioStats]);

  // Performance metrics
  const performanceMetrics = useMemo(() => {
    if (!portfolioStats) return null;
    
    const sellTrades = portfolioStats.trades?.filter(t => t.type === 'SELL') || [];
    const totalProfit = sellTrades.reduce((sum, t) => sum + (t.realizedPnL > 0 ? t.realizedPnL : 0), 0);
    const totalLoss = sellTrades.reduce((sum, t) => sum + (t.realizedPnL < 0 ? Math.abs(t.realizedPnL) : 0), 0);
    const profitFactor = totalLoss > 0 ? totalProfit / totalLoss : totalProfit > 0 ? Infinity : 0;
    
    const avgWin = sellTrades.filter(t => t.realizedPnL > 0).length > 0 
      ? totalProfit / sellTrades.filter(t => t.realizedPnL > 0).length 
      : 0;
    const avgLoss = sellTrades.filter(t => t.realizedPnL < 0).length > 0 
      ? totalLoss / sellTrades.filter(t => t.realizedPnL < 0).length 
      : 0;
    
    const expectancy = (portfolioStats.winRate / 100 * avgWin) - ((100 - portfolioStats.winRate) / 100 * avgLoss);
    
    return {
      totalProfit,
      totalLoss,
      profitFactor: profitFactor === Infinity ? '∞' : profitFactor.toFixed(2),
      avgWin,
      avgLoss,
      expectancy,
      bestTrade: sellTrades.length > 0 ? Math.max(...sellTrades.map(t => t.realizedPnL || 0)) : 0,
      worstTrade: sellTrades.length > 0 ? Math.min(...sellTrades.map(t => t.realizedPnL || 0)) : 0
    };
  }, [portfolioStats]);

  return (
    <div className="min-h-screen bg-background">
      {/* News Ticker */}
      <NewsTicker news={news} />

      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-xl sticky top-0 z-40">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to="/" className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-primary" />
                </div>
                <span className="font-bold text-lg">CryptoPredict</span>
              </Link>
              <nav className="hidden md:flex items-center gap-1">
                <Link to="/paper-trading">
                  <Button variant="ghost" size="sm" className="text-primary">Paper Trading</Button>
                </Link>
                <Link to="/prediction">
                  <Button variant="ghost" size="sm">Predictions</Button>
                </Link>
                <Link to="/news">
                  <Button variant="ghost" size="sm">News</Button>
                </Link>
              </nav>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground hidden sm:block">Welcome, {user?.name}</span>
              <Button variant="ghost" size="sm" onClick={logout}>
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {/* Portfolio Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
          {/* Total Portfolio Value */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="lg:col-span-2 glass-card p-5 bg-gradient-to-br from-primary/10 to-primary/5"
          >
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <Briefcase className="w-4 h-4" />
              Total Portfolio Value
            </div>
            <div className="text-3xl font-bold font-mono">{formatCurrency(portfolioStats?.totalValue ?? portfolio?.balance ?? 10000)}</div>
            {portfolioStats?.positions?.length > 0 ? (
              <div className={`text-sm flex items-center gap-1 mt-1 ${(portfolioStats?.totalPnL || 0) >= 0 ? 'text-success' : 'text-destructive'}`}>
                {(portfolioStats?.totalPnL || 0) >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                {formatCurrency(Math.abs(portfolioStats?.totalPnL || 0))} ({formatPercent(portfolioStats?.totalPnLPercentage || 0)})
              </div>
            ) : (
              <div className="text-sm text-muted-foreground mt-1">No active positions yet</div>
            )}
          </motion.div>

          {/* Available Balance */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.05 }} 
            className="glass-card p-5"
          >
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <Wallet className="w-4 h-4" />
              Available Balance
            </div>
            <div className="text-2xl font-bold font-mono text-success">{formatCurrency(portfolio?.balance ?? 10000)}</div>
            <div className="text-xs text-muted-foreground mt-1">Ready to trade</div>
          </motion.div>

          {/* Invested Value */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.1 }} 
            className="glass-card p-5"
          >
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <PieChart className="w-4 h-4" />
              Invested Value
            </div>
            <div className="text-2xl font-bold font-mono">{formatCurrency(portfolioStats?.positionsValue || 0)}</div>
            <div className="text-xs text-muted-foreground mt-1">{portfolioStats?.positions?.length || 0} active positions</div>
          </motion.div>

          {/* Win Rate */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.15 }} 
            className="glass-card p-5"
          >
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <Award className="w-4 h-4" />
              Win Rate
            </div>
            <div className={`text-2xl font-bold font-mono ${(portfolioStats?.winRate || 0) >= 50 ? 'text-success' : 'text-destructive'}`}>
              {formatFixed(portfolioStats?.winRate, 1, '0.0')}%
            </div>
            <div className="text-xs text-muted-foreground mt-1">{portfolioStats?.totalTrades || 0} closed trades</div>
          </motion.div>

          {/* Max Drawdown */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.2 }} 
            className="glass-card p-5"
          >
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <AlertTriangle className="w-4 h-4" />
              Max Drawdown
            </div>
            <div className="text-2xl font-bold font-mono text-destructive">-{formatFixed(portfolioStats?.maxDrawdown, 2, '0.00')}%</div>
            <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
              <DialogTrigger asChild>
                <button className="text-xs text-primary hover:underline flex items-center gap-1 mt-1">
                  <RefreshCw className="w-3 h-3" /> Reset
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Reset Portfolio?</DialogTitle>
                </DialogHeader>
                <p className="text-muted-foreground">This will reset your balance to $10,000 and close all positions. This action cannot be undone.</p>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setResetDialogOpen(false)}>Cancel</Button>
                  <Button variant="destructive" onClick={handleReset}>Reset Portfolio</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </motion.div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Left - Trading Panel */}
          <div className="col-span-12 lg:col-span-4 space-y-4">
            {/* Trade Widget */}
            <motion.div 
              initial={{ opacity: 0, x: -20 }} 
              animate={{ opacity: 1, x: 0 }} 
              className="glass-card p-5"
            >
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary" />
                Quick Trade
              </h3>
              
              {/* Coin Search */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search coins..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
                {searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 glass-card border border-border shadow-lg max-h-[200px] overflow-y-auto z-50">
                    {searchResults.map(coin => (
                      <button
                        key={coin.id}
                        onClick={() => handleSelectCoin(coin.id)}
                        className="w-full p-2 flex items-center gap-2 hover:bg-muted text-left text-sm"
                      >
                        {coin.thumb && <img src={coin.thumb} alt={coin.name} className="w-5 h-5 rounded-full" />}
                        <span>{coin.name}</span>
                        <span className="text-muted-foreground">{coin.symbol}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected Coin Display */}
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl mb-4 border border-border">
                <div className="flex items-center gap-3">
                  {selectedCoinData?.image?.small ? (
                    <img src={selectedCoinData.image.small} alt={selectedCoinData.name} className="w-10 h-10 rounded-full" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                      <DollarSign className="w-5 h-5 text-primary" />
                    </div>
                  )}
                  <div>
                    <div className="font-semibold">{selectedCoinData?.name || selectedCoin}</div>
                    <div className="text-sm text-muted-foreground">{selectedCoinData?.symbol?.toUpperCase() || selectedCoin.toUpperCase()}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-lg">{formatCurrency(currentPrice)}</div>
                  <div className={`text-sm font-mono ${priceChange24h >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {formatPercent(priceChange24h)}
                  </div>
                </div>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div className="p-3 rounded-lg bg-muted/30 border border-border">
                  <span className="text-xs text-muted-foreground block">Market Cap</span>
                  <span className="font-mono text-sm">
                    {(() => {
                      const mc =
                        toFiniteNumber(prices?.[selectedCoin]?.usd_market_cap, NaN) ||
                        toFiniteNumber(selectedCoinData?.market_data?.market_cap?.usd, NaN);
                      return Number.isFinite(mc) ? `$${formatFixed(mc / 1e9, 2, '0.00')}B` : 'N/A';
                    })()}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-muted/30 border border-border">
                  <span className="text-xs text-muted-foreground block">24h Volume</span>
                  <span className="font-mono text-sm">
                    {(() => {
                      const vol =
                        toFiniteNumber(prices?.[selectedCoin]?.usd_24h_vol, NaN) ||
                        toFiniteNumber(selectedCoinData?.market_data?.total_volume?.usd, NaN);
                      return Number.isFinite(vol) ? `$${formatFixed(vol / 1e9, 2, '0.00')}B` : 'N/A';
                    })()}
                  </span>
                </div>
              </div>

              {/* Trade Buttons */}
              <Dialog open={tradeDialogOpen} onOpenChange={setTradeDialogOpen}>
                <div className="grid grid-cols-2 gap-3">
                  <Button 
                    className="bg-success hover:bg-success/90 h-12 text-base font-semibold" 
                    onClick={() => { setTradeType('buy'); setTradeDialogOpen(true); }}
                  >
                    <ArrowUpRight className="w-5 h-5 mr-1" />
                    Buy
                  </Button>
                  <Button 
                    variant="destructive" 
                    className="h-12 text-base font-semibold"
                    onClick={() => { setTradeType('sell'); setTradeDialogOpen(true); }}
                  >
                    <ArrowDownRight className="w-5 h-5 mr-1" />
                    Sell
                  </Button>
                </div>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className={`flex items-center gap-2 ${tradeType === 'buy' ? 'text-success' : 'text-destructive'}`}>
                      {tradeType === 'buy' ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
                      {tradeType === 'buy' ? 'Buy' : 'Sell'} {selectedCoinData?.symbol?.toUpperCase() || selectedCoin.toUpperCase()}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 pt-4">
                    <div className="p-4 rounded-lg bg-muted/50 border border-border space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Current Price:</span>
                        <span className="font-mono font-bold">{formatCurrency(currentPrice)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Available Balance:</span>
                        <span className="font-mono font-bold text-success">{formatCurrency(portfolio.balance)}</span>
                      </div>
                      {tradeType === 'sell' && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Your Holdings:</span>
                          <span className="font-mono font-bold">
                            {formatFixed(portfolio.positions?.find(p => p.coinId === selectedCoin)?.quantity, 6, '0.000000')} {selectedCoinData?.symbol?.toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <Label className="text-base">Amount (USD)</Label>
                      <Input
                        type="number"
                        placeholder="Enter amount..."
                        value={tradeAmount}
                        onChange={(e) => setTradeAmount(e.target.value)}
                        className="mt-2 h-12 text-lg font-mono"
                      />
                      {tradeAmount && currentPrice > 0 && (
                        <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1">
                          <ArrowRight className="w-3 h-3" />
                          ≈ {formatFixed(parseFloat(tradeAmount) / currentPrice, 6, '0.000000')} {selectedCoinData?.symbol?.toUpperCase() || selectedCoin.toUpperCase()}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {[25, 50, 75, 100].map(pct => (
                        <Button
                          key={pct}
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (tradeType === 'buy') {
                              // Use portfolio.balance directly for accuracy
                              const maxAmount = toFiniteNumber(portfolio.balance, 0) * pct / 100;
                              setTradeAmount(formatFixed(maxAmount, 2, '0.00'));
                            } else {
                              const position = portfolio.positions?.find(p => p.coinId === selectedCoin);
                              if (position && currentPrice > 0) {
                                const maxSellValue = toFiniteNumber(position.quantity, 0) * currentPrice * pct / 100;
                                setTradeAmount(formatFixed(maxSellValue, 2, '0.00'));
                              }
                            }
                          }}
                          className="flex-1"
                        >
                          {pct}%
                        </Button>
                      ))}
                    </div>
                    <Button
                      onClick={handleTrade}
                      className={`w-full h-12 text-base font-semibold ${tradeType === 'buy' ? 'bg-success hover:bg-success/90' : ''}`}
                      variant={tradeType === 'sell' ? 'destructive' : 'default'}
                    >
                      {tradeType === 'buy' ? 'Confirm Buy' : 'Confirm Sell'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </motion.div>

            {/* Portfolio Allocation */}
            {allocationData.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }} 
                animate={{ opacity: 1, x: 0 }} 
                transition={{ delay: 0.1 }}
                className="glass-card p-5"
              >
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-primary" />
                  Portfolio Allocation
                </h3>
                <div className="flex items-center gap-4">
                  <div className="w-32 h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsPieChart>
                        <Pie
                          data={allocationData}
                          cx="50%"
                          cy="50%"
                          innerRadius={35}
                          outerRadius={55}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {allocationData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </RechartsPieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-2">
                    {allocationData.map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                          <span>{item.name}</span>
                        </div>
                        <span className="font-mono">{formatFixed(item.percent, 1, '0.0')}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Equity Curve */}
            {equityCurve.length > 1 && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }} 
                animate={{ opacity: 1, x: 0 }} 
                transition={{ delay: 0.15 }}
                className="glass-card p-5"
              >
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <LineChart className="w-4 h-4 text-primary" />
                  Equity Curve
                </h3>
                <div className="h-[140px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={equityCurve} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                      <defs>
                        <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="time" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => `$${formatFixed(toFiniteNumber(v, 0) / 1000, 1, '0.0')}k`}
                      />
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" fill="url(#equityGradient)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </motion.div>
            )}
          </div>

          {/* Right - Main Content */}
          <div className="col-span-12 lg:col-span-8 space-y-6">
            {/* Performance Analysis */}
            {performanceMetrics && portfolioStats?.totalTrades > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="glass-card p-5"
              >
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  Performance Analysis
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-success/10 border border-success/20">
                    <span className="text-xs text-muted-foreground block mb-1">Total Profit</span>
                    <span className="font-mono font-bold text-success text-lg">{formatCurrency(performanceMetrics.totalProfit)}</span>
                  </div>
                  <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20">
                    <span className="text-xs text-muted-foreground block mb-1">Total Loss</span>
                    <span className="font-mono font-bold text-destructive text-lg">{formatCurrency(performanceMetrics.totalLoss)}</span>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/30 border border-border">
                    <span className="text-xs text-muted-foreground block mb-1">Profit Factor</span>
                    <span className={`font-mono font-bold text-lg ${parseFloat(performanceMetrics.profitFactor) >= 1 ? 'text-success' : 'text-destructive'}`}>
                      {performanceMetrics.profitFactor}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/30 border border-border">
                    <span className="text-xs text-muted-foreground block mb-1">Expectancy</span>
                    <span className={`font-mono font-bold text-lg ${performanceMetrics.expectancy >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {formatCurrency(performanceMetrics.expectancy)}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                  <div className="p-3 rounded-lg bg-muted/20 border border-border">
                    <span className="text-xs text-muted-foreground block">Avg Win</span>
                    <span className="font-mono text-success">{formatCurrency(performanceMetrics.avgWin)}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/20 border border-border">
                    <span className="text-xs text-muted-foreground block">Avg Loss</span>
                    <span className="font-mono text-destructive">{formatCurrency(performanceMetrics.avgLoss)}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/20 border border-border">
                    <span className="text-xs text-muted-foreground block">Best Trade</span>
                    <span className="font-mono text-success">{formatCurrency(performanceMetrics.bestTrade)}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/20 border border-border">
                    <span className="text-xs text-muted-foreground block">Worst Trade</span>
                    <span className="font-mono text-destructive">{formatCurrency(performanceMetrics.worstTrade)}</span>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Positions & History Tabs */}
            <Tabs defaultValue="positions" className="w-full">
              <TabsList className="w-full grid grid-cols-2 h-12">
                <TabsTrigger value="positions" className="text-base">
                  <Briefcase className="w-4 h-4 mr-2" />
                  Open Positions
                </TabsTrigger>
                <TabsTrigger value="history" className="text-base">
                  <History className="w-4 h-4 mr-2" />
                  Trade History
                </TabsTrigger>
              </TabsList>

              <TabsContent value="positions" className="mt-4">
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  className="glass-card overflow-hidden"
                >
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          <th className="text-left p-4 text-sm font-medium text-muted-foreground">Coin</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Quantity</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Entry Price</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Current Price</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Value</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">P&L</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {portfolioStats?.positions?.map(position => (
                          <tr key={position.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                            <td className="p-4">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold">{position.coinSymbol}</span>
                                <span className="text-sm text-muted-foreground">{position.coinName}</span>
                              </div>
                            </td>
                            <td className="p-4 text-right font-mono">{formatFixed(position.quantity, 6, '0.000000')}</td>
                            <td className="p-4 text-right font-mono">{formatCurrency(position.entryPrice)}</td>
                            <td className="p-4 text-right font-mono">{formatCurrency(position.currentPrice)}</td>
                            <td className="p-4 text-right font-mono font-semibold">{formatCurrency(position.currentValue)}</td>
                            <td className="p-4 text-right">
                              <div className={`font-mono ${position.unrealizedPnL >= 0 ? 'text-success' : 'text-destructive'}`}>
                                <span className="font-semibold">{position.unrealizedPnL >= 0 ? '+' : ''}{formatCurrency(position.unrealizedPnL)}</span>
                                <span className="block text-xs">
                                  ({toFiniteNumber(position.pnlPercentage, 0) >= 0 ? '+' : ''}{formatFixed(position.pnlPercentage, 2, '0.00')}%)
                                </span>
                              </div>
                            </td>
                            <td className="p-4 text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
                                onClick={() => {
                                  handleSelectCoin(position.coinId);
                                  setTradeType('sell');
                                  setTradeAmount(formatFixed(position.currentValue, 2, '0.00'));
                                  setTradeDialogOpen(true);
                                }}
                              >
                                Sell
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {(!portfolioStats?.positions || portfolioStats.positions.length === 0) && (
                          <tr>
                            <td colSpan={7} className="p-12 text-center">
                              <Briefcase className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                              <p className="text-muted-foreground font-medium">No open positions</p>
                              <p className="text-sm text-muted-foreground mt-1">Start trading to build your portfolio!</p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              </TabsContent>

              <TabsContent value="history" className="mt-4">
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  className="glass-card overflow-hidden"
                >
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          <th className="text-left p-4 text-sm font-medium text-muted-foreground">Date</th>
                          <th className="text-left p-4 text-sm font-medium text-muted-foreground">Type</th>
                          <th className="text-left p-4 text-sm font-medium text-muted-foreground">Coin</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Quantity</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Price</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">Total</th>
                          <th className="text-right p-4 text-sm font-medium text-muted-foreground">P&L</th>
                        </tr>
                      </thead>
                      <tbody>
                        {portfolioStats?.trades?.slice(0, 20).map(trade => (
                          <tr key={trade.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                            <td className="p-4 text-sm">
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                {new Date(trade.timestamp).toLocaleString()}
                              </div>
                            </td>
                            <td className="p-4">
                              <Badge className={trade.type === 'BUY' ? 'bg-success/20 text-success border-success/30' : 'bg-destructive/20 text-destructive border-destructive/30'}>
                                {trade.type}
                              </Badge>
                            </td>
                            <td className="p-4 font-semibold">{trade.coinSymbol}</td>
                            <td className="p-4 text-right font-mono">{formatFixed(trade.quantity, 6, '0.000000')}</td>
                            <td className="p-4 text-right font-mono">{formatCurrency(trade.price)}</td>
                            <td className="p-4 text-right font-mono font-semibold">{formatCurrency(trade.total)}</td>
                            <td className="p-4 text-right">
                              {trade.realizedPnL !== undefined ? (
                                <span className={`font-mono font-semibold ${trade.realizedPnL >= 0 ? 'text-success' : 'text-destructive'}`}>
                                  {trade.realizedPnL >= 0 ? '+' : ''}{formatCurrency(trade.realizedPnL)}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {(!portfolioStats?.trades || portfolioStats.trades.length === 0) && (
                          <tr>
                            <td colSpan={7} className="p-12 text-center">
                              <History className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                              <p className="text-muted-foreground font-medium">No trade history</p>
                              <p className="text-sm text-muted-foreground mt-1">Your completed trades will appear here</p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PaperTrading;
