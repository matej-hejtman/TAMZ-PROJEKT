import { Timestamp } from 'firebase/firestore';

export type UserPreferences = {
    font: 'default' | 'openDyslexic';
    fontSize: number;
    colorScheme: 'light' | 'dark' | 'sepia';
    rsvpWpm: number;
    ttsRate: number;
}

export type Section = {
    id: string;
    title: string;
    level: number;
    pageStart: number;
    pageEnd: number;
    rawText: string;
    processed: boolean;
    summary?: string;
    ketTerms?: string[];
}

export type PdfDocument = {
    id: string;
    userId: string;
    title: string;
    author: string;
    fileURL: string;
    coverURL?: string;
    coverUrl?: string; // legacy docs
    fileSize: number;
    pageCount: number;
    uploadedAt: Timestamp;
    lastOpenedAt: Timestamp;
    lastOpenedPage: number;
    readingProgress: number; // v procentech
    redingProgress?: number; // legacy docs
    sections: Section[];
}

export type Card = {
    id: string;
    sectionId: string;
    pdfId: string;
    userId: string;
    front: string;
    back: string;
    hint?: string;
    createdAt: Timestamp;
    nextreview: Timestamp;
    interval: number;
    repetitions: number;
    easeFactor: number;
}

export type Question = {
    id: string;
    sectionId: string;
    pdfId: string;
    userId: string;
    text: string;
    type: 'multiple_choice' | 'true_false';
    options?: string[]; // jen pro multi-choice
    correctAnswer: string;
    explanation?: string;
    createdAt: Timestamp;
}

export type Test = {
    id: string;
    pdfId: string;
    userId: string;
    questionIds: string[];
    score?: number;
    completedAt?: Timestamp;
    createdAt: Timestamp;
}

export type LLMOutput = {
    summary: string;
    keyTerms: string[];
    cards: {
        front: string;
        back: string;
        hint?: string;
    }[];
    questions: {
        text: string;
        type: 'multiple_choice' | 'true_false';
        options?: string[]; // jen pro multi-choice
        correctAnswer: boolean;
        explanation?: string;
    }[];
}
