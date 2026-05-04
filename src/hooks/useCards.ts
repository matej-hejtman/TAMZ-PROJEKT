import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Card } from '../types';

export function useCards(pdfId: string, userId: string) {
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!pdfId || !userId) {
            setCards([]);
            setLoading(false);
            return;
        }
        
        const q = query(
            collection(db, 'cards'),
            where('pdfId', '==', pdfId),
            where('userId', '==', userId)
        );

        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const data = snapshot.docs.map(d => (
                {
                    id: d.id,
                    ...d.data()
                } as Card
                ));
                data.sort((a, b) => {
                    const aTime = a.nextreview?.toMillis?.() ?? 0;
                    const bTime = b.nextreview?.toMillis?.() ?? 0;
                    return aTime - bTime;
                });
                setCards(data);
                setLoading(false);
            },
            (err) => {
                console.error('Failed to load cards:', err);
                setCards([]);
                setLoading(false);
            }
        );
    
        return unsubscribe;

    }, [pdfId, userId]);

    return {cards, loading};
}
