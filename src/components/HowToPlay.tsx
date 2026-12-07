import type { Feedback } from '../lib/game';
import type { Place } from '../lib/places';
import { GuessRow } from './GuessRows';

// Real values for a game where the answer is Nagpur (worked out from the data).
const ex = (label: string, distanceKm: number, arrow: Feedback['arrow'], proximity: number, sameGroup = false): Feedback => ({
  place: { label } as Place,
  distanceKm,
  arrow,
  proximity,
  sameGroup,
  correct: distanceKm === 0,
});
const EXAMPLE = [
  ex('Indore', 381, '↘️', 89),
  ex('Raipur', 284, '⬅️', 92),
  ex('Wardha', 67, '↗️', 98, true),
  ex('Nagpur', 0, '🎉', 100, true),
];

export function HowToPlay() {
  return (
    <div className="howto">
      <p>
        Guess the <b>district</b> from its shape in 6 tries. A new one every day at midnight IST, the same for
        everyone.
      </p>
      <p>After each guess you see how far it is from the answer, which way to go, and how close you are.</p>
      <ol className="rows example" aria-label="Example game">
        {EXAMPLE.map((f, i) => (
          <GuessRow key={i} f={f} kind="district" />
        ))}
      </ol>
      <ul>
        <li>
          <b>381 km ↘️</b>: the answer is 381 km south-east of Indore.
        </li>
        <li>
          <b>89%</b>: how close you are. 100% is the right district.
        </li>
        <li>
          <span className="badge">Same state</span> your guess is in the right state.
        </li>
        <li>
          Don't know the names? Type a state, like <b>Bihar</b>, to see all its districts.
        </li>
        <li>
          Stuck? Take a hint: the region, a photo from the district, the state, then the first letter. Each hint adds a
          💡 to your score.
        </li>
      </ul>
      <p>
        <b>Easy</b> is a separate daily puzzle with states and UTs. <b>Monument</b> is another: a photo of a famous
        monument, zoomed right in, that zooms out with every wrong guess. Its distances are from your guess to the
        monument. <b>Practice</b> gives you as many districts as you like and doesn't count in your stats.
      </p>
      <p className="muted small">
        Shapes are enlarged to fill the box, so they are not to scale. Boundaries are from the Survey of India. Its
        district list is a few years old: districts created since then are part of the district they were carved from,
        and Andhra Pradesh still has its 13 older districts.
      </p>
    </div>
  );
}
