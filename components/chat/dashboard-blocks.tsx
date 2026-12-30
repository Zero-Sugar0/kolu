// biome-ignore-all lint/suspicious/noArrayIndexKey: the table rows, cells and bars are static lists that never reorder
"use client";

import {
  ArrowUpRightIcon,
  CheckCircle2Icon,
  TrendingDownIcon,
  TrendingUpIcon,
} from "lucide-react";
import Link from "next/link";
import { memo, useCallback, useEffect, useId, useState } from "react";
import { percentChange } from "@/lib/dashboard/analysis";
import { type ToneClasses, toneClasses } from "@/lib/dashboard/tone";
import type {
  DashboardAttention,
  DashboardBarBlock,
  DashboardBlock,
  DashboardCalloutBlock,
  DashboardFunnel,
  DashboardHeatmap,
  DashboardProgress,
  DashboardShare,
  DashboardStatBlock,
  DashboardTableBlock,
  DashboardTrend,
} from "@/lib/dashboard/types";

// The richer displays: trends against the last period, shares, progress, funnels,
// busy-time heatmaps and the attention list. Each is one card, coloured by its tone.
// Hover and keyboard focus show values; motion is off for readers who ask for less.

export function usePrefersMotion(): boolean {
  const [motion, setMotion] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMotion(!query.matches);
    const update = () => setMotion(!query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return motion;
}

// The frame every block sits in: a title with a tone dot, and an optional note.
function BlockFrame({
  children,
  note,
  title,
  tone,
  wide,
}: {
  children: React.ReactNode;
  note?: React.ReactNode;
  title: string;
  tone: ToneClasses;
  wide?: boolean;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-3 rounded-xl border ${tone.border} bg-card p-3 sm:p-4 ${wide ? "md:col-span-2" : ""}`}
    >
      <header className="flex min-w-0 items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 font-medium text-sm">
          <span
            aria-hidden="true"
            className={`size-2 shrink-0 rounded-full ${tone.dot}`}
          />
          <span className="truncate">{title}</span>
        </h3>
        {note ? <div className="shrink-0 text-xs">{note}</div> : null}
      </header>
      {children}
    </section>
  );
}

// ---------- Trend: this period against the last, with the change ----------

// Fixed drawing space for the line chart, scaled to any width.
const TREND_W = 320;
const TREND_H = 120;

function trendX(index: number, count: number) {
  return count <= 1 ? TREND_W / 2 : (index / (count - 1)) * TREND_W;
}

function trendY(value: number, max: number) {
  return TREND_H - 6 - (max > 0 ? (value / max) * (TREND_H - 14) : 0);
}

function linePath(values: number[], max: number) {
  return values
    .map(
      (value, index) =>
        `${index === 0 ? "M" : "L"}${trendX(index, values.length).toFixed(1)},${trendY(value, max).toFixed(1)}`
    )
    .join(" ");
}

// One point on the line. Focusable, so its value is reachable from the keyboard too.
const TrendPoint = memo(function TrendPointView({
  active,
  index,
  label,
  onActivate,
  onRelease,
  tone,
  value,
  x,
  y,
}: {
  active: boolean;
  index: number;
  label: string;
  onActivate: (index: number) => void;
  onRelease: () => void;
  tone: ToneClasses;
  value: number;
  x: number;
  y: number;
}) {
  const activate = useCallback(() => onActivate(index), [index, onActivate]);
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG point cannot be a button element, so it carries the button role for keyboard and screen-reader users
    <circle
      aria-label={`${label}: ${value}`}
      className={`cursor-pointer outline-none transition-[r] duration-150 focus-visible:stroke-2 focus-visible:stroke-ring ${tone.bar}`}
      cx={x}
      cy={y}
      onBlur={onRelease}
      onFocus={activate}
      onMouseEnter={activate}
      onMouseLeave={onRelease}
      r={active ? 4.5 : 3}
      role="button"
      stroke="var(--card)"
      strokeWidth={1.5}
      tabIndex={0}
    />
  );
});

export function TrendBlock({ block }: { block: DashboardTrend }) {
  const tone = toneClasses(block.tone);
  const motion = usePrefersMotion();
  const [drawn, setDrawn] = useState(!motion);
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();
  const points = Array.isArray(block.points) ? block.points : [];
  const values = points.map((point) => point.value);
  const previous = Array.isArray(block.previous) ? block.previous : [];
  const max = Math.max(1, ...values, ...previous);
  const currentTotal = values.reduce((sum, value) => sum + value, 0);
  const previousTotal = previous.reduce((sum, value) => sum + value, 0);
  const change = percentChange(currentTotal, previousTotal);
  const release = useCallback(() => setActive(null), []);
  const up = change !== null && change >= 0;
  const current = linePath(values, max);
  const area = `${current} L${TREND_W},${TREND_H} L0,${TREND_H} Z`;
  const transition = motion ? "opacity 600ms ease-out" : undefined;

  useEffect(() => {
    if (!motion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => setDrawn(true));
    return () => window.cancelAnimationFrame(frame);
  }, [motion]);

  const changeClass =
    change === null
      ? "bg-muted text-muted-foreground"
      : up
        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        : "bg-amber-500/10 text-amber-700 dark:text-amber-400";
  const note = (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium tabular-nums ${changeClass}`}
    >
      {change === null ? null : up ? (
        <TrendingUpIcon aria-hidden="true" className="size-3" />
      ) : (
        <TrendingDownIcon aria-hidden="true" className="size-3" />
      )}
      {change === null ? "New" : `${change > 0 ? "+" : ""}${change}%`}
    </span>
  );

  const hovered = active === null ? undefined : block.points[active];

  return (
    <BlockFrame note={note} title={block.title} tone={tone} wide>
      <p className="min-w-0 font-semibold text-2xl tabular-nums tracking-tight">
        {String(hovered ? hovered.value : currentTotal)}
        <span className="ml-1.5 align-middle font-normal text-muted-foreground text-xs">
          {hovered ? `on ${hovered.label}` : `vs ${previousTotal} before`}
        </span>
      </p>
      <div className="relative">
        <svg
          aria-label={block.title}
          className="block h-auto w-full overflow-visible"
          preserveAspectRatio="none"
          role="img"
          viewBox={`0 0 ${TREND_W} ${TREND_H}`}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((fraction) => (
            <line
              className="stroke-border"
              key={fraction}
              strokeDasharray="2 4"
              strokeWidth={1}
              x1={0}
              x2={TREND_W}
              y1={TREND_H * fraction}
              y2={TREND_H * fraction}
            />
          ))}
          <g className={tone.text}>
            <path
              d={area}
              fill={`url(#${gradientId})`}
              style={{ opacity: drawn ? 1 : 0, transition }}
            />
            {previous.length > 0 ? (
              <path
                className="stroke-muted-foreground/60"
                d={linePath(previous, max)}
                fill="none"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                style={{ opacity: drawn ? 1 : 0, transition }}
              />
            ) : null}
            <path
              d={current}
              fill="none"
              pathLength={1}
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.25}
              style={{
                strokeDasharray: 1,
                strokeDashoffset: drawn ? 0 : 1,
                transition: motion
                  ? "stroke-dashoffset 900ms ease-out"
                  : undefined,
              }}
            />
          </g>
        </svg>
        {/* The points sit in their own layer, so they can grow on hover without moving the line. */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          preserveAspectRatio="none"
          viewBox={`0 0 ${TREND_W} ${TREND_H}`}
        >
          <g className="pointer-events-auto">
            {block.points.map((point, index) => (
              <TrendPoint
                active={active === index}
                index={index}
                key={point.label}
                label={point.label}
                onActivate={setActive}
                onRelease={release}
                tone={tone}
                value={point.value}
                x={trendX(index, values.length)}
                y={trendY(point.value, max)}
              />
            ))}
          </g>
        </svg>
      </div>
      <div className="flex min-w-0 justify-between gap-2 text-[10px] text-muted-foreground">
        <span className="truncate">{block.points[0]?.label}</span>
        <span className="truncate">{block.points.at(-1)?.label}</span>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className={`h-0.5 w-4 rounded-full ${tone.dot}`} /> This period
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-px w-4 border-muted-foreground/60 border-t border-dashed" />{" "}
          Previous period
        </span>
      </p>
    </BlockFrame>
  );
}

