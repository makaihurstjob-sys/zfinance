import React, { memo, useMemo, useState } from "react";
import { PanResponder, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop, Line, Circle } from "react-native-svg";

import { theme } from "@/constants/theme";
import { buildPath, type Point } from "@/lib/chart";

type Props = {
  data: Point[];
  width: number;
  height: number;
  strokeColor?: string;
  fillFrom?: string;
  fillTo?: string;
  positiveColor?: string;
  negativeColor?: string;
  showZero?: boolean;
  showEndDot?: boolean;
  strokeWidth?: number;
  interactive?: boolean;
  yLabelFormatter?: (value: number) => string;
  xLabelFormatter?: (value: number, span: number) => string;
};

function defaultYLabel(value: number): string {
  const abs = Math.abs(value);
  const body =
    abs >= 1_000_000
      ? `$${(abs / 1_000_000).toFixed(2)}M`
      : abs >= 1000
        ? `$${(abs / 1000).toFixed(2)}K`
        : `$${abs.toFixed(2)}`;
  return value < 0 ? `-${body}` : body;
}

function defaultXLabel(value: number, span: number): string {
  const date = new Date(value);
  const day = 86400000;
  if (span <= day * 2) {
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  if (span <= day * 370) {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function nearestPointIndex(points: { x: number }[], x: number): number {
  if (points.length === 0) return -1;
  let nearest = 0;
  let best = Math.abs(points[0].x - x);
  for (let i = 1; i < points.length; i += 1) {
    const distance = Math.abs(points[i].x - x);
    if (distance < best) {
      best = distance;
      nearest = i;
    }
  }
  return nearest;
}

export const AreaChart = memo(function AreaChart({
  data,
  width,
  height,
  strokeColor,
  fillFrom,
  fillTo,
  positiveColor = theme.positive,
  negativeColor = theme.negative,
  showZero = true,
  showEndDot = true,
  strokeWidth = 2,
  interactive = false,
  yLabelFormatter = defaultYLabel,
  xLabelFormatter = defaultXLabel,
}: Props) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const built = useMemo(() => buildPath(data, width, height, 8), [data, width, height]);
  const span = useMemo(() => {
    if (data.length < 2) return 0;
    return Math.max(...data.map((point) => point.x)) - Math.min(...data.map((point) => point.x));
  }, [data]);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
      onStartShouldSetPanResponder: () => interactive && built.pts.length > 0,
      onMoveShouldSetPanResponder: () => interactive && built.pts.length > 0,
      onPanResponderGrant: (event) => {
        const idx = nearestPointIndex(built.pts, event.nativeEvent.locationX);
        if (idx >= 0) setActiveIdx(idx);
      },
      onPanResponderMove: (event) => {
        const idx = nearestPointIndex(built.pts, event.nativeEvent.locationX);
        if (idx >= 0) setActiveIdx(idx);
      },
      onPanResponderRelease: () => setActiveIdx(null),
      onPanResponderTerminate: () => setActiveIdx(null),
      }),
    [built.pts, interactive]
  );

  if (data.length === 0) {
    return <View style={{ width, height }} />;
  }
  const last = data[data.length - 1].y;
  const stroke = strokeColor ?? (last >= 0 ? positiveColor : negativeColor);
  const fFrom = fillFrom ?? `${stroke}55`;
  const fTo = fillTo ?? `${stroke}00`;
  const gradId = `g-${Math.abs(stroke.charCodeAt(1) || 1)}-${Math.round(width)}`;
  const endPt = built.pts[built.pts.length - 1];
  const activePt = activeIdx === null ? null : built.pts[activeIdx];
  const chipWidth = 112;
  const chipLeft = activePt ? Math.max(4, Math.min(width - chipWidth - 4, activePt.x - chipWidth / 2)) : 0;
  const chipTop = activePt ? Math.max(4, activePt.y - 52) : 0;

  return (
    <View style={{ width, height }} {...(interactive ? panResponder.panHandlers : {})}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={fFrom} />
            <Stop offset="1" stopColor={fTo} />
          </LinearGradient>
        </Defs>
        {showZero && built.zeroY !== null && (
          <Line
            x1={4}
            x2={width - 4}
            y1={built.zeroY}
            y2={built.zeroY}
            stroke={theme.borderStrong}
            strokeWidth={1}
            strokeDasharray="3 4"
          />
        )}
        <Path d={built.area} fill={`url(#${gradId})`} />
        <Path d={built.line} stroke={stroke} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {showEndDot && endPt && !activePt && (
          <>
            <Circle cx={endPt.x} cy={endPt.y} r={6} fill={stroke} opacity={0.2} />
            <Circle cx={endPt.x} cy={endPt.y} r={3} fill={stroke} />
          </>
        )}
        {activePt && (
          <>
            <Line x1={activePt.x} x2={activePt.x} y1={8} y2={height - 8} stroke={theme.borderStrong} strokeWidth={1} />
            <Circle cx={activePt.x} cy={activePt.y} r={8} fill={stroke} opacity={0.18} />
            <Circle cx={activePt.x} cy={activePt.y} r={4} fill={theme.bg} stroke={stroke} strokeWidth={2.5} />
          </>
        )}
      </Svg>
      {activePt && (
        <View pointerEvents="none" style={[styles.scrubChip, { left: chipLeft, top: chipTop, borderColor: `${stroke}66` }]}>
          <Text style={styles.scrubValue} numberOfLines={1} adjustsFontSizeToFit>
            {yLabelFormatter(activePt.oy)}
          </Text>
          <Text style={styles.scrubDate} numberOfLines={1}>
            {xLabelFormatter(activePt.ox, span)}
          </Text>
        </View>
      )}
    </View>
  );
});

type SparkProps = { data: Point[]; width: number; height: number; color?: string };

export const Sparkline = memo(function Sparkline({ data, width, height, color }: SparkProps) {
  const built = useMemo(() => buildPath(data, width, height, 2), [data, width, height]);
  if (data.length < 2) return <View style={{ width, height }} />;
  const c = color ?? theme.accent;
  return (
    <Svg width={width} height={height}>
      <Path d={built.line} stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});

export const styles = StyleSheet.create({
  scrubChip: {
    position: "absolute",
    width: 112,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "rgba(19,19,26,0.96)",
    borderWidth: 1,
    alignItems: "center",
  },
  scrubValue: {
    color: theme.text,
    fontSize: 13,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  scrubDate: {
    color: theme.textDim,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2,
  },
});
