import { useState, useRef, useEffect } from 'react';
import { IonFooter, IonToolbar, IonButton, IonRange, IonSelect, IonSelectOption, IonLabel, IonItem } from '@ionic/react';

interface Props {
  text: string;
  rate: number;
  onRateChange: (rate: number) => void;
}

const TtsPlayer: React.FC<Props> = ({ text, rate, onRateChange }) => {

    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [selectedVoice, setSelectedVoice] = useState<string>('');
    const [playing, setPlaying] = useState(false);
    const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

    useEffect(() => {
        const loadVoices = () => {
        const available = window.speechSynthesis.getVoices();
        if (available.length > 0) {
            setVoices(available);
            const czech = available.find(v => v.lang.startsWith('cs'));
            setSelectedVoice(czech?.name || available[0]?.name || '');
        }
        };

        loadVoices();
        window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
        return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    }, []);

      const play = () => {
        // !!! DULEZITE: speak() musi byt voláno primo z interakce s userem !!!
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = rate;

        const voice = voices.find(v => v.name === selectedVoice);
        if (voice) utterance.voice = voice;

        utterance.onend = () => setPlaying(false);
        utterance.onerror = () => setPlaying(false);

        utteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
        setPlaying(true);
    };

      const pause = () => {
        window.speechSynthesis.pause();
        setPlaying(false);
    };

    const stop = () => {
        window.speechSynthesis.cancel();
        setPlaying(false);
    };

  return (
    <IonFooter>
        <IonToolbar>
            <div 
                style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px', 
                    padding: '8px' 
                }}
            >

            <IonButton size="small" onClick={playing ? pause : play}>
                {playing ? '⏸' : '▶'}
            </IonButton>
            <IonButton size="small" onClick={stop}>⏹</IonButton>

            {voices.length > 0 && (
                <IonSelect
                value={selectedVoice}
                onIonChange={e => setSelectedVoice(e.detail.value)}
                interface="popover"
                style={{ maxWidth: '150px' }}
                >
                {voices.map(v => (
                    <IonSelectOption key={v.name} value={v.name}>
                    {v.name}
                    </IonSelectOption>
                ))}
                </IonSelect>
            )}

            <IonLabel style={{ minWidth: '60px', fontSize: '0.8rem' }}>
                {rate.toFixed(1)}×
            </IonLabel>
            <IonRange
                min={0.5}
                max={2.0}
                step={0.1}
                value={rate}
                style={{ flex: 1 }}
                onIonChange={e => onRateChange(e.detail.value as number)}
            />
            </div>
        </IonToolbar>
    </IonFooter>
  );
};

export default TtsPlayer;