// ---------- Share: a donut with the total in the middle ----------

const DONUT_R = 42;
const DONUT_C = 2 * Math.PI * DONUT_R;

// One segment of the donut. Stable handlers, so hovering re-renders only that segment.
const DonutSegment = memo(function DonutSegmentView({
  dimmed,
  drawn,
  index,
  label,
  length,
  offset,
  onActivate,
  onRelease,
  strokeClass,
}: {
  dimmed: boolean;
  drawn: boolean;
  index: number;
  label: string;
  length: number;
  offset: number;
  onActivate: (index: number) => void;
  onRelease: () => void;
  strokeClass: string;
}) {
  const activate = useCallback(() => onActivate(index), [index, onActivate]);
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG segment cannot be a button element, so it carries the button role for keyboard and screen-reader users
    <circle
      aria-label={label}
      className={`${strokeClass} outline-none transition-[stroke-dasharray,opacity] duration-700 focus-visible:stroke-2 focus-visible:stroke-ring ${dimmed ? "opacity-40" : ""}`}
      cx={50}
      cy={50}
      fill="none"
      onBlur={onRelease}
      onFocus={activate}
      onMouseEnter={activate}
      onMouseLeave={onRelease}
      r={DONUT_R}
      role="button"
      strokeDasharray={
        drawn ? `${Math.max(0, length - 1)} ${DONUT_C}` : `0 ${DONUT_C}`
      }
      strokeDashoffset={-offset}
      strokeWidth={12}
      tabIndex={0}
    />
  );
});

