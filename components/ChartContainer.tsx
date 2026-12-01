'use client';

import React, { useEffect, useRef, useState, ReactNode } from 'react';
import { ResponsiveContainer, ResponsiveContainerProps } from 'recharts';

export default function ChartContainer({
  children,
  width = '100%',
  height = '100%',
  minWidth = 0,
  minHeight = 0,
  maxHeight,
  className,
  style,
  initialDimension,
  ...props
}: ResponsiveContainerProps & { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredSize, setMeasuredSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = (w: number, h: number) => {
      const roundedW = Math.round(w);
      const roundedH = Math.round(h);
      if (roundedW > 0 && roundedH > 0) {
        setMeasuredSize((prev) => (prev ? prev : { width: roundedW, height: roundedH }));
      } else {
        setMeasuredSize((prev) => (prev ? null : prev));
      }
    };

    const rect = el.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      updateSize(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={className != null ? String(className) : undefined}
      style={{ width, height, minWidth, minHeight, maxHeight, ...style }}
    >
      {measuredSize && (
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          minHeight={0}
          maxHeight={maxHeight}
          initialDimension={initialDimension ?? measuredSize}
          {...props}
        >
          {children}
        </ResponsiveContainer>
      )}
    </div>
  );
}
