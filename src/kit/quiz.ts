import type { Dialogs } from './dialogs.ts';
import { button, progressBar, row, text } from './parts.ts';
import { isSameSum, makeQuestion, sumSpoken, sumText, type Question, type QuestionOptions } from './quiz-question.ts';
import { freshSeed } from './random.ts';

export interface QuizResult {
  /** False when the player left before the end. */
  completed: boolean;
  /** Questions answered right. Equals `questions` when completed. */
  right: number;
  wrong: number;
}

export interface QuizOptions extends QuestionOptions {
  /** How many questions to get right. A wrong answer brings a new question. */
  questions: number;
  onFinish: (result: QuizResult) => void;
  /** Set this to get the same questions every time. */
  seed?: number;
}

export interface QuizTools {
  dialogs: Dialogs;
  /** Makes the read-aloud button for whatever the quiz is showing. */
  readAloud: (words: () => string) => HTMLButtonElement;
  onRight?: () => void;
  onWrong?: () => void;
}

/** Opens the maths quiz over the game, which is paused until it closes. */
export function openQuiz(tools: QuizTools, options: QuizOptions): void {
  const { questions } = options;
  if (!Number.isInteger(questions) || questions < 1) {
    throw new RangeError(`A quiz needs at least one question, not ${questions}.`);
  }
  let seed = options.seed ?? freshSeed();
  let question = makeQuestion(options, seed);
  let right = 0;
  let wrong = 0;
  let words = '';

  const progress = progressBar('Questions done');
  const readAloud = tools.readAloud(() => words);

  const newQuestion = () => {
    const last: Question = question;
    // Not the same sum twice in a row, when there are others to ask.
    for (let attempt = 0; attempt < 20; attempt += 1) {
      seed += 1;
      question = makeQuestion(options, seed);
      if (!isSameSum(question, last)) return;
    }
  };

  const ask = (): [string, HTMLElement[], HTMLElement] => {
    const [first, second, third] = question.choices;
    words = `What is ${sumSpoken(question)}? Is it ${first}, ${second}, or ${third}?`;
    const choices = question.choices.map((choice) => {
      const element = button({ label: String(choice), onPress: () => answer(choice) });
      element.classList.add('quiz-choice');
      return element;
    });
    const leave = button({ label: 'Stop', kind: 'plain', onPress: () => dialog.close() });
    return [
      'What is the answer?',
      [progress.element, text('p', `${sumText(question)} = ?`, 'quiz-sum'), row(...choices), row(readAloud, leave)],
      choices[0]!,
    ];
  };

  const answer = (choice: number) => {
    const correct = choice === question.answer;
    const sum = `${sumText(question)} = ${question.answer}`;
    const spoken = `${sumSpoken(question)} is ${question.answer}`;
    if (correct) {
      right += 1;
      progress.set(right / questions);
      tools.onRight?.();
    } else {
      wrong += 1;
      tools.onWrong?.();
    }
    const done = right === questions;
    const title = correct ? 'Yes, that’s right!' : 'Good try!';
    words = correct
      ? `Yes, that's right! ${spoken}.`
      : `Good try! The answer is ${question.answer}. ${spoken}. Here comes another one.`;
    const next = button({
      label: done ? 'Finish' : 'Next question',
      kind: 'go',
      icon: 'play',
      onPress: () => {
        if (done) {
          dialog.close();
          return;
        }
        newQuestion();
        dialog.update(...ask());
      },
    });
    dialog.update(
      title,
      [
        progress.element,
        text('p', sum, 'quiz-sum'),
        correct ? null : text('p', `The answer is ${question.answer}. Let’s try another one.`),
        row(readAloud, next),
      ],
      next,
    );
  };

  const [title, content] = ask();
  const dialog = tools.dialogs.open({
    title,
    content,
    onClose: () => options.onFinish({ completed: right === questions, right, wrong }),
  });
}
