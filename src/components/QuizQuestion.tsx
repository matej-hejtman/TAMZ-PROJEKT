import { useState } from 'react';
import { IonButton, IonText, IonCard, IonCardContent } from '@ionic/react';
import { Question } from '../types';
import { multiFactor } from 'firebase/auth';

interface Props {
  question: Question;
  onAnswer: (isCorrect: boolean) => void;
}

const QuizQuestion: React.FC<Props> = ({ question, onAnswer }) => {
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

    const handleAnswer = (answer : string) => {
        if (selectedAnswer !== null) return;
        setSelectedAnswer(answer);
        onAnswer(answer === question.correctAnswer);
    };

    const getButtonColor = (option: string) => {
        if (selectedAnswer === null) return 'medium';
        if (option === question.correctAnswer) return 'success';
        if (option === selectedAnswer) return 'danger';

        return 'medium';
    };

    return (
        <IonCard>
            <IonCardContent>
                <IonText>
                    <h2>
                        {question.text}
                    </h2>
                </IonText>

                <div style={{marginTop: '16px'}}>
                    {
                        question.type === 'multiple_choice' && question.options && (
                            <div style={{ 
                                display: 'flex', 
                                flexDirection: 'column', 
                                gap: '8px' 
                                }}
                            >
                                {question.options.map(option => (
                                    <IonButton
                                        key={option}
                                        expand="block"
                                        fill="outline"
                                        color={getButtonColor(option)}
                                        disabled={selectedAnswer !== null}
                                        onClick={() => handleAnswer(option)}
                                    >
                                        {option}
                                    </IonButton>
                                ))}
                            </div>
                        )
                    }
                    {
                        question.type === 'true_false' && (
                            <div
                                style={{
                                    display: 'flex',
                                    gap: '8px',
                                }}
                            >
                                <IonButton
                                    expand='block'
                                    style={{ flex: 1}}
                                    color={getButtonColor('true')}
                                    disabled={selectedAnswer !== null}
                                    onClick={() => handleAnswer('true')}
                                >
                                    True
                                </IonButton>
                                <IonButton
                                    expand='block'
                                    style={{ flex: 1}}
                                    color={getButtonColor('false')}
                                    disabled={selectedAnswer !== null}
                                    onClick={() => handleAnswer('false')}
                                >
                                    False
                                </IonButton>
                            </div>
                        )
                    }
                </div>

                {
                    selectedAnswer !== null && question.explanation && (
                        <div
                            style={{marginTop: '16px'}}
                        >
                            <IonText color={selectedAnswer === question.correctAnswer ? 'success' : 'danger'}>
                                <p>
                                    <strong>
                                        {selectedAnswer === question.correctAnswer ? 'Correct' : 'Wrong'}
                                    </strong>
                                </p>
                            </IonText>
                            <IonText>
                                <p>
                                    {question.explanation}
                                </p>
                            </IonText>
                        </div>
                    )
                }
            </IonCardContent>
        </IonCard>
    );
};

export default QuizQuestion;
