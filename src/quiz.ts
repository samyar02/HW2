import type { Flashcard } from '../types';

type QuizCard = Pick<Flashcard, 'id' | 'question' | 'answer'>;

export type QuizAnswer = {
  card: QuizCard;
  submitted: string;
  correct: boolean;
};

export type Quiz = {
  cards: QuizCard[];
  index: number;
  answers: QuizAnswer[];
};

export function startQuiz(cards: readonly Flashcard[], deckId: string): Quiz | null {
  const selected = cards.filter((card) => card.deckId === deckId)
    .map(({ id, question, answer }) => ({ id, question, answer }));
  return selected.length ? { cards: selected, index: 0, answers: [] } : null;
}

export function submitQuiz(quiz: Quiz, index: number, submitted: string): Quiz {
  const card = quiz.cards[quiz.index];
  if (!card || quiz.index !== index || quiz.answers[index]) return quiz;
  return {
    ...quiz,
    answers: [...quiz.answers, { card, submitted, correct: submitted.trim() === card.answer.trim() }],
  };
}

export function advanceQuiz(quiz: Quiz, index: number): Quiz {
  if (quiz.index !== index || !quiz.answers[index]) return quiz;
  return { ...quiz, index: quiz.index + 1 };
}
