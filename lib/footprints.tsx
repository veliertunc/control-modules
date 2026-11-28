/**
 * Custom land patterns for packages the built-in footprinter does not cover
 * (exposed-pad SON/QFN, LFPAK, FPC, crystal, CMC, power inductors).
 *
 * Dimensions follow the manufacturers' recommended land patterns where known,
 * rounded to IPC-7351 nominal density. EVERY custom footprint must be checked
 * against the current datasheet / vendor CAD (see docs/VERIFICATION.md) before
 * a PCB order — this is a mandatory design-review item.
 */

type Pad = { pin: number; x: number; y: number; w: number; h: number }

const pads = (list: Pad[]) =>
  list.map((p) => (
    <smtpad
      portHints={[`pin${p.pin}`]}
      pcbX={p.x}
      pcbY={p.y}
      width={p.w}
      height={p.h}
      shape="rect"
    />
  ))

/** Dual-row package (SON / SOIC / TSSOP), optional exposed pad as last pin. */
export const dualRow = (o: {
  pins: number
  pitch: number
  rowSpan: number // centre-to-centre distance between the two pad rows
  padW: number // across rows (pad length)
  padH: number // along the row (pad width)
  ep?: { w: number; h: number }
}) => {
  const per = o.pins / 2
  const list: Pad[] = []
  for (let i = 0; i < per; i++) {
    const y = ((per - 1) / 2 - i) * o.pitch
    list.push({ pin: i + 1, x: -o.rowSpan / 2, y, w: o.padW, h: o.padH })
    list.push({ pin: o.pins - i, x: o.rowSpan / 2, y, w: o.padW, h: o.padH })
  }
  if (o.ep) list.push({ pin: o.pins + 1, x: 0, y: 0, w: o.ep.w, h: o.ep.h })
  return <footprint>{pads(list)}</footprint>
}

/** Quad flat no-lead package, pin 1 top-left, counter-clockwise, EP = pins+1. */
export const quadFlat = (o: {
  pinsPerSide: number
  pitch: number
  padCenter: number // distance from body centre to pad centre
  padL: number
  padW: number
  ep: number
}) => {
  const n = o.pinsPerSide
  const list: Pad[] = []
  const off = (i: number) => ((n - 1) / 2 - i) * o.pitch
  for (let i = 0; i < n; i++) {
    list.push({ pin: 1 + i, x: -o.padCenter, y: off(i), w: o.padL, h: o.padW }) // left, top->bottom
    list.push({ pin: 1 + n + i, x: -off(i), y: -o.padCenter, w: o.padW, h: o.padL }) // bottom, left->right
    list.push({ pin: 1 + 2 * n + i, x: o.padCenter, y: -off(i), w: o.padL, h: o.padW }) // right, bottom->top
    list.push({ pin: 1 + 3 * n + i, x: off(i), y: o.padCenter, w: o.padW, h: o.padL }) // top, right->left
  }
  list.push({ pin: 4 * n + 1, x: 0, y: 0, w: o.ep, h: o.ep })
  return <footprint>{pads(list)}</footprint>
}

/** Two-terminal SMD part (power inductor, SMD electrolytic). */
export const twoPad = (o: { span: number; w: number; h: number }) => (
  <footprint>
    {pads([
      { pin: 1, x: -o.span / 2, y: 0, w: o.w, h: o.h },
      { pin: 2, x: o.span / 2, y: 0, w: o.w, h: o.h },
    ])}
  </footprint>
)

/** 4-pad 3.2x2.5 mm ceramic crystal (pin1 X1, pin2 GND, pin3 X2, pin4 GND). */
export const crystal3225 = () => (
  <footprint>
    {pads([
      { pin: 1, x: -1.1, y: -0.8, w: 1.4, h: 1.15 },
      { pin: 2, x: 1.1, y: -0.8, w: 1.4, h: 1.15 },
      { pin: 3, x: 1.1, y: 0.8, w: 1.4, h: 1.15 },
      { pin: 4, x: -1.1, y: 0.8, w: 1.4, h: 1.15 },
    ])}
  </footprint>
)

