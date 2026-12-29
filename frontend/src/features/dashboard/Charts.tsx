// The two month charts (R40, R41) in Recharts, drawn as in mockup D: a
// Cerulean line with a faint fill, and Marigold bars with this month in full
// color. Each chart panel has a text summary for screen readers and a "Show as
// table" switch (R51), and a tooltip on hover.
import { useId, useState, type ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Dashboard } from '../../api/types'
import { money, shortMoney } from '../../lib/format'
import { stage } from '../../lib/stages'
import { monthLetter, monthLong, monthShort } from './summaries'

// CSS variables, so the browser recolors these with the mode and nothing redraws.
const INK_MUTED = 'var(--ink-muted)'
const GRID = 'var(--line)'
const HOLLOW = 'var(--panel)'
const CERULEAN = stage('negotiation').color
const MARIGOLD = stage('qualified').color
const MARIGOLD_EDGE = stage('qualified').edge
const CHART_HEIGHT = 250

const axisTick = { fontSize: 11, fill: INK_MUTED }
const monoTick = { ...axisTick, fontFamily: 'JetBrains Mono, ui-monospace, monospace' }

export interface ChartPanelProps {
  title: string
  note?: ReactNode
  /** One or two sentences that say what the chart shows (R51). */
  summary: string
  /** The same numbers as a table. */
  table: ReactNode
  children: ReactNode
  className?: string
}

/** A dashboard panel holding a chart, its summary and its table view. */
export function ChartPanel({ title, note, summary, table, children, className }: ChartPanelProps) {
  const id = useId()
  const [asTable, setAsTable] = useState(false)
  return (
    <section
      className={className ? `panel chart-panel ${className}` : 'panel chart-panel'}
      aria-labelledby={`${id}-title`}
    >
      <div className="head">
        <h2 id={`${id}-title`}>{title}</h2>
        <div className="head-side">
          {note ? <span className="note">{note}</span> : null}
          <button type="button" className="link-btn" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
            {asTable ? 'Show as chart' : 'Show as table'}
          </button>
        </div>
      </div>
      <p className="visually-hidden" id={`${id}-summary`}>
        {summary}
      </p>
      {asTable ? (
        <div className="chart-table">{table}</div>
      ) : (
        <figure className="chart" aria-labelledby={`${id}-title`} aria-describedby={`${id}-summary`}>
          {children}
        </figure>
      )}
    </section>
  )
}

/** A table of label and value rows, used by every chart's table view. */
export function FigureTable({
  caption,
  columns,
  rows,
}: {
  caption: string
  columns: string[]
  rows: (string | number)[][]
}) {
  return (
    <table className="history figure-table">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          {columns.map((c, i) => (
            <th key={c} scope="col" className={i > 0 ? 'num' : undefined}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={String(row[0])}>
            {row.map((cell, i) =>
              i === 0 ? (
                <th key={i} scope="row">
                  {cell}
                </th>
              ) : (
                <td key={i} className="num mono">
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface TipProps {
  active?: boolean
  payload?: readonly { payload?: unknown }[]
  text: (row: Row) => string
}

function ChartTip({ active, payload, text }: TipProps) {
  const row = payload?.[0]?.payload as Row | undefined
  if (!active || !row) return null
  return <div className="chart-tip">{text(row)}</div>
}

interface Row {
  month: string
  label: string
  value: number
  last: boolean
}

const rows = (months: Dashboard['monthly'], key: 'revenue_cents' | 'deals_won', label: (m: string) => string): Row[] =>
  months.map((m, i) => ({ month: m.month, label: label(m.month), value: m[key], last: i === months.length - 1 }))

/** R40: revenue won per month, last 12 months. The current month's point is filled. */
export function RevenueChart({ months }: { months: Dashboard['monthly'] }) {
  const fill = `rev${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <AreaChart data={rows(months, 'revenue_cents', monthShort)} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={CERULEAN} stopOpacity={0.16} />
            <stop offset="1" stopColor={CERULEAN} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={axisTick} interval={0} tickMargin={8} />
        <YAxis
          tickFormatter={(v: number) => shortMoney(v)}
          axisLine={false}
          tickLine={false}
          tick={monoTick}
          width={70}
          tickCount={5}
        />
        <Tooltip
          cursor={{ stroke: INK_MUTED, strokeDasharray: '3 3' }}
          isAnimationActive={false}
          content={(p) => <ChartTip {...p} text={(r) => `${monthLong(r.month)}: ${money(r.value)}`} />}
        />
        <Area
          type="linear"
          dataKey="value"
          stroke={CERULEAN}
          strokeWidth={2}
          fill={`url(#${fill})`}
          isAnimationActive={false}
          activeDot={{ r: 6, fill: CERULEAN, stroke: HOLLOW, strokeWidth: 2 }}
          dot={(props: { cx?: number; cy?: number; index?: number; payload?: Row }) => (
            <circle
              key={props.index}
              cx={props.cx}
              cy={props.cy}
              r={props.payload?.last ? 5 : 3.5}
              fill={props.payload?.last ? CERULEAN : HOLLOW}
              stroke={CERULEAN}
              strokeWidth={2}
            />
          )}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** R41: deals won per month, last 12 months. This month is in full color, the others lighter. */
export function DealsWonChart({ months }: { months: Dashboard['monthly'] }) {
  const data = rows(months, 'deals_won', monthLetter)
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={axisTick} interval={0} tickMargin={8} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={monoTick} width={28} tickCount={5} />
        <Tooltip
          cursor={{ fill: 'var(--chart-cursor)', stroke: 'var(--chart-cursor-line)' }}
          isAnimationActive={false}
          content={(p) => <ChartTip {...p} text={(r) => `${monthLong(r.month)}: ${r.value} won`} />}
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
          {data.map((r) => (
            <Cell
              key={r.month}
              fill={r.last ? MARIGOLD : `${MARIGOLD}80`}
              stroke={MARIGOLD_EDGE}
              strokeOpacity={r.last ? 1 : 0.6}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
