import { useState } from 'react';
import { useHistory } from 'react-router-dom';
import { IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonItem, IonLabel, IonInput, IonButton, IonText, IonLoading, IonAlert } from '@ionic/react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

const LoginPage: React.FC = () => {
    const history = useHistory();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSignUp, setIsSignUp] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [resetSent, setResetSent] = useState(false);

    const ensureUserDoc = async (uid: string, email: string | null) => {
        const userRef = doc(db, 'users', uid);
        await setDoc(userRef, {
        email: email || '',
        createdAt: serverTimestamp(),
        preferences: {
            font: 'default',
            fontSize: 16,
            colorScheme: 'light',
            rsvpWpm: 250,
            ttsRate: 1.0,
        },
        }, { merge: true }); // DULEZITE !!! neprepise data, proto merge
    };

    const handleEmailAuth = async () => {
        if (!email || !password) {
            setError('Fill out valid email and password!');
            return;
        }

        setLoading(true);
        setError('');

        try {
            if (isSignUp) { // Registrace
                const cred = await createUserWithEmailAndPassword(auth, email, password);
                await ensureUserDoc(cred.user.uid, cred.user.email);
            } else { // Prihlaseni
                await signInWithEmailAndPassword(auth, email, password);
            }

            history.replace('/library');

        } catch (err: any) {
            const code = err.code || '';
            if (code === 'auth/user-not-found' || code === 'auth/wrong-password') {
                setError('Wrong email or password');
            } else if (code === 'auth/email-already-in-use') {
                setError('email already registered');
            } else if (code === 'auth/weak-password') {
                setError('Weak password, it has to have at least 6 characters');
            } else {
                setError(err.message);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleGoogle = async () => {
        setLoading(true);
        setError('');

        try {
            const provider = new GoogleAuthProvider();
            const cred = await signInWithPopup(auth, provider);
            await ensureUserDoc(cred.user.uid, cred.user.email);
            history.replace('/library');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleReset = async () => {
        if (!email) {
            setError('Fill out an email to reset password');
            return;
        }

        try {
            await sendPasswordResetEmail(auth, email);
            setResetSent(true);
        } catch (err: any) {
            setError(err.message);
        }

    };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{isSignUp ? 'Sign-up' : 'Log-in'}</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <IonLoading isOpen={loading} message="Stand by..." />

        {error && (
          <IonText color="danger">
            <p>{error}</p>
          </IonText>
        )}

        {resetSent && (
          <IonText color="success">
            <p>Email was sent! Check your email inbox (also try to check spam folder)</p>
          </IonText>
        )}

        <IonItem>
          <IonLabel position="stacked">Email</IonLabel>
          <IonInput
            type="email"
            value={email}
            onIonChange={e => setEmail(e.detail.value || '')}
            placeholder="abc@gmail.com"
          />
        </IonItem>

        <IonItem>
          <IonLabel position="stacked">Password</IonLabel>
          <IonInput
            type="password"
            value={password}
            onIonChange={e => setPassword(e.detail.value || '')}
            placeholder="At least 6 characters"
          />
        </IonItem>

        <div 
            style={{ 
                marginTop: '16px', 
                display: 'flex', 
                flexDirection: 'column', 
                gap: '8px' 
            }}
        >
          <IonButton expand="block" onClick={handleEmailAuth}>
            {isSignUp ? 'Sign-up' : 'Log-in'}
          </IonButton>

          <IonButton expand="block" color="danger" onClick={handleGoogle}>
            Sign in with GOOGLE
          </IonButton>

          <IonButton fill="clear" onClick={() => setIsSignUp(s => !s)}>
            {isSignUp
              ? 'Alredy have an account?'
              : "Don't have an account? Sign-up!"}
          </IonButton>

          {!isSignUp && (
            <IonButton fill="clear" size="small" onClick={handleReset}>
              Forgotten Password
            </IonButton>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LoginPage;


