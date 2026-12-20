// The " · " between facts. It's a dot spaced with CSS margins, not a dot with
// spaces around it: in a flex layout, spaces at the edge of an item are dropped,
// which turned "Operations director · Halden Logistics" into "director· Halden".
export const Sep = () => (
  <span className="sep" aria-hidden="true">
    ·
  </span>
)
