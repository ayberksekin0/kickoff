import { useId } from "react";
import { JERSEY } from "../lib/jersey.js";

/** Çubuklu forma. colors: [zemin, çubuk] */
export function Jersey({ colors: [base, stripe] }) {
  const id = useId();
  return (
    <svg className="jersey" viewBox={`0 0 ${JERSEY.width} ${JERSEY.height}`} aria-hidden="true">
      <clipPath id={id}>
        <path d={JERSEY.body} />
      </clipPath>
      <path d={JERSEY.body} fill={base} />
      <g clipPath={`url(#${id})`} fill={stripe}>
        {JERSEY.stripes.map((x) => (
          <rect key={x} x={x} y="0" width={JERSEY.stripeWidth} height={JERSEY.height} />
        ))}
        <path d={JERSEY.cuffs} />
      </g>
      <path d={JERSEY.body} className="jersey-outline" stroke={JERSEY.outline} />
      <path d={JERSEY.collar} className="jersey-collar" stroke={stripe} />
    </svg>
  );
}
