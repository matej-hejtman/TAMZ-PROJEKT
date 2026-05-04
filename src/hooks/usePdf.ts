import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PdfDocument } from '../types';

export function usePdf(pdfId : string) {
    const [pdf, setPdf] = useState<PdfDocument | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if(!pdfId) return;

        const unsubscribe = onSnapshot(
            doc(db, 'pdfs', pdfId), (snapshot) => {
                if (snapshot.exists()) {
                    setPdf(
                        {
                            id: snapshot.id,
                            ...snapshot.data() 
                        } as PdfDocument
                    );
                } else {
                    setError('PDF Not Found');
                }

                setLoading(false);
            },
            (err) => {
                setError(err.message);
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [pdfId]);

    return {pdf, loading, error};
}