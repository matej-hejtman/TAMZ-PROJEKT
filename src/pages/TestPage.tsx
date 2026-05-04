import { useState, useEffect } from 'react';
import { useParams, useHistory } from 'react-router-dom';
import { IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonProgressBar, IonButton, IonText, IonLoading, IonList, IonItem, IonLabel, IonIcon, IonButtons } from '@ionic/react';
import { checkmarkCircle, closeCircle } from 'ionicons/icons';
import { doc, getDoc, getDocs, collection, query, where, updateDoc, serverTimestamp} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Test, Question } from '../types';
import QuizQuestion from '../components/QuizQuestion';

const TestPage: React.FC = () => {
    const { testId } = useParams<{ testId: string }>();
    const history = useHistory();

    const [test, setTest] = useState<Test | null>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [loading, setLoading] = useState(true);

    const [currentIndex, setCurrentIndex] = useState(0);

    const [results, setResults] = useState<Record<string, boolean>>({});

    const [waitingNext, setWaitingNext] = useState(false);

    const [finished, setFinished] = useState(false);

    useEffect(() => {
        const load = async () => {
            try {
                const testSnap = await getDoc(doc(db, 'tests', testId));
                if (!testSnap.exists()) {
                history.replace('/library');
                return;
                }

                const testData = { id: testSnap.id, ...testSnap.data() } as Test;
                setTest(testData);

                const questionDocs = await Promise.all(
                testData.questionIds.map(qId => getDoc(doc(db, 'questions', qId)))
                );

                const qs = questionDocs
                .filter(d => d.exists())
                .map(d => ({ id: d.id, ...d.data() } as Question));

                const shuffled = [...qs].sort(() => Math.random() - 0.5);
                setQuestions(shuffled);
            } catch (err) {
                console.error('Erroe while Loading a Test', err);
            } finally {
                setLoading(false);
            }
        };

        load();
  }, [testId]);

  const handleAnswer = (isCorrect: boolean) => {
    const questionId = questions[currentIndex]?.id;
    if (!questionId) return;

    setResults(prev => ({ ...prev, [questionId]: isCorrect }));
    setWaitingNext(true);
  };

  const handleNext = () => {
    setWaitingNext(false);

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(i => i + 1);
    } else {
      finishTest();
    }
  };

  const finishTest = async () => {
    setFinished(true);

    const correctCount = Object.values(results).filter(Boolean).length;

    if (testId) {
      await updateDoc(doc(db, 'tests', testId), {
        score: correctCount,
        completedAt: serverTimestamp(),
      });
    }
  };

  if (loading) return <IonLoading isOpen message="Loading Test ..." />;

  if (finished) {
    const correctCount = Object.values(results).filter(Boolean).length;
    const total = questions.length;
    const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    return (
      <IonPage>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Test Results</IonTitle>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          <div style={{ textAlign: 'center', padding: '32px' }}>
            <IonText>
              <h1>{correctCount} / {total}</h1>
              <h2>{percentage}%</h2>
              <p>
                {percentage >= 80 ? 'Great!' :
                 percentage >= 60 ? 'Good!' :
                 'You need more practice :)'}
              </p>
            </IonText>
          </div>

          <IonList>
            {questions.map(q => {
              const isCorrect = results[q.id];
              return (
                <IonItem key={q.id}>
                  <IonIcon
                    slot="start"
                    icon={isCorrect ? checkmarkCircle : closeCircle}
                    color={isCorrect ? 'success' : 'danger'}
                  />
                  <IonLabel>
                    <h3>{q.text}</h3>
                    {!isCorrect && (
                      <p>Correct Answer: {q.correctAnswer}</p>
                    )}
                  </IonLabel>
                </IonItem>
              );
            })}
          </IonList>

          <IonButton expand="block" onClick={() => history.goBack()}>
            Back to Book
          </IonButton>
        </IonContent>
      </IonPage>
    );
  }

  const currentQuestion = questions[currentIndex];

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()}>Back</IonButton>
          </IonButtons>
          <IonTitle>Question {currentIndex + 1} / {questions.length}</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <IonProgressBar value={currentIndex / questions.length} />

        {currentQuestion && (
          <QuizQuestion
            question={currentQuestion}
            onAnswer={handleAnswer}
          />
        )}

        {waitingNext && (
          <div style={{ marginTop: '16px' }}>
            <IonButton expand="block" onClick={handleNext}>
              {currentIndex < questions.length - 1 ? 'Next Question ▶' : 'Show Results'}
            </IonButton>
          </div>
        )}
      </IonContent>
    </IonPage>
  );
};

export default TestPage;