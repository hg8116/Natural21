import { eightIsPlain } from '../engine/drill.js';
import { UPS, valueLabel } from '../engine/shoe.js';
import { ACTIONS, upText } from '../engine/words.js';

const ROWS = { hard: [17, 16, 15, 14, 13, 12, 11, 10, 9, 8], soft: [20, 19, 18, 17, 16, 15, 14, 13], pair: [1, 10, 9, 8, 7, 6, 5, 4, 3, 2] };

export function rowLabel(strategy, chart, r) {
  if (chart === 'pair') return `${valueLabel(r)},${valueLabel(r)}`;
  if (chart === 'soft') return `A,${r - 11}`;
  if (r === 17) return '17+';
  return r === 8 && eightIsPlain(strategy) ? '5–8' : r;
}

const Code = ({ code }) => <>{code[0]}{code[1] && <small>{code[1]}</small>}</>;

/**
 * The strategy chart. `live` highlights one square. With `open` (a set of "row-up" keys), squares
 * are covered until they're in it, and pressing one calls onOpen.
 */
export default function Chart({ strategy, chart, rows = ROWS[chart], live, open, onOpen }) {
  return (
    <>
      <table className="chart">
        <thead><tr><td />{UPS.map((u) => <th key={u} scope="col">{valueLabel(u)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => {
            const label = rowLabel(strategy, chart, r);
            return (
              <tr key={r} className={live && live.row === r ? 'on' : undefined}>
                <th scope="row">{label}</th>
                {UPS.map((u) => {
                  const { code, best } = strategy[chart][r][u];
                  const key = `${r}-${u}`;
                  if (open && !open.has(key)) {
                    return <td key={u} className="covered"><button type="button" aria-label={`${label} against ${upText(u)}. Show the answer`} onClick={() => onOpen(key)} /></td>;
                  }
                  return <td key={u} title={ACTIONS[best]} className={`${code[0]}${live && live.row === r && live.up === u ? ' live' : ''}`}><Code code={code} /></td>;
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="key"><span className="H">H</span> hit <span className="S">S</span> stand <span className="D">D</span> double <span className="P">P</span> split <span className="R">R</span> surrender</p>
    </>
  );
}
