import { useState, useEffect, cache } from 'react';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserPreferences } from '../types';

const DEFAULT_PREFS: UserPreferences = {
    font: 'default',
    fontSize: 16,
    colorScheme: 'light',
    rsvpWpm: 200,
    ttsRate: 1.0,
};

export function applyPreferences(prefs: UserPreferences) {
    const body = document.body;

    body.classList.remove('sepia');

    if(prefs.colorScheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }

    if(prefs.colorScheme === 'sepia') {
        body.classList.add('sepia');
    }

    body.classList.toggle('opendyslexic', prefs.font === 'openDyslexic');

    document.documentElement.style.setProperty('--ion-font-size', `${prefs.fontSize}px`);
}


export function UsePreferences(userId: string | undefined) {
    const [preferences , setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);

    useEffect(() => {
        if (!userId) return;

        const cached = localStorage.getItem('preferences');

        if(cached) {
            const parsed = JSON.parse(cached);
            setPreferences(parsed);
            applyPreferences(parsed);
        }

        getDoc(doc(db, 'users', userId)).then(snap => {
            if (snap.exists() && snap.data().preferences) {
                const prefs = snap.data().preferences as UserPreferences;

                setPreferences(prefs);
                applyPreferences(prefs);
                localStorage.setItem('preferences', JSON.stringify(prefs));
            }
        });
    }, [userId]);

    const savePreferences = async (newPrefs: UserPreferences) => {
        setPreferences(newPrefs);
        applyPreferences(newPrefs);

        localStorage.setItem('preferences', JSON.stringify(newPrefs));

        if (userId) {
            await updateDoc(doc(db, 'users', userId), {preferences: newPrefs});
        }
    };

    return {preferences, savePreferences};
}