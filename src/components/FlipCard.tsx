import { useState } from 'react';
import { IonButton, IonCard, IonCardContent, IonText } from '@ionic/react';
import { Card } from '../types';

interface Props {
  card: Card;
  onRate: (card: Card, rating: 1 | 2 | 4 | 5) => void;
}

const FlipCard: React.FC<Props> = ({card, onRate}) => {

    const [flipped, setFlipped] = useState(false);

    return (

        <div style={{
            textAlign: 'center',
            padding: '16px'
            }}>
            
            <div 
                style={{
                    perspective: '1000px',
                    height: '200px',
                    cursor: 'pointer',
                    marginBottom: '16px',
                }}
                
                onClick={() => setFlipped(f => !f)}
            >
                <div
                    style={{
                        position: 'relative',
                        width: '100%',
                        height: '100%',
                        transformStyle: 'preserve-3d',
                        transition: 'transform 0.5s',
                        transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    }}
                >
                    <IonCard 
                        style={{
                            position: 'absolute',
                            width: '100%',
                            height: '100%',
                            backfaceVisibility: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: 0,
                        }}
                    >
                        <IonCardContent>
                            <IonText>
                                <h2>
                                    {card.front}
                                </h2>
                            </IonText>
                                {
                                    card.hint && 
                                    <p>
                                        <em>Hint: {card.hint}</em>
                                    </p>
                                }
                                <p>
                                    <small>
                                        Tap to see the Answer.
                                    </small>
                                </p>
                        </IonCardContent>
                    </IonCard>

                    <IonCard 
                        style = {{
                            position: 'absolute',
                            width: '100%',
                            height: '100%',
                            backfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: 0,
                        }}
                    >
                        <IonCardContent>
                            <IonText>
                                <h2>
                                    {card.back}
                                </h2>
                            </IonText>
                        </IonCardContent>
                    </IonCard>
                </div>
            </div>
            {
                flipped && (
                    <div>
                        <IonButton color='danger' onClick={() => {onRate(card, 1); setFlipped(false);}}> 
                            Again
                        </IonButton>
                        <IonButton color='warning' onClick={() => {onRate(card, 2); setFlipped(false);}}> 
                            Hard
                        </IonButton>
                        <IonButton color='success' onClick={() => {onRate(card, 4); setFlipped(false);}}> 
                            Good
                        </IonButton>
                        <IonButton color='primary' onClick={() => {onRate(card, 5); setFlipped(false);}}> 
                            Easy
                        </IonButton>
                    </div>
                )
            }
        </div>


    );
};

export default FlipCard;
