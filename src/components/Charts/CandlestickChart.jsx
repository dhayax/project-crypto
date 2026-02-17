import { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
  Area
} from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Eye, EyeOff, ZoomIn, ZoomOut } from 'lucide-react';

const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'];

const formatPrice = (price) => {
  if (!price || isNaN(price)) return '$0';
  if (price >= 10000) return `$${(price / 1000).toFixed(1)}k`;
  if (price >= 1000) return `$${price.toFixed(0)}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

const formatVolume = (vol) => {
  if (!vol) return '0';
  if (vol >= 1e9) return `${(vol / 1e9).toFixed(1)}B`;
  if (vol >= 1e6) return `${(vol / 1e6).toFixed(1)}M`;
  if (vol >= 1e3) return `${(vol / 1e3).toFixed(1)}K`;
  return vol.toFixed(0);
};

// Custom candlestick shape
const Candlestick = (props) => {
  const { x, y, width, height, payload } = props;
  const { open, close, high, low } = payload;
  
  if (!open || !close || !high || !low) return null;
  
  const isGreen = close >= open;
  const color = isGreen ? 'hsl(var(--success))' : 'hsl(var(--destructive))';
  
  const candleWidth = Math.max(width * 0.6, 2);
  const wickWidth = Math.max(width * 0.1, 1);
  
  const yScale = height / (high - low || 1);
  const candleTop = y + (high - Math.max(open, close)) * yScale;
  const candleBottom = y + (high - Math.min(open, close)) * yScale;
  const candleHeight = Math.max(candleBottom - candleTop, 1);
  
  const wickTop = y;
  const wickBottom = y + height;

  return (
    <g>
      {/* Wick */}
      <line
        x1={x + width / 2}
        y1={wickTop}
        x2={x + width / 2}
        y2={wickBottom}
        stroke={color}
        strokeWidth={wickWidth}
      />
      {/* Body */}
      <rect
        x={x + (width - candleWidth) / 2}
        y={candleTop}
        width={candleWidth}
        height={candleHeight}
        fill={isGreen ? color : color}
        stroke={color}
        strokeWidth={1}
      />
    </g>
  );
};

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  
  const data = payload[0]?.payload;
  if (!data) return null;

  const isGreen = data.close >= data.open;

  return (
    <div className="glass-card p-3 border border-border shadow-lg min-w-[180px]">
      <p className="text-xs text-muted-foreground mb-2 font-mono">{data.time}</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <span className="text-muted-foreground">Open:</span>
        <span className="font-mono text-right">{formatPrice(data.open)}</span>
        <span className="text-muted-foreground">High:</span>
        <span className="font-mono text-right text-success">{formatPrice(data.high)}</span>
        <span className="text-muted-foreground">Low:</span>
        <span className="font-mono text-right text-destructive">{formatPrice(data.low)}</span>
        <span className="text-muted-foreground">Close:</span>
        <span className={`font-mono text-right ${isGreen ? 'text-success' : 'text-destructive'}`}>
          {formatPrice(data.close)}
        </span>
        <span className="text-muted-foreground">Volume:</span>
        <span className="font-mono text-right">{formatVolume(data.volume)}</span>
      </div>
      {data.predicted && (
        <div className="mt-2 pt-2 border-t border-border">
          <span className="text-muted-foreground text-sm">Predicted: </span>
          <span className="font-mono text-primary">{formatPrice(data.predicted)}</span>
        </div>
      )}
    </div>
  );
};

const CandlestickChart = ({ 
  data = [], 
  loading = false, 
  timeframe = '1h',
  onTimeframeChange,
  showVolume = true,
  showPrediction = true,
  prediction = null,
  indicators = {}
}) => {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [predictionVisible, setPredictionVisible] = useState(true);

  // Generate OHLC data from price data
  const ohlcData = useMemo(() => {
    if (!data || data.length === 0) return [];
    
    return data.map((point, index) => {
      const price = point.price || point.close || 0;
      const prevPrice = index > 0 ? (data[index - 1].price || data[index - 1].close || price) : price;
      
      // Simulate OHLC from single price points
      const volatility = price * 0.005; // 0.5% volatility
      const open = prevPrice;
      const close = price;
      const high = Math.max(open, close) + Math.random() * volatility;
      const low = Math.min(open, close) - Math.random() * volatility;
      
      return {
        ...point,
        time: point.time,
        open,
        high,
        low,
        close,
        volume: point.volume || Math.random() * 1000000,
        predicted: predictionVisible ? point.predicted : null,
        ema: indicators.ema ? calculateEMA(data, index, indicators.emaPeriod || 20) : null,
        sma: indicators.sma ? calculateSMA(data, index, indicators.smaPeriod || 50) : null
      };
    });
  }, [data, indicators, predictionVisible]);

  const displayData = useMemo(() => {
    const dataLength = ohlcData.length;
    const visibleCount = Math.floor(dataLength / zoomLevel);
    return ohlcData.slice(dataLength - visibleCount);
  }, [ohlcData, zoomLevel]);

  if (loading) {
    return (
      <div className="glass-card p-6">
        <div className="flex justify-between mb-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-32" />
        </div>
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  const minPrice = Math.min(...displayData.map(d => d.low).filter(Boolean)) * 0.998;
  const maxPrice = Math.max(...displayData.map(d => d.high).filter(Boolean)) * 1.002;
  const maxVolume = Math.max(...displayData.map(d => d.volume).filter(Boolean));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-2">
          {TIMEFRAMES.map((tf) => (
            <Button
              key={tf}
              size="sm"
              variant={timeframe === tf ? 'default' : 'ghost'}
              onClick={() => onTimeframeChange?.(tf)}
              className="text-xs px-2 py-1 h-7"
            >
              {tf}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoomLevel(Math.min(zoomLevel + 0.5, 4))}
            className="h-7 w-7 p-0"
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoomLevel(Math.max(zoomLevel - 0.5, 1))}
            className="h-7 w-7 p-0"
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant={predictionVisible ? 'default' : 'outline'}
            onClick={() => setPredictionVisible(!predictionVisible)}
            className="h-7 text-xs"
          >
            {predictionVisible ? <Eye className="w-3 h-3 mr-1" /> : <EyeOff className="w-3 h-3 mr-1" />}
            Prediction
          </Button>
        </div>
      </div>

      {/* Main Chart */}
      <div className="h-[350px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={displayData} margin={{ top: 10, right: 60, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="predictionGradientCandle" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
            <XAxis
              dataKey="time"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
              tickLine={{ stroke: 'hsl(var(--border))' }}
              axisLine={{ stroke: 'hsl(var(--border))' }}
              interval="preserveStartEnd"
              minTickGap={60}
            />
            <YAxis
              yAxisId="price"
              domain={[minPrice, maxPrice]}
              orientation="right"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
              tickLine={{ stroke: 'hsl(var(--border))' }}
              axisLine={{ stroke: 'hsl(var(--border))' }}
              tickFormatter={formatPrice}
              width={60}
            />
            <Tooltip content={<CustomTooltip />} />

            {/* Candlesticks */}
            <Bar
              yAxisId="price"
              dataKey="high"
              shape={<Candlestick />}
              isAnimationActive={false}
            />

            {/* Prediction Area */}
            {predictionVisible && (
              <Area
                yAxisId="price"
                type="monotone"
                dataKey="predicted"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                strokeDasharray="5 5"
                fill="url(#predictionGradientCandle)"
                dot={false}
              />
            )}

            {/* EMA Line */}
            {indicators.ema && (
              <Area
                yAxisId="price"
                type="monotone"
                dataKey="ema"
                stroke="hsl(var(--warning))"
                strokeWidth={1.5}
                fill="none"
                dot={false}
              />
            )}

            {/* SMA Line */}
            {indicators.sma && (
              <Area
                yAxisId="price"
                type="monotone"
                dataKey="sma"
                stroke="hsl(var(--primary))"
                strokeWidth={1.5}
                fill="none"
                dot={false}
              />
            )}

            {/* Current price reference */}
            {prediction?.currentPrice && (
              <ReferenceLine
                yAxisId="price"
                y={prediction.currentPrice}
                stroke="hsl(var(--muted-foreground))"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Volume Chart */}
      {showVolume && (
        <div className="h-[80px] mt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={displayData} margin={{ top: 0, right: 60, left: 0, bottom: 0 }}>
              <XAxis dataKey="time" hide />
              <YAxis
                domain={[0, maxVolume]}
                orientation="right"
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatVolume}
                width={60}
              />
              <Bar dataKey="volume" isAnimationActive={false}>
                {displayData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.close >= entry.open ? 'hsl(var(--success) / 0.5)' : 'hsl(var(--destructive) / 0.5)'}
                  />
                ))}
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-3 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-success rounded" />
          <span className="text-muted-foreground">Bullish</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-destructive rounded" />
          <span className="text-muted-foreground">Bearish</span>
        </div>
        {predictionVisible && (
          <div className="flex items-center gap-2">
            <div className="w-4 h-0.5 bg-primary rounded" style={{ borderStyle: 'dashed' }} />
            <span className="text-muted-foreground">Predicted</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// Helper functions for indicators
const calculateEMA = (data, currentIndex, period) => {
  if (currentIndex < period - 1) return null;
  const k = 2 / (period + 1);
  let ema = data[currentIndex - period + 1]?.price || 0;
  for (let i = currentIndex - period + 2; i <= currentIndex; i++) {
    ema = (data[i]?.price || 0) * k + ema * (1 - k);
  }
  return ema;
};

const calculateSMA = (data, currentIndex, period) => {
  if (currentIndex < period - 1) return null;
  let sum = 0;
  for (let i = currentIndex - period + 1; i <= currentIndex; i++) {
    sum += data[i]?.price || 0;
  }
  return sum / period;
};

export default CandlestickChart;
