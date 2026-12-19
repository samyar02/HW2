export type Deck = {
  id: string;
  name: string;
};

export type Flashcard = {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  box: 1 | 2 | 3 | 4 | 5;
  nextReviewAt: number;
};

export type StudySession = {
  deckId: string;
  cardIds: string[];
  currentIndex: number;
  isAnswerVisible: boolean;
  isTimed: boolean;
  correctCount: number;
  incorrectCount: number;
  timeoutCount: number;
  changedBoxCount: number;
  startedAt: number;
};

export type UnfinishedSession = StudySession | null;

export type ClozeSource = {
  id: string;
  deckId: string;
  text: string;
  // Card IDs in the order of the blanks in text.
  blankCardIds: string[];
};
