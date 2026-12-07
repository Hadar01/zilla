import { useState } from 'react';
import { photoSource, photoUrl, type PhotoCredit } from '../lib/data';
import { S } from '../strings';

interface Props {
  token: string;
  credit: PhotoCredit;
  alt: string;
  /** Link to the file on Commons. Only after the game: the file page names the place. */
  showSource?: boolean;
}

/** A Wikimedia Commons photo with its credit (author, licence, "cropped"). */
export function Photo({ token, credit, alt, showSource = false }: Props) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p className="muted small">{S.photoFailed}</p>;
  return (
    <figure className="photo">
      <img src={photoUrl(token)} width={640} height={480} alt={alt} decoding="async" onError={() => setFailed(true)} />
      <figcaption>
        {S.photoBy} {credit.a},{' '}
        {credit.u ? (
          <a href={credit.u} target="_blank" rel="noopener noreferrer license">
            {credit.l}
          </a>
        ) : (
          credit.l
        )}
        , {S.cropped}
        {showSource && (
          <>
            {' · '}
            <a href={photoSource(credit.s)} target="_blank" rel="noopener noreferrer">
              {S.photoSource}
            </a>
          </>
        )}
      </figcaption>
    </figure>
  );
}
