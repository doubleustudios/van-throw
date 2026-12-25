import { nextRandom } from './random.ts';

export type Operation = 'add' | 'subtract';

export interface QuestionOptions {
  operation: Operation;
  /** The largest number the child meets: the total, or the number taken from. */
  largest: number;
}

export interface Question {
  a: number;
  b: number;
  operation: Operation;
  answer: number;
  /** Three different numbers in a mixed order. One is the answer. */
  choices: readonly [number, number, number];
}

/** Makes a question. The same options and seed always make the same one. */
export function makeQuestion({ operation, largest }: QuestionOptions, seed: number): Question {
  if (!Number.isInteger(largest) || largest < 1) {
    throw new RangeError(`The largest number must be a whole number from 1 up, not ${largest}.`);
  }
  let current = seed;
  const whole = (max: number) => {
    const next = nextRandom(current);
    current = next.seed;
    return Math.floor(next.value * (max + 1));
  };

  // The bigger number is picked first, so neither a total nor an answer can
  // leave the range the game asked for.
  const total = 1 + whole(largest - 1);
  const part = whole(total);
  const [a, b, answer] = operation === 'add' ? [part, total - part, total] : [total, part, total - part];

  // Wrong answers sit close to the right one, so guessing by size is no help.
  const top = Math.max(largest, 2);
  const near: number[] = [];
  for (let distance = 1; near.length < 4; distance += 1) {
    if (answer - distance >= 0) near.push(answer - distance);
    if (answer + distance <= top) near.push(answer + distance);
    if (distance > top) break;
  }
  const first = near.splice(whole(near.length - 1), 1)[0]!;
  const second = near.splice(whole(near.length - 1), 1)[0]!;

  const choices: [number, number, number] = [first, second, answer];
  for (let index = choices.length - 1; index > 0; index -= 1) {
    const other = whole(index);
    [choices[index], choices[other]] = [choices[other]!, choices[index]!];
  }
  return { a, b, operation, answer, choices };
}

export const isSameSum = (one: Question, two: Question) =>
  one.a === two.a && one.b === two.b && one.operation === two.operation;

/** '3 + 4', with a real minus sign. */
export const sumText = ({ a, b, operation }: Question) => `${a} ${operation === 'add' ? '+' : '−'} ${b}`;

/** '3 plus 4', for reading aloud. */
export const sumSpoken = ({ a, b, operation }: Question) =>
  `${a} ${operation === 'add' ? 'plus' : 'take away'} ${b}`;
