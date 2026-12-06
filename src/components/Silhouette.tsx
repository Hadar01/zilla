import { S } from '../strings';

export function Silhouette({ path, label }: { path: string | null; label: string }) {
  return (
    <figure className="silhouette">
      <svg viewBox="0 0 300 300" role="img" aria-label={label} className={path ? undefined : 'loading'}>
        {path && <path d={path} fillRule="evenodd" />}
      </svg>
      <figcaption>{S.notToScale}</figcaption>
    </figure>
  );
}
