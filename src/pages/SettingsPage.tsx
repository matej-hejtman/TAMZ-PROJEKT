import { useHistory } from 'react-router-dom';
import { IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonItem, IonLabel, IonSegment, IonSegmentButton, IonRange, IonButton, IonButtons, IonText } from '@ionic/react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { UsePreferences } from '../hooks/usePreferences';

const SettingsPage: React.FC = () => {
  const history = useHistory();
  const { user } = useAuth();
  const { preferences, savePreferences } = UsePreferences(user?.uid);

  const handleLogout = async () => {
    await signOut(auth);
    history.replace('/login');
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()}>Back</IonButton>
          </IonButtons>
          <IonTitle>Settings</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        {user && (
          <IonItem lines="none">
            <IonText color="medium">
              <small>Logged-in as: {user.email}</small>
            </IonText>
          </IonItem>
        )}

        <IonItem>
          <IonLabel>Font</IonLabel>
        </IonItem>
        <IonSegment
          value={preferences.font}
          onIonChange={e => savePreferences({ ...preferences, font: e.detail.value as any })}
        >
          <IonSegmentButton value="default">
            <IonLabel>Default</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="opendyslexic">
            <IonLabel>OpenDyslexic</IonLabel>
          </IonSegmentButton>
        </IonSegment>

        <IonItem>
          <IonLabel>Text size: {preferences.fontSize}px</IonLabel>
          <IonRange
            min={14}
            max={22}
            step={1}
            value={preferences.fontSize}
            onIonChange={e => savePreferences({ ...preferences, fontSize: e.detail.value as number })}
          />
        </IonItem>

        <IonItem>
          <IonLabel>Color Scheme</IonLabel>
        </IonItem>
        <IonSegment
          value={preferences.colorScheme}
          onIonChange={e => savePreferences({ ...preferences, colorScheme: e.detail.value as any })}
        >
          <IonSegmentButton value="light">
            <IonLabel>Light</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="dark">
            <IonLabel>Dark</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="sepia">
            <IonLabel>Sepia</IonLabel>
          </IonSegmentButton>
        </IonSegment>

        <IonItem>
          <IonLabel>RSVP speed: {preferences.rsvpWpm} words/min</IonLabel>
          <IonRange
            min={100}
            max={500}
            step={10}
            value={preferences.rsvpWpm}
            onIonChange={e => savePreferences({ ...preferences, rsvpWpm: e.detail.value as number })}
          />
        </IonItem>

        <IonItem>
          <IonLabel>TTS speed: {preferences.ttsRate.toFixed(1)}×</IonLabel>
          <IonRange
            min={0.5}
            max={2.0}
            step={0.1}
            value={preferences.ttsRate}
            onIonChange={e => savePreferences({ ...preferences, ttsRate: e.detail.value as number })}
          />
        </IonItem>

        <div style={{ marginTop: '32px' }}>
          <IonButton expand="block" color="danger" onClick={handleLogout}>
            Sign out
          </IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SettingsPage;