export function ShareBlock({ block }: { block: DashboardShare }) {
  const tone = toneClasses(block.tone);
  const motion = usePrefersMotion();
  const [drawn, setDrawn] = useState(!motion);
  const [hover, setHover] = useState<number | null>(null);
  const slices = Array.isArray(block.slices) ? block.slices : [];
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const release = useCallback(() => setHover(null), []);

  useEffect(() => {
    if (!motion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => setDrawn(true));
    return () => window.cancelAnimationFrame(frame);
  }, [motion]);

  let offset = 0;
  const arcs = slices.map((slice, index) => {
    const length = total > 0 ? (slice.value / total) * DONUT_C : 0;
    const arc = { index, length, offset, slice };
    offset += length;
    return arc;
  });

  const shown = hover === null ? undefined : slices[hover];

  return (
    <BlockFrame title={block.title} tone={tone}>
      <div className="flex min-w-0 flex-col items-center gap-4 sm:flex-row">
        <div className="relative size-40 shrink-0">
          <svg
            aria-label={block.title}
            className="-rotate-90 size-full"
            role="img"
            viewBox="0 0 100 100"
          >
            <circle
              className="stroke-muted/60"
              cx={50}
              cy={50}
              fill="none"
              r={DONUT_R}
              strokeWidth={12}
            />
            {arcs.map((arc) => (
              <DonutSegment
                dimmed={hover !== null && hover !== arc.index}
                drawn={drawn}
                index={arc.index}
                key={arc.slice.label}
                label={`${arc.slice.label}: ${arc.slice.value}`}
                length={arc.length}
                offset={arc.offset}
                onActivate={setHover}
                onRelease={release}
                strokeClass={toneClasses(
                  arc.slice.tone ?? block.tone
                ).bar.replace(/fill-/g, "stroke-")}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-semibold text-2xl tabular-nums">
              {String(shown ? shown.value : total)}
            </span>
            <span className="max-w-[6rem] truncate text-[11px] text-muted-foreground">
              {shown ? shown.label : "total"}
            </span>
          </div>
        </div>
        <ul className="grid w-full min-w-0 flex-1 gap-2">
          {slices.map((slice) => {
            const sliceTone = toneClasses(slice.tone ?? block.tone);
            const share =
              total > 0 ? Math.round((slice.value / total) * 100) : 0;
            return (
              <li
                className="flex min-w-0 items-center gap-2 text-xs"
                key={slice.label}
              >
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${sliceTone.dot}`}
                />
                <span className="min-w-0 flex-1 truncate">{slice.label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {slice.value}
                </span>
                <span className="w-9 text-right font-medium tabular-nums">
                  {share}%
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </BlockFrame>
  );
}

// ---------- Progress: how far along, with a bar for each ----------

export function ProgressBlock({ block }: { block: DashboardProgress }) {
  const motion = usePrefersMotion();
  const [grown, setGrown] = useState(!motion);
  useEffect(() => {
    if (!motion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => setGrown(true));
    return () => window.cancelAnimationFrame(frame);
  }, [motion]);
  return (
    <BlockFrame title={block.title} tone={toneClasses(undefined)}>
      <ul className="grid gap-3">
        {block.items.map((item) => {
          const itemTone = toneClasses(item.tone);
          const fraction = item.total > 0 ? item.done / item.total : 0;
          return (
            <li className="grid min-w-0 gap-1.5" key={item.label}>
              <div className="flex min-w-0 items-baseline justify-between gap-2 text-xs">
                <span className="min-w-0 truncate">{item.label}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {item.done} of {item.total} ·{" "}
                  <span className={`font-semibold ${itemTone.text}`}>
                    {Math.round(fraction * 100)}%
                  </span>
                </span>
              </div>
              <div
                aria-label={item.label}
                aria-valuemax={item.total}
                aria-valuemin={0}
                aria-valuenow={item.done}
                className="h-2.5 w-full overflow-hidden rounded-full bg-muted/70"
                role="progressbar"
              >
                <div
                  className={`h-full rounded-full ${itemTone.dot}`}
                  style={{
                    transform: grown ? `scaleX(${fraction})` : "scaleX(0)",
                    transformOrigin: "left",
                    transition: motion ? "transform 800ms ease-out" : undefined,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </BlockFrame>
  );
}

// ---------- Funnel: from the first stage down to the last ----------

export function FunnelBlock({ block }: { block: DashboardFunnel }) {
  const top = Math.max(1, ...block.stages.map((stage) => stage.value));
  return (
    <BlockFrame title={block.title} tone={toneClasses(undefined)}>
      <ol className="grid gap-1.5">
        {block.stages.map((stage, index) => {
          const stageTone = toneClasses(stage.tone ?? "primary");
          const width = Math.max(18, (stage.value / top) * 100);
          const before = index > 0 ? block.stages[index - 1].value : null;
          const conversion =
            before !== null && before > 0
              ? Math.round((stage.value / before) * 100)
              : null;
          return (
            <li
              className="flex min-w-0 flex-col items-center gap-0.5"
              key={stage.label}
            >
              {conversion === null ? null : (
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  ↓ {conversion}% continue
                </span>
              )}
              <div
                className={`flex min-h-9 items-center justify-between gap-2 rounded-md px-3 font-medium text-white text-xs shadow-sm ${stageTone.dot}`}
                style={{ opacity: 1 - index * 0.08, width: `${width}%` }}
              >
                <span className="truncate">{stage.label}</span>
                <span className="tabular-nums">{stage.value}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </BlockFrame>
  );
}

// ---------- Heatmap: when the business is busy ----------

export function HeatmapBlock({ block }: { block: DashboardHeatmap }) {
  const tone = toneClasses(block.tone);
  const cells = block.values.flat();
  const max = Math.max(1, ...cells);
  const total = cells.reduce((sum, value) => sum + value, 0);
  return (
    <BlockFrame
      note={
        <span className="text-muted-foreground tabular-nums">
          {total} events
        </span>
      }
      title={block.title}
      tone={tone}
      wide
    >
      <div className="-mx-1 overflow-x-auto px-1">
        <div
          className="grid min-w-[30rem] gap-1"
          style={{ gridTemplateColumns: "2.25rem repeat(24, minmax(0, 1fr))" }}
        >
          <span />
          {block.columns.map((hour) => (
            <span
              className="text-center text-[9px] text-muted-foreground tabular-nums"
              key={hour}
            >
              {Number(hour) % 3 === 0 ? hour : ""}
            </span>
          ))}
          {block.rows.map((day, dayIndex) => (
            <HeatRow
              day={day}
              hours={block.columns}
              key={day}
              max={max}
              tone={tone}
              values={block.values[dayIndex] ?? []}
            />
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-2 text-[10px] text-muted-foreground">
        <span>Quiet</span>
        {[0.15, 0.35, 0.6, 0.85, 1].map((level) => (
          <span
            className={`size-3 rounded-sm ${tone.dot}`}
            key={level}
            style={{ opacity: level }}
          />
        ))}
        <span>Busy</span>
      </div>
    </BlockFrame>
  );
}

function HeatRow({
  day,
  hours,
  max,
  tone,
  values,
}: {
  day: string;
  hours: string[];
  max: number;
  tone: ToneClasses;
  values: number[];
}) {
  return (
    <>
      <span className="self-center text-[10px] text-muted-foreground">
        {day}
      </span>
      {values.map((value, hour) => (
        <span
          aria-label={`${day} ${hours[hour]}:00, ${value}`}
          className={`h-4 rounded-[3px] ${value === 0 ? "bg-muted/60" : tone.dot}`}
          key={`${day}-${hours[hour]}`}
          role="img"
          style={
            value === 0 ? undefined : { opacity: 0.2 + 0.8 * (value / max) }
          }
          title={`${day} ${hours[hour]}:00 · ${value}`}
        />
      ))}
    </>
  );
}

// ---------- Attention: what needs the owner, most urgent first ----------

export function AttentionBlock({ block }: { block: DashboardAttention }) {
  if (block.items.length === 0) {
    return (
      <BlockFrame title={block.title} tone={toneClasses("success")}>
        <p className="flex items-center gap-2 rounded-lg bg-emerald-500/5 px-3 py-3 text-emerald-700 text-sm dark:text-emerald-400">
          <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
          All clear. Nothing needs you right now.
        </p>
      </BlockFrame>
    );
  }
  const top = toneClasses(block.items[0]?.tone);
  return (
    <BlockFrame
      note={
        <span className="text-muted-foreground tabular-nums">
          {block.items.length}
        </span>
      }
      title={block.title}
      tone={top}
      wide
    >
      <ul className="grid gap-2">
        {block.items.map((item) => (
          <AttentionRow item={item} key={`${item.label}-${item.detail}`} />
        ))}
      </ul>
    </BlockFrame>
  );
}

function AttentionRow({ item }: { item: DashboardAttention["items"][number] }) {
  const itemTone = toneClasses(item.tone);
  const shell = `group flex min-h-11 min-w-0 items-start gap-3 rounded-lg border ${itemTone.border} ${itemTone.tint} px-3 py-2.5 transition-colors hover:bg-card`;
  const body = (
    <>
      <span
        aria-hidden="true"
        className={`mt-1 size-2 shrink-0 rounded-full ${itemTone.dot}`}
      />
      <span className="min-w-0 flex-1">
        <span
          className={`block font-medium text-[11px] uppercase tracking-wide ${itemTone.text}`}
        >
          {item.label}
        </span>
        <span className="block break-words text-sm">{item.detail}</span>
      </span>
      {item.href ? (
        <ArrowUpRightIcon
          aria-hidden="true"
          className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      ) : null}
    </>
  );
  return (
    <li>
      {item.href ? (
        <Link className={shell} href={item.href}>
          {body}
        </Link>
      ) : (
        <div className={shell}>{body}</div>
      )}
    </li>
  );
}

// ---------- Table, bars, callout and stat: what the agent shows ----------

// A table of rows. Its header stays in view while the rows scroll.
export function TableBlock({ block }: { block: DashboardTableBlock }) {
  const tone = toneClasses(block.tone);
  return (
    <BlockFrame title={block.title} tone={tone} wide>
      <div className="max-h-96 overflow-auto rounded-lg border border-border/60">
        <table className="w-full min-w-max text-left text-sm">
          <thead className="sticky top-0 bg-card">
            <tr>
              {(Array.isArray(block.columns) ? block.columns : []).map(
                (column, index) => (
                  <th
                    className="px-3 py-2 font-medium text-muted-foreground text-xs"
                    key={`${column}-${index}`}
                    scope="col"
                  >
                    {column}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {(Array.isArray(block.rows) ? block.rows : []).map(
              (row, rowIndex) => (
                <tr
                  className="border-border/60 border-t transition-colors hover:bg-muted/40"
                  key={`row-${rowIndex}`}
                >
                  {(Array.isArray(row) ? row : []).map((cell, cellIndex) => (
                    <td
                      className="break-words px-3 py-2 align-top"
                      key={`cell-${rowIndex}-${cellIndex}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </BlockFrame>
  );
}

// Horizontal bars that grow in turn. A native tooltip shows each exact value.
export function BarBlock({ block }: { block: DashboardBarBlock }) {
  const tone = toneClasses(block.tone);
  const motion = usePrefersMotion();
  const [drawn, setDrawn] = useState(!motion);
  const bars = Array.isArray(block.bars) ? block.bars : [];
  const max = Math.max(1, ...bars.map((bar) => bar.value));

  useEffect(() => {
    if (!motion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => setDrawn(true));
    return () => window.cancelAnimationFrame(frame);
  }, [motion]);

  return (
    <BlockFrame title={block.title} tone={tone} wide={bars.length > 6}>
      <ul className="flex flex-col gap-2.5">
        {bars.map((bar, index) => {
          const width = (bar.value / max) * 100;
          return (
            <li
              className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3 text-xs"
              key={`bar-${index}`}
              title={`${bar.label}: ${bar.value}${block.unit ? ` ${block.unit}` : ""}`}
            >
              <span className="truncate text-muted-foreground">
                {bar.label}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-muted/60">
                <span
                  className={`block h-full rounded-full ${tone.bar}`}
                  style={{
                    transition: motion
                      ? "width 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms"
                      : undefined,
                    transitionDelay: motion ? `${index * 60}ms` : undefined,
                    width: `${drawn ? width : 0}%`,
                  }}
                />
              </span>
              <span className="whitespace-nowrap font-medium tabular-nums">
                {bar.value}
                {block.unit ? ` ${block.unit}` : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </BlockFrame>
  );
}

// A highlighted note: the one thing the agent wants the owner to see.
export function CalloutBlock({ block }: { block: DashboardCalloutBlock }) {
  const tone = toneClasses(block.tone);
  const motion = usePrefersMotion();
  const [shown, setShown] = useState(!motion);

  useEffect(() => {
    if (!motion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => setShown(true));
    return () => window.cancelAnimationFrame(frame);
  }, [motion]);

  return (
    <section
      className={`flex min-w-0 flex-col gap-2 rounded-xl border ${tone.border} ${tone.tint} p-4 transition-all duration-500 md:col-span-2 ${shown ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}
    >
      <h3
        className={`flex min-w-0 items-center gap-2 font-semibold text-sm ${tone.text}`}
      >
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${tone.dot}`}
        />
        <span className="truncate">{block.title}</span>
      </h3>
      <p className="text-sm leading-relaxed">{block.text}</p>
    </section>
  );
}

// One number with its name, such as the count of open leads.
export function StatBlock({ block }: { block: DashboardStatBlock }) {
  const tone = toneClasses(block.tone);
  return (
    <BlockFrame title={block.title} tone={tone}>
      <p
        className={`font-semibold text-3xl tabular-nums tracking-tight ${tone.text}`}
      >
        {block.value}
      </p>
      {block.hint ? (
        <p className="text-muted-foreground text-xs">{block.hint}</p>
      ) : null}
    </BlockFrame>
  );
}

// Draws any block by its kind.
export function DashboardBlockView({ block }: { block: DashboardBlock }) {
  switch (block.kind) {
    case "trend":
      return <TrendBlock block={block} />;
    case "share":
      return <ShareBlock block={block} />;
    case "progress":
      return <ProgressBlock block={block} />;
    case "funnel":
      return <FunnelBlock block={block} />;
    case "heatmap":
      return <HeatmapBlock block={block} />;
    case "attention":
      return <AttentionBlock block={block} />;
    case "table":
      return <TableBlock block={block} />;
    case "bar":
      return <BarBlock block={block} />;
    case "callout":
      return <CalloutBlock block={block} />;
    case "stat":
      return <StatBlock block={block} />;
    default:
      return null;
  }
}

// The blocks in a responsive grid: one column on a phone, two on a wide screen.
export function DashboardBlocks({ blocks }: { blocks: DashboardBlock[] }) {
  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2">
      {blocks.map((block) => (
        <div className="min-w-0" key={`${block.kind}-${block.title}`}>
          <DashboardBlockView block={block} />
        </div>
      ))}
    </div>
  );
}
