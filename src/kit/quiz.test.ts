import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDialogs } from './dialogs.ts';
import { createHold } from './hold.ts';
import { iconButton } from './parts.ts';
import { makeQuestion, sumSpoken, sumText, type Operation } from './quiz-question.ts';
import { openQuiz, type QuizResult } from './quiz.ts';

describe('makeQuestion', () => {
  const operations: Operation[] = ['add', 'subtract'];

  it.each(operations.flatMap((operation) => [1, 2, 3, 5, 10, 20, 100].map((largest) => ({ operation, largest }))))(
    'always asks a fair question: $operation up to $largest',
    (options) => {
      for (let seed = 0; seed < 500; seed += 1) {
        const { a, b, answer, choices } = makeQuestion(options, seed);
        expect(options.operation === 'add' ? a + b : a - b).toBe(answer);
        expect(Math.min(a, b, answer, ...choices)).toBeGreaterThanOrEqual(0);
        expect(Math.max(a, b, answer)).toBeLessThanOrEqual(options.largest);
        expect(choices).toHaveLength(3);
        expect(new Set(choices).size).toBe(3);
        expect(choices.filter((choice) => choice === answer)).toHaveLength(1);
      }
    },
  );

  it('is the same every time for the same seed', () => {
    const options = { operation: 'add', largest: 10 } as const;
    expect(makeQuestion(options, 42)).toEqual(makeQuestion(options, 42));
    expect(makeQuestion(options, 42)).not.toEqual(makeQuestion(options, 43));
  });

  it('puts the answer in every place, and asks many different sums', () => {
    const places = new Set<number>();
    const sums = new Set<string>();
    for (let seed = 0; seed < 300; seed += 1) {
      const question = makeQuestion({ operation: 'subtract', largest: 10 }, seed);
      places.add(question.choices.indexOf(question.answer));
      sums.add(sumText(question));
    }
    expect(places.size).toBe(3);
    expect(sums.size).toBeGreaterThan(40);
  });

  it('refuses a largest number that makes no sense', () => {
    for (const largest of [0, -3, 2.5, Number.NaN]) {
      expect(() => makeQuestion({ operation: 'add', largest }, 1)).toThrow(RangeError);
    }
  });

  it('is written and spoken clearly', () => {
    const question = { a: 7, b: 2, operation: 'subtract', answer: 5, choices: [5, 4, 6] } as const;
    expect(sumText(question)).toBe('7 − 2');
    expect(sumSpoken(question)).toBe('7 take away 2');
  });
});

describe('openQuiz', () => {
  let onFinish: ReturnType<typeof vi.fn<(result: QuizResult) => void>>;
  let words: () => string;
  const pause = vi.fn();
  const resume = vi.fn();

  const page = () => document.querySelector<HTMLElement>('[role=dialog]')!;
  const press = (label: string) =>
    [...page().querySelectorAll('button')].find((element) => element.textContent === label)!.click();
  const sum = () => page().querySelector('.quiz-sum')!.textContent!;
  const answer = () => {
    const [, a, sign, b] = /^(\d+) (.) (\d+)/.exec(sum())!;
    return sign === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
  };
  const choices = () => [...page().querySelectorAll('.quiz-choice')].map((element) => Number(element.textContent));

  beforeEach(() => {
    document.body.replaceChildren();
    onFinish = vi.fn();
    pause.mockClear();
    resume.mockClear();
    const dialogs = createDialogs({ parent: document.body, behind: [], hold: createHold(pause, resume) });
    const readAloud = (from: () => string) => {
      words = from;
      return iconButton({ icon: 'speak', label: 'Read aloud', onPress: () => undefined });
    };
    openQuiz({ dialogs, readAloud }, { operation: 'add', largest: 10, questions: 2, seed: 7, onFinish });
  });

  it('pauses the game, asks, and tells the game when it is finished', () => {
    expect(pause).toHaveBeenCalledTimes(1);
    press(String(answer()));
    expect(page().textContent).toContain('that’s right');
    press('Next question');
    press(String(answer()));
    expect(onFinish).not.toHaveBeenCalled();
    press('Finish');
    expect(onFinish).toHaveBeenCalledExactlyOnceWith({ completed: true, right: 2, wrong: 0 });
    expect(resume).toHaveBeenCalledTimes(1);
    expect(page()).toBeNull();
  });

  it('shows the right answer after a wrong one, then asks something new', () => {
    const before = sum();
    const right = answer();
    press(String(choices().find((choice) => choice !== right)));
    expect(page().textContent).toContain('Good try!');
    expect(page().textContent).toContain(`The answer is ${right}`);
    expect(words()).toContain(`The answer is ${right}`);
    press('Next question');
    expect(sum()).not.toBe(before);

    press(String(answer()));
    press('Next question');
    press(String(answer()));
    press('Finish');
    expect(onFinish).toHaveBeenCalledExactlyOnceWith({ completed: true, right: 2, wrong: 1 });
  });

  it('can read out each question with its three answers', () => {
    const [first, second, third] = choices();
    expect(words()).toMatch(/^What is \d+ plus \d+\?/);
    expect(words()).toContain(`${first}, ${second}, or ${third}?`);
  });

  it('can be left early', () => {
    press('Stop');
    expect(onFinish).toHaveBeenCalledExactlyOnceWith({ completed: false, right: 0, wrong: 0 });
  });
});