/** TDK ACT45B CAN common-mode choke, 4.5 x 3.2 mm. Windings 1-4 and 2-3. */
export const act45b = () => (
  <footprint>
    {pads([
      { pin: 1, x: -1.25, y: -1.6, w: 1.0, h: 1.3 },
      { pin: 2, x: 1.25, y: -1.6, w: 1.0, h: 1.3 },
      { pin: 3, x: 1.25, y: 1.6, w: 1.0, h: 1.3 },
      { pin: 4, x: -1.25, y: 1.6, w: 1.0, h: 1.3 },
    ])}
  </footprint>
)

/** LFPAK56 / SOT669 single MOSFET: pins 1-3 source, 4 gate, 5 = drain tab. */
export const lfpak56 = () => (
  <footprint>
    {pads([
      { pin: 1, x: -1.905, y: -2.85, w: 0.7, h: 1.2 },
      { pin: 2, x: -0.635, y: -2.85, w: 0.7, h: 1.2 },
      { pin: 3, x: 0.635, y: -2.85, w: 0.7, h: 1.2 },
      { pin: 4, x: 1.905, y: -2.85, w: 0.7, h: 1.2 },
      { pin: 5, x: 0, y: 0.75, w: 4.4, h: 3.6 },
    ])}
  </footprint>
)

/** 0.5 mm pitch bottom-contact FPC connector + 2 mechanical anchor pads. */
export const fpc = (n: number) => {
  const list: Pad[] = []
  for (let i = 0; i < n; i++)
    list.push({ pin: i + 1, x: ((n - 1) / 2 - i) * -0.5, y: 0, w: 0.3, h: 1.3 })
  const edge = ((n - 1) / 2) * 0.5 + 2.2
  list.push({ pin: n + 1, x: -edge, y: 2.6, w: 1.8, h: 2.2 })
  list.push({ pin: n + 2, x: edge, y: 2.6, w: 1.8, h: 2.2 })
  return <footprint>{pads(list)}</footprint>
}

/** Land pattern converted from LCSC/EasyEDA data (lib/generated/lcsc-footprints.ts). */
export const lcscFp = (list: { pin: string; x: number; y: number; w: number; h: number }[]) => (
  <footprint>
    {list.map((p) => (
      <smtpad portHints={[`pin${p.pin}`]} pcbX={p.x} pcbY={p.y} width={p.w} height={p.h} shape="rect" />
    ))}
  </footprint>
)

// Pre-built land patterns ---------------------------------------------------
export const FP = {
  /** TI DRC VSON-10 3x3 0.5 mm, EP 1.65x2.4 */
  vson10: () => dualRow({ pins: 10, pitch: 0.5, rowSpan: 2.9, padW: 0.8, padH: 0.28, ep: { w: 1.65, h: 2.4 } }),
  /** TI DDA SO-8 PowerPAD, EP 2.4x3.1 */
  so8pp: () => dualRow({ pins: 8, pitch: 1.27, rowSpan: 5.4, padW: 1.55, padH: 0.6, ep: { w: 2.4, h: 3.1 } }),
  /** TI PWP HTSSOP-20, EP 3.4x4.0 */
  htssop20: () => dualRow({ pins: 20, pitch: 0.65, rowSpan: 5.8, padW: 1.5, padH: 0.4, ep: { w: 3.4, h: 4.0 } }),
  /** TI DAP HTSSOP-32 PowerPAD per TI land pattern 4222438/A: 1.5x0.45 pads, 7.5 mm row span, EP 4.16x5.72 */
  htssop32: () => dualRow({ pins: 32, pitch: 0.65, rowSpan: 7.5, padW: 1.5, padH: 0.45, ep: { w: 4.16, h: 5.72 } }),
  /** Bridgetek BT817 VQFN-64 9x9 0.5 mm — verify EP size with BT817Q.PcbLib */
  vqfn64: () => quadFlat({ pinsPerSide: 16, pitch: 0.5, padCenter: 4.4, padL: 0.8, padW: 0.26, ep: 6.0 }),
  /** TDK CLF7045 / similar 7x7 shielded power inductor */
  ind7x7: () => twoPad({ span: 5.6, w: 2.0, h: 6.6 }),
  /** 6.3x6.3 SMD hybrid-polymer electrolytic (Panasonic ZA, size F) */
  ecap6x6: () => twoPad({ span: 5.0, w: 3.0, h: 1.6 }),
}
