import React, { memo, useMemo } from "react";
import { View, StyleSheet } from "react-native";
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
};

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
}: Props) {
  const built = useMemo(() => buildPath(data, width, height, 8), [data, width, height]);
  if (data.length === 0) {
    return <View style={{ width, height }} />;
  }
  const last = data[data.length - 1].y;
  const stroke = strokeColor ?? (last >= 0 ? positiveColor : negativeColor);
  const fFrom = fillFrom ?? `${stroke}55`;
  const fTo = fillTo ?? `${stroke}00`;
  const gradId = `g-${Math.abs(stroke.charCodeAt(1) || 1)}-${Math.round(width)}`;
  const endPt = built.pts[built.pts.length - 1];
  return (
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
      {showEndDot && endPt && (
        <>
          <Circle cx={endPt.x} cy={endPt.y} r={6} fill={stroke} opacity={0.2} />
          <Circle cx={endPt.x} cy={endPt.y} r={3} fill={stroke} />
        </>
      )}
    </Svg>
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

export const styles = StyleSheet.create({});
