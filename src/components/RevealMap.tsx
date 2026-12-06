import { useEffect, useState } from 'react';
import { loadMap, type MapFile, type Shape } from '../lib/data';
import { S } from '../strings';

interface Props {
  shape: Shape;
  /** State code to tint (district mode), or the answer's own code in easy mode. */
  stateId: string;
  label: string;
}

export function RevealMap({ shape, stateId, label }: Props) {
  const [map, setMap] = useState<MapFile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadMap().then(setMap, () => setFailed(true));
  }, []);

  if (failed) return null;
  if (!map) return <div className="map placeholder" />;

  const [tx, ty, s] = shape.m;
  const state = map.states.find((st) => st.id === stateId);
  return (
    <svg className="map" viewBox={`0 0 ${map.w} ${map.h}`} role="img" aria-label={S.mapLabel(label)}>
      <path className="land" d={map.outline} />
      {state && <path className="answer-state" d={state.path} />}
      <path className="borders" d={map.states.map((st) => st.path).join('')} />
      <path className="answer" d={shape.p} transform={`matrix(${s} 0 0 ${s} ${tx} ${ty})`} fillRule="evenodd" />
      <circle className="ring" cx={tx + 150 * s} cy={ty + 150 * s} r={Math.max(22, 165 * s)} />
    </svg>
  );
}
