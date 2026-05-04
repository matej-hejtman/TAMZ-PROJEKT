import { useState, useEffect, useMemo } from 'react';
import { IonModal, IonButton, IonText, IonRange, IonLabel, IonItem, IonToolbar } from '@ionic/react';

interface Props {
    isOpen: boolean;
    text: string;
    wpm: number;
    onClose: () => void;
    onWpmChange: (wpm: number) => void;
}

const RsvpOverlay: React.FC<Props> = ({ isOpen, text, wpm, onClose, onWpmChange }) => {

    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(false);

    const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);

    useEffect(() => {
        if (!playing || index >= words.length) {
            if (index >= words.length) setPlaying(false);
            return;
        }

        const delay = Math.round(60000 / wpm) // ms na jedno slovo
        const id = setTimeout(() => setIndex(i => i + 1), delay);
        return () => clearTimeout(id);

    }, [playing, index, wpm, words.length])

    useEffect(() => {
        if (isOpen) {
            setIndex(0);
            setPlaying(false);
        }
    }, [isOpen, text]);

    const currentWord = words[index] || '';

    // ORP (Optimal Recognition Point) toto je super pro cteni, hlavne pro dyslektiky
    // vypada to asi nejak takhle: ahOj, jAk, sE, mAs?
    const orpIndex = Math.ceil(currentWord.length / 3);
    const wordStart = currentWord.slice(0, orpIndex);
    const wordEnd = currentWord.slice(orpIndex);

  return (
        <IonModal isOpen={isOpen} onDidDismiss={onClose}>
            <IonToolbar>
                <IonButton slot='end' onClick={onClose} fill='clear'>
                    Close
                </IonButton>
            </IonToolbar>

            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '60%',
                    padding: '32px',
                }}
            >
                <IonText>
                    <div
                        style={{
                            fontSize: '2.5rem',
                            fontFamily: 'monospace',
                            letterSpacing: '2px',
                        }}
                    >
                        <span
                            style={{
                                fontWeight: 'bold',
                                color: 'var(--ion-color-primary)'
                            }}
                        >
                            {wordStart}
                        </span>
                        <span>
                            {wordEnd}
                        </span>
                    </div>
                </IonText>

                <IonText>
                    <small>
                        {index + 1} / {words.length}
                    </small>
                </IonText>
            </div>

            <div style={{padding: '16px'}}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '16px' }}>
                    <IonButton onClick={() => setIndex(i => Math.max(0, i - 5))}>
                        ◀◀
                    </IonButton>
                    <IonButton onClick={() => setPlaying(p => !p)}>
                        {playing ? '⏸' : '▶'}
                    </IonButton>
                    <IonButton onClick={() => setIndex(i => Math.min(0, i + 5))}>
                        ▶▶
                    </IonButton>
                </div>
                <IonItem>
                    <IonLabel>Speed: {wpm} words/min</IonLabel>
                    <IonRange
                        min={100}
                        max={500}
                        step={10}
                        value={wpm}
                        onIonChange={e => onWpmChange(e.detail.value as number)}
                    />
                </IonItem>
            </div>
        </IonModal>
    );
};

export default RsvpOverlay;
