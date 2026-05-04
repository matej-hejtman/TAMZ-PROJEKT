import { Timestamp } from 'firebase/firestore';
import { Card } from '../types';

/**
 * Co je SM-2??
 * 
 * SM-2 algoritmus vypočíta novy interval opakovani na zaklade hodnoceni. Vychazim z algoritymu pouzivany na platform Ankii, kterou vyuzivam na uceni
 *
 * Hodnoceni:
 * 1 = Znovu (nevím vůbec)
 * 2 = Tezke (s obtížemi)
 *
 * 3 BY MOHLO BYT NEUTRAL ale chceme rozdelit bad od good
 *
 * 4 = Dobre (vzpomněl jsem si)
 * 5 = Snadné (okamžitě)
 *
 * Vrací nová data pro aktualizaci karty ve Firestore.
 */


export function sm2(card: Card, rating: 1 | 2 | 4 | 5) : Partial<Card> {
    const q = rating - 1;


    // toto je proste vypocet ease factoru cim horsi ehodnoceni, tim nizsi easeFactor a minimum je 1.3 jednoduse aby se to nerozbilo
    const ef = Math.max(
        1.3, card.easeFactor + 0.1 - (4 - q) * (0.08 + (4 - q) * 0.02)
    );

    // reset supesnych pri spatnem opakovani
    const reps = rating <= 2 ? 0 : card.repetitions + 1;

    // 1. opakovani - 1 den
    // 2. opakovani - 6 dni
    // dalsi... opakovani - interval * easeFactor

    let interval: number;

    if (reps === 0) {
        interval = 1;
    } else if (reps === 1) {
        interval = 6;
    } else {
        interval = Math.round(card.interval * ef);
    }

    const next = new Date();
    next.setDate(next.getDate() + interval);

    return {
        easeFactor: ef,
        repetitions: reps,
        interval,
        nextreview: Timestamp.fromDate(next),
    }
};
