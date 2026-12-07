import { useState } from 'react';
import { monumentPhotoUrl, photoSource, type MonumentClue } from '../lib/data';
import { S } from '../strings';

/** How far in each view is, by number of wrong guesses so far. The last guess sees it all. */
export const ZOOM_STEPS = [4, 3, 2.2, 1.6, 1.25, 1];

interface Props {
  token: string;
  clue: MonumentClue;
  /** Wrong guesses so far; ignored once the game is over. */
  step: number;
  done: boolean;
  /** The answer's name, shown in the alt text once the game is over. */
  name: string;
}

/**
 * The monument photo, zoomed in on its focal point and zooming out with each wrong guess.
 * The view is a window of 1/scale of the photo, centred on the focal point where it can be
 * and kept inside the photo at the edges.
 */
export function ZoomPhoto({ token, clue, step, done, name }: Props) {
  const [failed, setFailed] = useState(false);
  const scale = done ? 1 : ZOOM_STEPS[Math.min(step, ZOOM_STEPS.length - 1)];
  const span = 1 / scale;
  const left = Math.min(Math.max(clue.f[0] - span / 2, 0), 1 - span);
  const top = Math.min(Math.max(clue.f[1] - span / 2, 0), 1 - span);
  const credit = clue.ph;

  return (
    <figure className="zoom">
      <div className="frame">
        {failed ? (
          <p className="muted small">{S.photoFailed}</p>
        ) : (
          <img
            src={monumentPhotoUrl(token)}
            width={1280}
            height={960}
            alt={done ? S.zoomFull(name) : S.zoomAlt}
            draggable={false}
            onError={() => setFailed(true)}
            style={{ transform: `scale(${scale}) translate(${-left * 100}%, ${-top * 100}%)` }}
          />
        )}
      </div>
      <figcaption>
        {!done && <span className="level">{S.zoomLevel(scale)}</span>}
        <span>
          {S.photoBy} {credit.a},{' '}
          {credit.u ? (
            <a href={credit.u} target="_blank" rel="noopener noreferrer license">
              {credit.l}
            </a>
          ) : (
            credit.l
          )}
          , {S.cropped}
          {/* The file page names the place, so the link waits for the end of the game. */}
          {done && (
            <>
              {' · '}
              <a href={photoSource(credit.s)} target="_blank" rel="noopener noreferrer">
                {S.photoSource}
              </a>
            </>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
