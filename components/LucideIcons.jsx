import React from "react";
import Svg, { Path, Circle, Polyline, Line } from "react-native-svg";

export const MapPin = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
};

export const Check = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Path d="M20 6 9 17l-5-5" />
    </Svg>
  );
};

export const X = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Path d="M18 6 6 18M6 6l12 12" />
    </Svg>
  );
};

export const Truck = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <Path d="M15 18H9" />
      <Path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.34-4.01A1 1 0 0 0 17.66 8H14v10" />
      <Circle cx="7" cy="18" r="2" />
      <Circle cx="17" cy="18" r="2" />
    </Svg>
  );
};

export const Clock = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Circle cx="12" cy="12" r="10" />
      <Polyline points="12 6 12 12 16 14" />
    </Svg>
  );
};

export const Crosshair = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Circle cx="12" cy="12" r="10" />
      <Line x1="22" x2="18" y1="12" y2="12" />
      <Line x1="6" x2="2" y1="12" y2="12" />
      <Line x1="12" x2="12" y1="6" y2="2" />
      <Line x1="12" x2="12" y1="22" y2="18" />
    </Svg>
  );
};

export const Search = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Circle cx="11" cy="11" r="8" />
      <Path d="m21 21-4.3-4.3" />
    </Svg>
  );
};

export const ChevronRight = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Path d="m9 18 6-6-6-6" />
    </Svg>
  );
};

export const Headset = ({ size = 24, width, height, color = "currentColor", strokeWidth = 2, style }) => {
  const w = width || size;
  const h = height || size;
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <Path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a9 9 0 0 1 18 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
      <Path d="M21 16v2a4 4 0 0 1-4 4h-5" />
    </Svg>
  );
};
