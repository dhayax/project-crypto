import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';

const RSIChart = ({ data = [], period = 14 }) => {
  const rsiData = useMemo(() => {
    if (data.length < period + 1) return [];
    
    const result = [];
    let gains = [];
    let losses = [];
    
    for (let i = 1; i < data.length; i++) {
      const change = (data[i].price || data[i].close) - (data[i - 1].price || data[i - 1].close);
      if (i <= period) {
        gains.push(change > 0 ? change : 0);
        losses.push(change < 0 ? Math.abs(change) : 0);
        if (i === period) {
          const avgGain = gains.reduce((a, b) => a + b, 0) / period;
          const avgLoss = losses.reduce((a, b) => a + b, 0) / period;
          const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
          const rsi = 100 - (100 / (1 + rs));
          result.push({ time: data[i].time, rsi });
        }
      } else {
        const currentGain = change > 0 ? change : 0;
        const currentLoss = change < 0 ? Math.abs(change) : 0;
        const prevRsi = result[result.length - 1];
        const avgGain = (gains[gains.length - 1] * (period - 1) + currentGain) / period;
        const avgLoss = (losses[losses.length - 1] * (period - 1) + currentLoss) / period;
        gains.push(avgGain);
        losses.push(avgLoss);
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        const rsi = 100 - (100 / (1 + rs));
        result.push({ time: data[i].time, rsi });
      }
    }
    return result;
  }, [data, period]);

  const currentRsi = rsiData[rsiData.length - 1]?.rsi || 50;
  const rsiColor = currentRsi > 70 ? 'hsl(var(--destructive))' : 
                   currentRsi < 30 ? 'hsl(var(--success))' : 'hsl(var(--primary))';

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-medium">RSI ({period})</h4>
        <span className="font-mono text-sm" style={{ color: rsiColor }}>
          {currentRsi.toFixed(2)}
        </span>
      </div>
      <div className="h-[100px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rsiData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
            <XAxis dataKey="time" hide />
            <YAxis 
              domain={[0, 100]} 
              ticks={[30, 50, 70]} 
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9 }}
              width={25}
            />
            <ReferenceLine y={70} stroke="hsl(var(--destructive))" strokeDasharray="3 3" opacity={0.5} />
            <ReferenceLine y={30} stroke="hsl(var(--success))" strokeDasharray="3 3" opacity={0.5} />
            <Line
              type="monotone"
              dataKey="rsi"
              stroke={rsiColor}
              strokeWidth={1.5}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex justify-between text-xs text-muted-foreground mt-2">
        <span>Oversold (&lt;30)</span>
        <span>Overbought (&gt;70)</span>
      </div>
    </div>
  );
};

const MACDChart = ({ data = [] }) => {
  const macdData = useMemo(() => {
    if (data.length < 26) return [];
    
    const result = [];
    const prices = data.map(d => d.price || d.close);
    
    // Calculate EMAs
    const ema12 = calculateEMAArray(prices, 12);
    const ema26 = calculateEMAArray(prices, 26);
    
    // MACD Line = EMA12 - EMA26
    const macdLine = ema12.map((val, i) => val - ema26[i]);
    
    // Signal Line = 9-period EMA of MACD
    const signalLine = calculateEMAArray(macdLine, 9);
    
    for (let i = 25; i < data.length; i++) {
      const macd = macdLine[i];
      const signal = signalLine[i];
      const histogram = macd - signal;
      result.push({
        time: data[i].time,
        macd,
        signal,
        histogram
      });
    }
    
    return result;
  }, [data]);

  const currentMACD = macdData[macdData.length - 1];
  const macdValue = currentMACD?.macd || 0;
  const macdColor = macdValue >= 0 ? 'hsl(var(--success))' : 'hsl(var(--destructive))';

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-medium">MACD (12, 26, 9)</h4>
        <span className="font-mono text-sm" style={{ color: macdColor }}>
          {macdValue.toFixed(4)}
        </span>
      </div>
      <div className="h-[100px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={macdData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
            <XAxis dataKey="time" hide />
            <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9 }} width={35} />
            <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
            <Line type="monotone" dataKey="macd" stroke="hsl(var(--primary))" strokeWidth={1.5} dot={false} />
            <Line type="monotone" dataKey="signal" stroke="hsl(var(--warning))" strokeWidth={1.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex justify-center gap-4 text-xs mt-2">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-primary rounded-full" />
          <span className="text-muted-foreground">MACD</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-warning rounded-full" />
          <span className="text-muted-foreground">Signal</span>
        </div>
      </div>
    </div>
  );
};

// Helper function
const calculateEMAArray = (prices, period) => {
  const k = 2 / (period + 1);
  const emaArray = [];
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
  
  for (let i = 0; i < prices.length; i++) {
    if (i < period) {
      emaArray.push(prices.slice(0, i + 1).reduce((a, b) => a + b, 0) / (i + 1));
    } else {
      ema = prices[i] * k + ema * (1 - k);
      emaArray.push(ema);
    }
  }
  return emaArray;
};

export { RSIChart, MACDChart };
