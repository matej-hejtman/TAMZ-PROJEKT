# LearnPDF — Kompletní vývojový návod (krok za krokem)

> Tento dokument tě provede celým vývojem od nuly až po funkční aplikaci.
> CSS a vzhled záměrně ignorujeme — soustředíme se výhradně na funkčnost.
> Předpoklad: Máš VS Code s Ionic Extension, Node.js a npm.

---

## ČÁST 0: Příprava prostředí

### 0.1 Vytvoření projektu v Ionic Extension

1. Otevři VS Code.
2. Klikni na ikonu Ionic v levém postranním panelu.
3. Vyber **"New Project"** → **React** → pojmenuj ho `learnpdf`.
4. Zvol složku, kam se projekt uloží.
5. Počkej, než Ionic Extension stáhne šablonu a nainstaluje základní závislosti.
6. Otevři terminál ve VS Code (`Ctrl+`` `) a přejdi do složky projektu:

```bash
cd learnpdf
```

### 0.2 Instalace závislostí

Spusť tyto příkazy jeden po druhém. Každý nainstaluje konkrétní knihovnu:

```bash
# Firebase — autentizace, databáze, úložiště
npm install firebase

# react-pdf — zobrazení PDF souborů v prohlížeči
npm install react-pdf pdfjs-dist

# idb-keyval — jednoduchý IndexedDB cache pro texty sekcí
npm install idb-keyval
```

### 0.3 Nastavení PDF.js workeru

PDF.js potřebuje "worker" soubor, který zpracovává PDF v pozadí (jinak se nic nenačte).

Otevři soubor `src/main.tsx` (nebo `src/index.tsx` — záleží na šabloně) a **na samotný začátek** přidej:

```tsx
import * as pdfjs from 'pdfjs-dist';
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.js',
  import.meta.url
).toString();
```

Tato řádka říká PDF.js, kde najít worker soubor — Vite ho automaticky zkopíruje při buildu.

### 0.4 Soubor .env.local

Vytvoř soubor `.env.local` v kořeni projektu (vedle `package.json`). Do něj budou ukládány tajné klíče, které se NIKDY nedávají do gitu.

```
VITE_NVIDIA_KEY=tvuj_nvidia_klic_sem
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Hodnoty do Firebase proměnných doplníš v Části 1. Nvidia klíč v Části 7.

### 0.5 Struktura souborů, kterou vytvoříme

Aby bylo jasno, co budeme vytvářet — tohle je finální struktura:

```
src/
├── components/
│   ├── PdfCard.tsx
│   ├── SectionTree.tsx
│   ├── RsvpOverlay.tsx
│   ├── TtsPlayer.tsx
│   ├── FlipCard.tsx
│   └── QuizQuestion.tsx
├── pages/
│   ├── LoginPage.tsx
│   ├── LibraryPage.tsx
│   ├── BookPage.tsx
│   ├── TestPage.tsx
│   └── SettingsPage.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── usePdf.ts
│   ├── useCards.ts
│   └── usePreferences.ts
├── lib/
│   ├── firebase.ts
│   ├── llm.ts
│   ├── sm2.ts
│   └── pdfExtract.ts
└── App.tsx
```

---

## ČÁST 1: Firebase — setup a konfigurace

### 1.1 Vytvoření Firebase projektu

1. Jdi na [https://console.firebase.google.com](https://console.firebase.google.com)
2. Klikni **"Add project"** → pojmenuj ho `learnpdf` → klikej Next a potvrď.
3. Po vytvoření projektu jdi do **Project Settings** (ozubené kolo vlevo nahoře).
4. Scrolluj dolů na **"Your apps"** → klikni na ikonu `</>` (Web app).
5. Pojmenuj app `learnpdf-web` → klikni **Register app**.
6. Firebase ti ukáže konfigurační objekt. Zkopíruj hodnoty do `.env.local`:

```
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=learnpdf-xxxxx.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=learnpdf-xxxxx
VITE_FIREBASE_STORAGE_BUCKET=learnpdf-xxxxx.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123...
```

### 1.2 Zapnutí Authentication

1. V Firebase console klikni na **Authentication** v levém menu.
2. Klikni **"Get started"**.
3. V záložce **Sign-in method** povol:
   - **Email/Password** → Enable → Save
   - **Google** → Enable → vlož svůj projektový email → Save

### 1.3 Vytvoření Firestore databáze

1. Klikni na **Firestore Database** v levém menu.
2. Klikni **"Create database"**.
3. Vyber **"Start in test mode"** (pravidla nastavíme za chvíli).
4. Vyber region nejbližší tobě (např. `europe-west1`).
5. Klikni **Enable**.

### 1.4 Nastavení Security Rules pro Firestore

1. V Firestore klikni na záložku **Rules**.
2. Smaž vše a vlož tato pravidla — každý uživatel vidí jen svá data:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /pdfs/{id} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null;
    }
    match /cards/{id} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null;
    }
    match /questions/{id} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null;
    }
    match /tests/{id} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null;
    }
    match /users/{id} {
      allow read, write: if request.auth != null && request.auth.uid == id;
    }
  }
}
```

3. Klikni **Publish**.

### 1.5 Nastavení Firebase Storage

1. Klikni na **Storage** v levém menu.
2. Klikni **"Get started"** → Start in test mode → Next → Done.
3. Klikni na záložku **Rules** a vlož:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /pdfs/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /covers/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

4. Klikni **Publish**.

### 1.6 CORS pro Firebase Storage (DŮLEŽITÉ!)

Bez tohoto nastavení PDF upload selže kvůli CORS politice prohlížeče.

Potřebuješ nainstalovat Google Cloud SDK (pokud ho nemáš):
- [https://cloud.google.com/sdk/docs/install](https://cloud.google.com/sdk/docs/install)

Poté:

1. Vytvoř soubor `cors.json` v kořeni projektu:

```json
[
  {
    "origin": ["*"],
    "method": ["GET", "POST", "PUT", "DELETE"],
    "maxAgeSeconds": 3600
  }
]
```

2. Přihlas se a nastav CORS (nahraď `TVUJ_BUCKET` skutečným názvem):

```bash
gcloud auth login
gsutil cors set cors.json gs://learnpdf-xxxxx.appspot.com
```

Název bucketu najdeš v Firebase console → Storage → záložka Files, URL začíná `gs://...`.

---

## ČÁST 2: Základní konfigurace aplikace

### 2.1 src/lib/firebase.ts

Vytvoř soubor `src/lib/firebase.ts`. Tento soubor inicializuje Firebase a exportuje všechny služby, které budeme používat v celé aplikaci.

```typescript
// src/lib/firebase.ts

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Konfigurace se načítá z .env.local — nikdy sem nepsat klíče přímo!
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Inicializace Firebase aplikace
const app = initializeApp(firebaseConfig);

// Export jednotlivých služeb pro použití v celé aplikaci
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Zapneme offline podporu — karty budou dostupné i bez internetu
// catch() ignoruje chybu, která nastane pokud je persistence už povolena (jiná záložka)
enableIndexedDbPersistence(db).catch(() => {});
```

### 2.2 Datové typy — src/types.ts

Vytvoř soubor `src/types.ts`. Obsahuje TypeScript typy pro celou aplikaci — definuje strukturu dat.

```typescript
// src/types.ts

import { Timestamp } from 'firebase/firestore';

// Uživatelské preference — ukládají se do Firestore i localStorage
export type UserPreferences = {
  font: 'default' | 'opendyslexic';
  fontSize: number;        // 14–22 px
  colorScheme: 'light' | 'dark' | 'sepia';
  rsvpWpm: number;         // 100–500 slov za minutu
  ttsRate: number;         // 0.5–2.0 rychlost TTS
};

// Sekce PDF — kapitola nebo podkapitola s textem a metadaty
export type Section = {
  id: string;
  title: string;
  level: number;           // 1 = kapitola, 2 = podkapitola
  pageStart: number;
  pageEnd: number;
  rawText: string;         // extrahovaný text stránky
  processed: boolean;      // true pokud LLM již zpracoval
  summary?: string;
  keyTerms?: string[];
};

// PDF dokument uložený ve Firestore
export type PdfDocument = {
  id: string;
  userId: string;
  title: string;
  author: string;
  fileURL: string;         // URL ke stažení z Firebase Storage
  coverURL: string;        // URL náhledového obrázku
  fileSize: number;        // v bytech
  pageCount: number;
  uploadedAt: Timestamp;
  lastOpenedAt: Timestamp;
  lastOpenedPage: number;
  readingProgress: number; // 0–100 procent
  sections: Section[];
};

// Kartička pro opakování (flashcard)
export type Card = {
  id: string;
  sectionId: string;
  pdfId: string;
  userId: string;
  front: string;           // přední strana — otázka nebo pojem
  back: string;            // zadní strana — odpověď nebo definice
  hint?: string;
  createdAt: Timestamp;
  nextReview: Timestamp;   // kdy ji znovu zopakovat (SM-2)
  interval: number;        // počet dní do dalšího opakování
  repetitions: number;     // kolikrát byla opakována
  easeFactor: number;      // faktor snadnosti (začíná 2.5)
};

// Testová otázka
export type Question = {
  id: string;
  sectionId: string;
  pdfId: string;
  userId: string;
  text: string;
  type: 'multiple_choice' | 'true_false';
  options?: string[];      // jen pro multiple_choice: ["A) ...", "B) ...", ...]
  correctAnswer: string;
  explanation?: string;
  createdAt: Timestamp;
};

// Výsledek testu
export type Test = {
  id: string;
  pdfId: string;
  userId: string;
  questionIds: string[];
  score?: number;          // počet správných odpovědí
  completedAt?: Timestamp;
  createdAt: Timestamp;
};

// Výstup LLM zpracování sekce
export type LlmOutput = {
  summary: string;
  keyTerms: string[];
  cards: { front: string; back: string; hint?: string }[];
  questions: {
    text: string;
    type: 'multiple_choice' | 'true_false';
    options?: string[];
    correctAnswer: string;
    explanation?: string;
  }[];
};
```

### 2.3 App.tsx — Routing

Nahraď obsah `src/App.tsx` tímto kódem. Definuje všechny routy aplikace.

```tsx
// src/App.tsx

import { Redirect, Route } from 'react-router-dom';
import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';

import LoginPage from './pages/LoginPage';
import LibraryPage from './pages/LibraryPage';
import BookPage from './pages/BookPage';
import TestPage from './pages/TestPage';
import SettingsPage from './pages/SettingsPage';

// Inicializace Ionic frameworku — musí být zavoláno před renderováním
setupIonicReact();

const App: React.FC = () => (
  <IonApp>
    <IonReactRouter>
      <IonRouterOutlet>
        {/* Přihlašovací stránka */}
        <Route path="/login" component={LoginPage} exact />
        
        {/* Knihovna PDF souborů */}
        <Route path="/library" component={LibraryPage} exact />
        
        {/* Čtení konkrétního PDF — :pdfId je parametr URL */}
        <Route path="/book/:pdfId" component={BookPage} exact />
        
        {/* Průběh testu — :testId je parametr URL */}
        <Route path="/test/:testId" component={TestPage} exact />
        
        {/* Nastavení uživatele */}
        <Route path="/settings" component={SettingsPage} exact />
        
        {/* Výchozí přesměrování na knihovnu */}
        <Redirect exact from="/" to="/library" />
      </IonRouterOutlet>
    </IonReactRouter>
  </IonApp>
);

export default App;
```

---

## ČÁST 3: Hooks (sdílená logika)

Hooks jsou funkce začínající `use` — sdružují logiku, která se opakuje ve více komponentách.

### 3.1 src/hooks/useAuth.ts

Sleduje stav přihlášení uživatele v celé aplikaci.

```typescript
// src/hooks/useAuth.ts

import { useState, useEffect } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';

export function useAuth() {
  // user = přihlášený uživatel nebo null
  // loading = true dokud Firebase neodpoví (aby komponenty nečekaly na null)
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // onAuthStateChanged volá callback kdykoli se změní stav přihlášení
    // Vrací unsubscribe funkci — zavoláme ji při unmount komponenty
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return unsubscribe; // cleanup při unmount
  }, []);

  return { user, loading };
}
```

### 3.2 src/hooks/usePdf.ts

Načítá a sleduje jeden PDF dokument z Firestore v reálném čase.

```typescript
// src/hooks/usePdf.ts

import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PdfDocument } from '../types';

export function usePdf(pdfId: string) {
  const [pdf, setPdf] = useState<PdfDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pdfId) return;

    // onSnapshot = realtime listener — aktualizuje se kdykoli se dokument změní
    const unsubscribe = onSnapshot(
      doc(db, 'pdfs', pdfId),
      (snapshot) => {
        if (snapshot.exists()) {
          // Přidáme id dokumentu k datům (Firestore id není součástí dat)
          setPdf({ id: snapshot.id, ...snapshot.data() } as PdfDocument);
        } else {
          setError('PDF nenalezeno');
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

  return { pdf, loading, error };
}
```

### 3.3 src/hooks/useCards.ts

Načítá kartičky pro konkrétní PDF, seřazené podle data dalšího opakování.

```typescript
// src/hooks/useCards.ts

import { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Card } from '../types';

export function useCards(pdfId: string, userId: string) {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pdfId || !userId) return;

    // Dotaz: karty tohoto PDF, tohoto uživatele, seřazené podle nextReview
    const q = query(
      collection(db, 'cards'),
      where('pdfId', '==', pdfId),
      where('userId', '==', userId),
      orderBy('nextReview', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Card));
      setCards(data);
      setLoading(false);
    });

    return unsubscribe;
  }, [pdfId, userId]);

  return { cards, loading };
}
```

### 3.4 src/hooks/usePreferences.ts

Načítá a ukládá uživatelské preference. Aplikuje je na dokument (font, schéma barev atd.)

```typescript
// src/hooks/usePreferences.ts

import { useState, useEffect } from 'react';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserPreferences } from '../types';

// Výchozí hodnoty preferencí
const DEFAULT_PREFS: UserPreferences = {
  font: 'default',
  fontSize: 16,
  colorScheme: 'light',
  rsvpWpm: 250,
  ttsRate: 1.0,
};

// Aplikuje preference na DOM — mění CSS třídy a proměnné
export function applyPreferences(prefs: UserPreferences) {
  const body = document.body;

  // Barevné schéma
  body.classList.remove('sepia');
  if (prefs.colorScheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  if (prefs.colorScheme === 'sepia') {
    body.classList.add('sepia');
  }

  // Font
  body.classList.toggle('opendyslexic', prefs.font === 'opendyslexic');

  // Velikost písma
  document.documentElement.style.setProperty('--ion-font-size', `${prefs.fontSize}px`);
}

export function usePreferences(userId: string | undefined) {
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);

  // Načtení preferencí při přihlášení
  useEffect(() => {
    if (!userId) return;

    // Nejdříve zkusíme localStorage (rychlejší, funguje offline)
    const cached = localStorage.getItem('preferences');
    if (cached) {
      const parsed = JSON.parse(cached);
      setPreferences(parsed);
      applyPreferences(parsed);
    }

    // Pak načteme z Firestore (aktuální data)
    getDoc(doc(db, 'users', userId)).then(snap => {
      if (snap.exists() && snap.data().preferences) {
        const prefs = snap.data().preferences as UserPreferences;
        setPreferences(prefs);
        applyPreferences(prefs);
        localStorage.setItem('preferences', JSON.stringify(prefs));
      }
    });
  }, [userId]);

  // Uložení změněných preferencí
  const savePreferences = async (newPrefs: UserPreferences) => {
    setPreferences(newPrefs);
    applyPreferences(newPrefs);
    localStorage.setItem('preferences', JSON.stringify(newPrefs));

    if (userId) {
      await updateDoc(doc(db, 'users', userId), { preferences: newPrefs });
    }
  };

  return { preferences, savePreferences };
}
```

---

## ČÁST 4: Pomocné knihovny (lib)

### 4.1 src/lib/pdfExtract.ts

Extrahuje sekce a text z PDF pomocí PDF.js.

```typescript
// src/lib/pdfExtract.ts

import * as pdfjs from 'pdfjs-dist';
import { PDFDocumentProxy } from 'pdfjs-dist';
import { Section } from '../types';

/**
 * Pokusí se detekovat sekce z PDF outline (záložky/bookmarks).
 * Pokud PDF nemá outline, vrátí celý dokument jako jednu sekci.
 */
export async function extractSections(pdfDoc: PDFDocumentProxy): Promise<Section[]> {
  const outline = await pdfDoc.getOutline();

  if (outline && outline.length > 0) {
    const sections: Section[] = [];

    for (let i = 0; i < outline.length; i++) {
      const item = outline[i];

      try {
        // Zjistíme číslo stránky ze záložky
        const dest = await pdfDoc.getDestination(item.dest as string);
        const pageIndex = await pdfDoc.getPageIndex(dest?.[0]);
        const pageStart = pageIndex + 1; // PDF.js indexuje od 0, stránky od 1

        // Konec sekce = začátek další sekce (nebo konec dokumentu)
        let pageEnd = pdfDoc.numPages;
        if (i + 1 < outline.length) {
          const nextDest = await pdfDoc.getDestination(outline[i + 1].dest as string);
          const nextPageIndex = await pdfDoc.getPageIndex(nextDest?.[0]);
          pageEnd = nextPageIndex; // sekce končí těsně před další
        }

        sections.push({
          id: crypto.randomUUID(),
          title: item.title || `Sekce ${i + 1}`,
          level: 1, // outline nemá info o levelu — vše jako level 1
          pageStart,
          pageEnd,
          rawText: '', // text se extrahuje zvlášť
          processed: false,
        });
      } catch {
        // Pokud záložka nemá platný cíl, přeskočíme ji
        continue;
      }
    }

    if (sections.length > 0) return sections;
  }

  // Fallback: PDF nemá záložky — celý dokument jako jedna sekce
  return [{
    id: crypto.randomUUID(),
    title: 'Celý dokument',
    level: 1,
    pageStart: 1,
    pageEnd: pdfDoc.numPages,
    rawText: '',
    processed: false,
  }];
}

/**
 * Extrahuje text ze zadaného rozsahu stránek.
 * Volá se před odesláním textu do LLM.
 */
export async function extractText(
  pdfDoc: PDFDocumentProxy,
  pageStart: number,
  pageEnd: number
): Promise<string> {
  let text = '';

  for (let p = pageStart; p <= Math.min(pageEnd, pdfDoc.numPages); p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();

    // Spojíme všechny textové elementy na stránce
    text += content.items.map((item: any) => item.str).join(' ') + '\n';
  }

  return text;
}
```

### 4.2 src/lib/sm2.ts

Implementace SM-2 algoritmu pro plánování opakování karet.

```typescript
// src/lib/sm2.ts

import { Timestamp } from 'firebase/firestore';
import { Card } from '../types';

/**
 * SM-2 algoritmus — vypočítá nový interval opakování na základě hodnocení.
 *
 * Hodnocení:
 * 1 = Znovu (nevím vůbec)
 * 2 = Těžké (s obtížemi)
 * 4 = Dobré (vzpomněl jsem si)
 * 5 = Snadné (okamžitě)
 *
 * Vrací nová data pro aktualizaci karty ve Firestore.
 */
export function sm2(card: Card, rating: 1 | 2 | 4 | 5): Partial<Card> {
  // Normalizace hodnocení pro vzorec (0–4 místo 1–5)
  const q = rating - 1;

  // Nový faktor snadnosti — vzorec z původního algoritmu SM-2
  // Čím horší hodnocení, tím nižší easeFactor (minimum 1.3)
  const ef = Math.max(
    1.3,
    card.easeFactor + 0.1 - (4 - q) * (0.08 + (4 - q) * 0.02)
  );

  // Počet úspěšných opakování — resetuje se při špatném hodnocení
  const reps = rating <= 2 ? 0 : card.repetitions + 1;

  // Výpočet intervalu:
  // - první opakování: 1 den
  // - druhé opakování: 6 dní
  // - další: interval * easeFactor
  let interval: number;
  if (reps === 0) {
    interval = 1;
  } else if (reps === 1) {
    interval = 6;
  } else {
    interval = Math.round(card.interval * ef);
  }

  // Datum dalšího opakování
  const next = new Date();
  next.setDate(next.getDate() + interval);

  return {
    easeFactor: ef,
    repetitions: reps,
    interval,
    nextReview: Timestamp.fromDate(next),
  };
}
```

### 4.3 src/lib/llm.ts

Komunikace s NVIDIA NIM API pro zpracování textu sekcí.

```typescript
// src/lib/llm.ts

import {
  collection,
  doc,
  writeBatch,
  serverTimestamp,
  Timestamp,
  getDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { LlmOutput, Section } from '../types';

// System prompt — instrukce pro LLM jak zpracovat text sekce
const SYSTEM_PROMPT = `Jsi vzdělávací asistent. Dostaneš text sekce z dokumentu.
Vrať POUZE validní JSON bez markdown bloků, bez komentářů, bez úvodního textu.

{
  "summary": "3-5 vět shrnutí sekce",
  "keyTerms": ["pojem1", "pojem2"],
  "cards": [
    { "front": "Pojem nebo otázka", "back": "Definice nebo odpověď", "hint": "volitelná nápověda" }
  ],
  "questions": [
    {
      "text": "Otázka",
      "type": "multiple_choice",
      "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
      "correctAnswer": "A) ...",
      "explanation": "Proč je to správně"
    },
    {
      "text": "Tvrzení je pravdivé.",
      "type": "true_false",
      "correctAnswer": "true",
      "explanation": "Protože..."
    }
  ]
}

Generuj 5–8 karet a 3–5 otázek (mix multiple_choice a true_false).
Piš v jazyce vstupního textu.`;

/**
 * Odešle text sekce do NVIDIA NIM LLM a vrátí strukturovaný výstup.
 * Text ořezáváme na 4000 znaků, aby se vešel do kontextového okna.
 */
export async function processSection(rawText: string): Promise<LlmOutput> {
  const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Klíč se načítá z .env.local — nikdy ho nepište přímo do kódu!
      'Authorization': `Bearer ${import.meta.env.VITE_NVIDIA_KEY}`,
    },
    body: JSON.stringify({
      model: 'meta/llama-3.1-70b-instruct',
      max_tokens: 2048,
      temperature: 0.3, // nízká teplota = konzistentnější výstup
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: rawText.slice(0, 4000) },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`NVIDIA API error: ${response.status}`);
  }

  const data = await response.json();
  const raw = data.choices[0].message.content;

  try {
    // LLM někdy obalí JSON do ```json ... ``` — odstraníme to
    const clean = raw.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch {
    console.error('LLM JSON parse error:', raw);
    // Vrátíme prázdný výstup místo pádu aplikace
    return { summary: '', keyTerms: [], cards: [], questions: [] };
  }
}

/**
 * Uloží výsledky LLM zpracování do Firestore.
 * Vytvoří karty a otázky v dávce (batch = atomická operace).
 * Aktualizuje sekci v PDF dokumentu (processed: true, summary, keyTerms).
 */
export async function saveLlmResults(
  pdfId: string,
  sectionId: string,
  userId: string,
  output: LlmOutput
): Promise<void> {
  const batch = writeBatch(db);

  // Vytvoření karet
  output.cards.forEach(c => {
    const ref = doc(collection(db, 'cards'));
    batch.set(ref, {
      ...c,
      pdfId,
      sectionId,
      userId,
      createdAt: serverTimestamp(),
      nextReview: Timestamp.now(),
      interval: 1,
      repetitions: 0,
      easeFactor: 2.5,
    });
  });

  // Vytvoření otázek
  output.questions.forEach(q => {
    const ref = doc(collection(db, 'questions'));
    batch.set(ref, {
      ...q,
      pdfId,
      sectionId,
      userId,
      createdAt: serverTimestamp(),
    });
  });

  // Atomické uložení všeho najednou
  await batch.commit();

  // Aktualizace sekce v PDF dokumentu
  // Musíme načíst celý dokument, najít sekci a uložit aktualizovaný array
  const pdfRef = doc(db, 'pdfs', pdfId);
  const pdfSnap = await getDoc(pdfRef);

  if (pdfSnap.exists()) {
    const sections: Section[] = pdfSnap.data().sections || [];
    const updatedSections = sections.map(s => {
      if (s.id === sectionId) {
        return {
          ...s,
          processed: true,
          summary: output.summary,
          keyTerms: output.keyTerms,
        };
      }
      return s;
    });

    await updateDoc(pdfRef, { sections: updatedSections });
  }
}
```

---

## ČÁST 5: Komponenty

### 5.1 src/components/PdfCard.tsx

Karta PDF knihy zobrazovaná v knihovně.

```tsx
// src/components/PdfCard.tsx

import {
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonProgressBar,
} from '@ionic/react';
import { PdfDocument } from '../types';

interface Props {
  pdf: PdfDocument;
  onClick: () => void;
}

const PdfCard: React.FC<Props> = ({ pdf, onClick }) => {
  return (
    <IonCard onClick={onClick} style={{ cursor: 'pointer' }}>
      {/* Cover obrázek nebo fallback */}
      {pdf.coverURL ? (
        <img
          src={pdf.coverURL}
          alt={pdf.title}
          style={{ width: '100%', height: '150px', objectFit: 'cover' }}
        />
      ) : (
        // Fallback: šedý obdélník s iniciálami titulku
        <div style={{
          width: '100%',
          height: '150px',
          background: '#ccc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '2rem',
          fontWeight: 'bold',
        }}>
          {pdf.title.charAt(0).toUpperCase()}
        </div>
      )}

      <IonCardHeader>
        <IonCardTitle>{pdf.title}</IonCardTitle>
        {pdf.author && <IonCardSubtitle>{pdf.author}</IonCardSubtitle>}
      </IonCardHeader>

      <IonCardContent>
        {/* Progress bar — jak daleko je uživatel ve čtení */}
        <IonProgressBar value={pdf.readingProgress / 100} />
        <small>{pdf.readingProgress}% přečteno</small>

        {/* Datum posledního otevření */}
        {pdf.lastOpenedAt && (
          <p>
            <small>
              Naposledy: {pdf.lastOpenedAt.toDate().toLocaleDateString('cs-CZ')}
            </small>
          </p>
        )}
      </IonCardContent>
    </IonCard>
  );
};

export default PdfCard;
```

### 5.2 src/components/SectionTree.tsx

Seznam sekcí PDF — slouží jak k navigaci, tak k výběru pro zpracování.

```tsx
// src/components/SectionTree.tsx

import {
  IonList,
  IonItem,
  IonLabel,
  IonCheckbox,
  IonIcon,
} from '@ionic/react';
import {
  checkmarkCircle,
  timeOutline,
  ellipseOutline,
  alertCircle,
} from 'ionicons/icons';
import { Section } from '../types';

interface Props {
  sections: Section[];
  // checkable = zobrazí checkboxy místo status ikon (pro výběr k zpracování)
  checkable?: boolean;
  selectedIds?: string[];
  onSelect?: (sectionId: string, checked: boolean) => void;
  // onNavigate = pro navigaci při čtení
  onNavigate?: (section: Section) => void;
}

// Vrátí správnou ikonu podle stavu zpracování sekce
function getStatusIcon(section: Section) {
  if (section.processed) return checkmarkCircle;  // ✓ hotovo
  if (section.rawText) return timeOutline;         // ⏳ text extrahován, čeká na LLM
  return ellipseOutline;                           // ○ nedotčeno
}

const SectionTree: React.FC<Props> = ({
  sections,
  checkable = false,
  selectedIds = [],
  onSelect,
  onNavigate,
}) => {
  return (
    <IonList>
      {sections.map(section => (
        <IonItem
          key={section.id}
          // Odsazení pro podkapitoly (level 2)
          style={{ '--padding-start': section.level === 2 ? '32px' : '16px' }}
          button={!checkable}
          onClick={() => {
            if (!checkable && onNavigate) {
              onNavigate(section);
            }
          }}
        >
          {/* Checkbox nebo status ikona */}
          {checkable ? (
            <IonCheckbox
              slot="start"
              checked={selectedIds.includes(section.id)}
              onIonChange={e => onSelect?.(section.id, e.detail.checked)}
            />
          ) : (
            <IonIcon
              slot="start"
              icon={getStatusIcon(section)}
              color={section.processed ? 'success' : 'medium'}
            />
          )}

          <IonLabel>
            {/* Level 1 = tučně, Level 2 = menší font */}
            <h2 style={{
              fontWeight: section.level === 1 ? 'bold' : 'normal',
              fontSize: section.level === 2 ? '0.9rem' : '1rem',
            }}>
              {section.title}
            </h2>
            <p>Stránky {section.pageStart}–{section.pageEnd}</p>
          </IonLabel>
        </IonItem>
      ))}
    </IonList>
  );
};

export default SectionTree;
```

### 5.3 src/components/FlipCard.tsx

Otočitelná kartička pro opakování s hodnocením SM-2.

```tsx
// src/components/FlipCard.tsx

import { useState } from 'react';
import { IonButton, IonCard, IonCardContent, IonText } from '@ionic/react';
import { Card } from '../types';

interface Props {
  card: Card;
  onRate: (card: Card, rating: 1 | 2 | 4 | 5) => void;
}

const FlipCard: React.FC<Props> = ({ card, onRate }) => {
  // flipped = true znamená, že vidíme zadní stranu
  const [flipped, setFlipped] = useState(false);

  return (
    <div style={{ textAlign: 'center', padding: '16px' }}>
      {/* Kartička s CSS 3D flip animací */}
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
          {/* Přední strana */}
          <IonCard style={{
            position: 'absolute',
            width: '100%',
            height: '100%',
            backfaceVisibility: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: 0,
          }}>
            <IonCardContent>
              <IonText>
                <h2>{card.front}</h2>
              </IonText>
              {card.hint && <p><em>Nápověda: {card.hint}</em></p>}
              <p><small>Klikni pro zobrazení odpovědi</small></p>
            </IonCardContent>
          </IonCard>

          {/* Zadní strana — otočená o 180° */}
          <IonCard style={{
            position: 'absolute',
            width: '100%',
            height: '100%',
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: 0,
          }}>
            <IonCardContent>
              <IonText>
                <h2>{card.back}</h2>
              </IonText>
            </IonCardContent>
          </IonCard>
        </div>
      </div>

      {/* Hodnotící tlačítka — zobrazí se až po otočení karty */}
      {flipped && (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <IonButton color="danger" onClick={() => { onRate(card, 1); setFlipped(false); }}>
            🔴 Znovu
          </IonButton>
          <IonButton color="warning" onClick={() => { onRate(card, 2); setFlipped(false); }}>
            🟡 Těžké
          </IonButton>
          <IonButton color="success" onClick={() => { onRate(card, 4); setFlipped(false); }}>
            🟢 Dobré
          </IonButton>
          <IonButton color="primary" onClick={() => { onRate(card, 5); setFlipped(false); }}>
            ⭐ Snadné
          </IonButton>
        </div>
      )}
    </div>
  );
};

export default FlipCard;
```

### 5.4 src/components/QuizQuestion.tsx

Zobrazení jedné testové otázky s odpověďmi.

```tsx
// src/components/QuizQuestion.tsx

import { useState } from 'react';
import { IonButton, IonText, IonCard, IonCardContent } from '@ionic/react';
import { Question } from '../types';

interface Props {
  question: Question;
  onAnswer: (isCorrect: boolean) => void;
}

const QuizQuestion: React.FC<Props> = ({ question, onAnswer }) => {
  // selectedAnswer = co uživatel vybral, null = ještě nevybral
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const handleAnswer = (answer: string) => {
    if (selectedAnswer !== null) return; // zabraňuje změně odpovědi
    setSelectedAnswer(answer);
    onAnswer(answer === question.correctAnswer);
  };

  // Barva tlačítka po výběru odpovědi
  const getButtonColor = (option: string) => {
    if (selectedAnswer === null) return 'medium';    // před výběrem: šedá
    if (option === question.correctAnswer) return 'success'; // správná: zelená
    if (option === selectedAnswer) return 'danger';  // špatná vybraná: červená
    return 'medium'; // ostatní: šedá
  };

  return (
    <IonCard>
      <IonCardContent>
        {/* Text otázky */}
        <IonText>
          <h2>{question.text}</h2>
        </IonText>

        <div style={{ marginTop: '16px' }}>
          {question.type === 'multiple_choice' && question.options && (
            // Multiple choice — každá možnost jako tlačítko
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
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
          )}

          {question.type === 'true_false' && (
            // True/False — dvě velká tlačítka vedle sebe
            <div style={{ display: 'flex', gap: '8px' }}>
              <IonButton
                expand="block"
                style={{ flex: 1 }}
                color={getButtonColor('true')}
                disabled={selectedAnswer !== null}
                onClick={() => handleAnswer('true')}
              >
                ✓ Pravda
              </IonButton>
              <IonButton
                expand="block"
                style={{ flex: 1 }}
                color={getButtonColor('false')}
                disabled={selectedAnswer !== null}
                onClick={() => handleAnswer('false')}
              >
                ✗ Nepravda
              </IonButton>
            </div>
          )}
        </div>

        {/* Vysvětlení — zobrazí se po výběru odpovědi */}
        {selectedAnswer !== null && question.explanation && (
          <div style={{ marginTop: '16px' }}>
            <IonText color={selectedAnswer === question.correctAnswer ? 'success' : 'danger'}>
              <p>
                <strong>
                  {selectedAnswer === question.correctAnswer ? '✓ Správně!' : '✗ Špatně!'}
                </strong>
              </p>
            </IonText>
            <IonText>
              <p>{question.explanation}</p>
            </IonText>
          </div>
        )}
      </IonCardContent>
    </IonCard>
  );
};

export default QuizQuestion;
```

### 5.5 src/components/RsvpOverlay.tsx

RSVP čtečka — zobrazuje text slovo po slově.

```tsx
// src/components/RsvpOverlay.tsx

import { useState, useEffect, useMemo } from 'react';
import {
  IonModal,
  IonButton,
  IonText,
  IonRange,
  IonLabel,
  IonItem,
  IonToolbar,
} from '@ionic/react';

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

  // Rozdělení textu na slova — memoizováno pro výkon
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);

  // Hlavní timer — posunuje slovo každých (60000/wpm) ms
  useEffect(() => {
    if (!playing || index >= words.length) {
      if (index >= words.length) setPlaying(false); // konec textu
      return;
    }

    const delay = Math.round(60000 / wpm); // ms na jedno slovo
    const id = setTimeout(() => setIndex(i => i + 1), delay);
    return () => clearTimeout(id); // cleanup při každé změně
  }, [playing, index, wpm, words.length]);

  // Reset při otevření nového textu
  useEffect(() => {
    if (isOpen) {
      setIndex(0);
      setPlaying(false);
    }
  }, [isOpen, text]);

  const currentWord = words[index] || '';

  // ORP (Optimal Recognition Point) — zvýraznění první třetiny slova
  // Výzkumy ukazují, že oko čte rychleji, pokud je zvýrazněn začátek slova
  const orpIndex = Math.ceil(currentWord.length / 3);
  const wordStart = currentWord.slice(0, orpIndex);
  const wordEnd = currentWord.slice(orpIndex);

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose}>
      <IonToolbar>
        <IonButton slot="end" onClick={onClose} fill="clear">Zavřít</IonButton>
      </IonToolbar>

      {/* Zobrazení slova — fixovaná výška pro stabilní layout */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '60%',
        padding: '32px',
      }}>
        <IonText>
          {/* Slovo s ORP zvýrazněním */}
          <div style={{ fontSize: '2.5rem', fontFamily: 'monospace', letterSpacing: '2px' }}>
            <span style={{ fontWeight: 'bold', color: 'var(--ion-color-primary)' }}>
              {wordStart}
            </span>
            <span>{wordEnd}</span>
          </div>
        </IonText>

        {/* Progres */}
        <IonText color="medium">
          <small>{index + 1} / {words.length}</small>
        </IonText>
      </div>

      {/* Ovládací prvky */}
      <div style={{ padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '16px' }}>
          {/* −5 slov */}
          <IonButton onClick={() => setIndex(i => Math.max(0, i - 5))}>◀◀</IonButton>

          {/* Play/Pause */}
          <IonButton onClick={() => setPlaying(p => !p)}>
            {playing ? '⏸' : '▶'}
          </IonButton>

          {/* +5 slov */}
          <IonButton onClick={() => setIndex(i => Math.min(words.length - 1, i + 5))}>▶▶</IonButton>
        </div>

        {/* WPM slider */}
        <IonItem>
          <IonLabel>Rychlost: {wpm} slov/min</IonLabel>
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
```

### 5.6 src/components/TtsPlayer.tsx

Text-to-Speech přehrávač v patičce.

```tsx
// src/components/TtsPlayer.tsx

import { useState, useRef, useEffect } from 'react';
import {
  IonFooter,
  IonToolbar,
  IonButton,
  IonRange,
  IonSelect,
  IonSelectOption,
  IonLabel,
  IonItem,
} from '@ionic/react';

interface Props {
  text: string;       // text, který se má číst
  rate: number;       // rychlost čtení (0.5–2.0)
  onRateChange: (rate: number) => void;
}

const TtsPlayer: React.FC<Props> = ({ text, rate, onRateChange }) => {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [playing, setPlaying] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Načtení hlasů — na iOS Safari se nenačtou hned, čekáme na event
  useEffect(() => {
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setVoices(available);
        // Výchozí hlas: preferujeme češtinu
        const czech = available.find(v => v.lang.startsWith('cs'));
        setSelectedVoice(czech?.name || available[0]?.name || '');
      }
    };

    loadVoices(); // zkusíme hned
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
  }, []);

  const play = () => {
    // DŮLEŽITÉ: speak() musí být voláno přímo z user gesture (tap)
    // Proto logiku nezabalujeme do useEffect
    window.speechSynthesis.cancel(); // zastavíme předchozí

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px' }}>
          {/* Přehrávací tlačítka */}
          <IonButton size="small" onClick={playing ? pause : play}>
            {playing ? '⏸' : '▶'}
          </IonButton>
          <IonButton size="small" onClick={stop}>⏹</IonButton>

          {/* Výběr hlasu */}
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

          {/* Rychlost */}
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
```

---

## ČÁST 6: Stránky (Pages)

### 6.1 src/pages/LoginPage.tsx

Přihlašovací stránka s email/heslo a Google OAuth.

```tsx
// src/pages/LoginPage.tsx

import { useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonItem,
  IonLabel,
  IonInput,
  IonButton,
  IonText,
  IonLoading,
  IonAlert,
} from '@ionic/react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

const LoginPage: React.FC = () => {
  const history = useHistory();

  // Formulářové hodnoty
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // isSignUp = true → registrace, false → přihlášení
  const [isSignUp, setIsSignUp] = useState(false);

  // UI stavy
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  // Pomocná funkce: vytvoří dokument uživatele v Firestore (pokud neexistuje)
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
    }, { merge: true }); // merge: true → nepřepíše existující data
  };

  // Přihlášení nebo registrace emailem
  const handleEmailAuth = async () => {
    if (!email || !password) {
      setError('Vyplňte email a heslo.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (isSignUp) {
        // Registrace
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await ensureUserDoc(cred.user.uid, cred.user.email);
      } else {
        // Přihlášení
        await signInWithEmailAndPassword(auth, email, password);
      }

      history.replace('/library'); // přesměrování po úspěchu
    } catch (err: any) {
      // Firebase vrací anglické chybové zprávy — přeložíme nejběžnější
      const code = err.code || '';
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password') {
        setError('Špatný email nebo heslo.');
      } else if (code === 'auth/email-already-in-use') {
        setError('Tento email je již zaregistrován.');
      } else if (code === 'auth/weak-password') {
        setError('Heslo musí mít alespoň 6 znaků.');
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  // Přihlášení přes Google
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

  // Reset hesla
  const handleReset = async () => {
    if (!email) {
      setError('Zadejte email pro reset hesla.');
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
          <IonTitle>{isSignUp ? 'Registrace' : 'Přihlášení'}</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <IonLoading isOpen={loading} message="Čekejte..." />

        {/* Chybová zpráva */}
        {error && (
          <IonText color="danger">
            <p>{error}</p>
          </IonText>
        )}

        {/* Potvrzení odeslání resetu */}
        {resetSent && (
          <IonText color="success">
            <p>Email pro reset hesla byl odeslán.</p>
          </IonText>
        )}

        {/* Formulář */}
        <IonItem>
          <IonLabel position="stacked">Email</IonLabel>
          <IonInput
            type="email"
            value={email}
            onIonChange={e => setEmail(e.detail.value || '')}
            placeholder="vas@email.cz"
          />
        </IonItem>

        <IonItem>
          <IonLabel position="stacked">Heslo</IonLabel>
          <IonInput
            type="password"
            value={password}
            onIonChange={e => setPassword(e.detail.value || '')}
            placeholder="Alespoň 6 znaků"
          />
        </IonItem>

        <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <IonButton expand="block" onClick={handleEmailAuth}>
            {isSignUp ? 'Registrovat se' : 'Přihlásit se'}
          </IonButton>

          <IonButton expand="block" color="danger" onClick={handleGoogle}>
            Přihlásit přes Google
          </IonButton>

          {/* Přepínač přihlášení/registrace */}
          <IonButton fill="clear" onClick={() => setIsSignUp(s => !s)}>
            {isSignUp
              ? 'Už máš účet? Přihlásit se'
              : 'Nemáš účet? Registrovat se'}
          </IonButton>

          {/* Reset hesla — jen pro přihlášení */}
          {!isSignUp && (
            <IonButton fill="clear" size="small" onClick={handleReset}>
              Zapomenuté heslo
            </IonButton>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LoginPage;
```

### 6.2 src/pages/LibraryPage.tsx

Knihovna PDF souborů s nahráváním.

```tsx
// src/pages/LibraryPage.tsx

import { useState, useEffect, useRef } from 'react';
import { useHistory } from 'react-router-dom';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonFab, IonFabButton, IonIcon, IonModal, IonButton,
  IonProgressBar, IonGrid, IonRow, IonCol, IonText,
  IonLoading, IonItem, IonItemSliding, IonItemOptions,
  IonItemOption, IonList, IonButtons,
} from '@ionic/react';
import { add, trash } from 'ionicons/icons';
import {
  collection, query, where, orderBy, onSnapshot,
  doc, deleteDoc, addDoc, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import {
  ref, uploadBytesResumable, getDownloadURL, deleteObject,
} from 'firebase/storage';
import * as pdfjs from 'pdfjs-dist';
import { auth, db, storage } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { extractSections } from '../lib/pdfExtract';
import { PdfDocument } from '../types';
import PdfCard from '../components/PdfCard';

const LibraryPage: React.FC = () => {
  const history = useHistory();
  const { user } = useAuth();

  // Seznam PDF souborů uživatele
  const [pdfs, setPdfs] = useState<PdfDocument[]>([]);

  // Upload modal stav
  const [showUpload, setShowUpload] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Přesměrování nepřihlášeného uživatele
  useEffect(() => {
    if (!user) {
      history.replace('/login');
    }
  }, [user]);

  // Realtime načítání PDF souborů uživatele
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'pdfs'),
      where('userId', '==', user.uid),
      orderBy('lastOpenedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as PdfDocument));
      setPdfs(data);
    });

    return unsubscribe;
  }, [user]);

  // Vytvoření náhledového obrázku (cover) z první stránky PDF
  const generateCover = async (pdfDoc: any): Promise<Blob | null> => {
    try {
      const page = await pdfDoc.getPage(1);
      const scale = 0.5; // menší rozlišení pro cover
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      await page.render({ canvasContext: ctx, viewport }).promise;

      return new Promise(resolve => {
        canvas.toBlob(blob => resolve(blob), 'image/jpeg', 0.7);
      });
    } catch {
      return null;
    }
  };

  // Nahrání PDF souboru
  const handleUpload = async (file: File) => {
    if (!user) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setUploadStatus('Lze nahrát pouze PDF soubory.');
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      // Generujeme unikátní ID pro tento PDF
      const pdfId = crypto.randomUUID();

      // 1. Nahrání PDF do Firebase Storage
      setUploadStatus('Nahrávám soubor...');
      const storageRef = ref(storage, `pdfs/${user.uid}/${pdfId}.pdf`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      await new Promise<void>((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadProgress(progress / 3); // první třetina progressu
          },
          reject,
          resolve
        );
      });

      const fileURL = await getDownloadURL(storageRef);

      // 2. Parsování PDF pomocí PDF.js
      setUploadStatus('Analyzuji PDF...');
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      setUploadProgress(50);

      // 3. Extrakce sekcí ze záložek
      setUploadStatus('Detekcuji sekce...');
      const sections = await extractSections(pdfDoc);
      setUploadProgress(60);

      // 4. Extrakce textu pro každou sekci
      setUploadStatus('Extrahuji text...');
      const { extractText } = await import('../lib/pdfExtract');
      for (let i = 0; i < sections.length; i++) {
        sections[i].rawText = await extractText(pdfDoc, sections[i].pageStart, sections[i].pageEnd);
        setUploadProgress(60 + (i / sections.length) * 20);
      }

      // 5. Generování cover obrázku
      setUploadStatus('Generuji náhled...');
      const coverBlob = await generateCover(pdfDoc);
      let coverURL = '';

      if (coverBlob) {
        const coverRef = ref(storage, `covers/${user.uid}/${pdfId}.jpg`);
        await uploadBytesResumable(coverRef, coverBlob);
        coverURL = await getDownloadURL(coverRef);
      }
      setUploadProgress(90);

      // 6. Uložení do Firestore
      setUploadStatus('Ukládám do databáze...');
      await addDoc(collection(db, 'pdfs'), {
        userId: user.uid,
        title: file.name.replace('.pdf', ''),
        author: '',
        fileURL,
        coverURL,
        fileSize: file.size,
        pageCount: pdfDoc.numPages,
        uploadedAt: serverTimestamp(),
        lastOpenedAt: serverTimestamp(),
        lastOpenedPage: 1,
        readingProgress: 0,
        sections,
      });

      setUploadProgress(100);
      setUploadStatus('Hotovo!');

      // Zavřeme modal po krátké pauze
      setTimeout(() => {
        setShowUpload(false);
        setUploading(false);
        setUploadStatus('');
        setUploadProgress(0);
      }, 1000);

    } catch (err: any) {
      setUploadStatus(`Chyba: ${err.message}`);
      setUploading(false);
    }
  };

  // Smazání PDF a jeho souborů ze Storage
  const handleDelete = async (pdf: PdfDocument) => {
    if (!user) return;

    try {
      // Smazání z Firestore
      await deleteDoc(doc(db, 'pdfs', pdf.id));

      // Smazání souboru ze Storage (pokud existuje)
      if (pdf.fileURL) {
        try {
          const fileRef = ref(storage, `pdfs/${user.uid}/${pdf.id}.pdf`);
          await deleteObject(fileRef);
        } catch { /* soubor možná neexistuje */ }
      }

      if (pdf.coverURL) {
        try {
          const coverRef = ref(storage, `covers/${user.uid}/${pdf.id}.jpg`);
          await deleteObject(coverRef);
        } catch { /* cover možná neexistuje */ }
      }
    } catch (err: any) {
      console.error('Chyba při mazání:', err);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Moje knihovna</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink="/settings">⚙️</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        {pdfs.length === 0 ? (
          // Prázdný stav
          <div style={{ textAlign: 'center', padding: '32px' }}>
            <IonText color="medium">
              <p>Zatím žádné PDF soubory.</p>
              <p>Klikni na + pro nahrání prvního PDF.</p>
            </IonText>
          </div>
        ) : (
          // Mřížka PDF karet s možností smazání swipem
          <IonList>
            {pdfs.map(pdf => (
              <IonItemSliding key={pdf.id}>
                <IonItem lines="none">
                  <PdfCard
                    pdf={pdf}
                    onClick={() => history.push(`/book/${pdf.id}`)}
                  />
                </IonItem>

                {/* Swipe doleva pro smazání */}
                <IonItemOptions side="end">
                  <IonItemOption color="danger" onClick={() => handleDelete(pdf)}>
                    <IonIcon icon={trash} />
                    Smazat
                  </IonItemOption>
                </IonItemOptions>
              </IonItemSliding>
            ))}
          </IonList>
        )}

        {/* FAB tlačítko pro upload — pravý dolní roh */}
        <IonFab vertical="bottom" horizontal="end" slot="fixed">
          <IonFabButton onClick={() => setShowUpload(true)}>
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>

        {/* Upload Modal */}
        <IonModal isOpen={showUpload} onDidDismiss={() => {
          if (!uploading) setShowUpload(false);
        }}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Nahrát PDF</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => {
                  if (!uploading) setShowUpload(false);
                }}>
                  Zavřít
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>

          <IonContent className="ion-padding">
            {/* Skrytý file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              style={{ display: 'none' }}
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) handleUpload(file);
              }}
            />

            {!uploading ? (
              // Zona pro výběr souboru
              <div
                style={{
                  border: '2px dashed #ccc',
                  borderRadius: '8px',
                  padding: '48px',
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleUpload(file);
                }}
              >
                <IonText>
                  <h3>📄 Vyberte PDF</h3>
                  <p>Klikněte nebo přetáhněte soubor sem</p>
                </IonText>
                <IonButton onClick={() => fileInputRef.current?.click()}>
                  Vybrat soubor
                </IonButton>
              </div>
            ) : (
              // Progress during upload
              <div style={{ padding: '16px' }}>
                <IonText>
                  <p>{uploadStatus}</p>
                </IonText>
                <IonProgressBar value={uploadProgress / 100} />
                <IonText color="medium">
                  <small>{Math.round(uploadProgress)}%</small>
                </IonText>
              </div>
            )}
          </IonContent>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default LibraryPage;
```

### 6.3 src/pages/BookPage.tsx

Stránka čtení a učení — nejkomplexnější stránka aplikace.

```tsx
// src/pages/BookPage.tsx

import { useState, useCallback, useRef } from 'react';
import { useParams, useHistory } from 'react-router-dom';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonSegment, IonSegmentButton, IonLabel, IonButton,
  IonButtons, IonModal, IonLoading, IonText, IonChip,
  IonCard, IonCardContent, IonCardHeader, IonCardTitle,
  IonSpinner, IonList, IonItem,
} from '@ionic/react';
import { Document, Page } from 'react-pdf';
import {
  doc, addDoc, collection, serverTimestamp, updateDoc,
  query, where, getDocs,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { usePdf } from '../hooks/usePdf';
import { useAuth } from '../hooks/useAuth';
import { useCards } from '../hooks/useCards';
import { usePreferences } from '../hooks/usePreferences';
import { processSection, saveLlmResults } from '../lib/llm';
import { sm2 } from '../lib/sm2';
import { Section, Card } from '../types';
import SectionTree from '../components/SectionTree';
import FlipCard from '../components/FlipCard';
import RsvpOverlay from '../components/RsvpOverlay';
import TtsPlayer from '../components/TtsPlayer';

// Stav zpracování sekce v UI
type ProcessingStatus = 'idle' | 'pending' | 'done' | 'error';

const BookPage: React.FC = () => {
  const { pdfId } = useParams<{ pdfId: string }>();
  const history = useHistory();
  const { user } = useAuth();
  const { pdf, loading } = usePdf(pdfId);
  const { cards } = useCards(pdfId, user?.uid || '');
  const { preferences, savePreferences } = usePreferences(user?.uid);

  // Aktivní záložka: 'reading' nebo 'learning'
  const [activeTab, setActiveTab] = useState<'reading' | 'learning'>('reading');

  // Číslo aktuální stránky v PDF vieweru
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  // Vybrané sekce pro zpracování (learning tab)
  const [selectedSections, setSelectedSections] = useState<string[]>([]);

  // Stav zpracování pro každou sekci
  const [processingStatus, setProcessingStatus] = useState<Record<string, ProcessingStatus>>({});

  // Modal pro kartičky
  const [showCards, setShowCards] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [sectionCards, setSectionCards] = useState<Card[]>([]);

  // RSVP overlay
  const [showRsvp, setShowRsvp] = useState(false);
  const [rsvpText, setRsvpText] = useState('');

  // Text pro TTS (aktuální sekce)
  const [ttsText, setTtsText] = useState('');

  // Navigace na sekci — scrolluje PDF viewer na správnou stránku
  const handleSectionNavigate = (section: Section) => {
    setCurrentPage(section.pageStart);
    setTtsText(section.rawText);
  };

  // Zpracování vybraných sekcí pomocí LLM (sériově, jedna po druhé)
  const handleProcess = async () => {
    if (!user || !pdf) return;

    for (const sectionId of selectedSections) {
      const section = pdf.sections.find(s => s.id === sectionId);
      if (!section || section.processed) continue;

      // Označíme jako zpracováváno
      setProcessingStatus(prev => ({ ...prev, [sectionId]: 'pending' }));

      try {
        const output = await processSection(section.rawText);
        await saveLlmResults(pdfId, sectionId, user.uid, output);
        setProcessingStatus(prev => ({ ...prev, [sectionId]: 'done' }));
      } catch {
        setProcessingStatus(prev => ({ ...prev, [sectionId]: 'error' }));
      }
    }
  };

  // Zahájení review kartičky pro sekci
  const handleStartCards = async (sectionId: string) => {
    const filtered = cards.filter(c => c.sectionId === sectionId);
    setSectionCards(filtered);
    setCurrentCardIndex(0);
    setShowCards(true);
  };

  // SM-2 hodnocení karty
  const handleRate = async (card: Card, rating: 1 | 2 | 4 | 5) => {
    const updates = sm2(card, rating);
    await updateDoc(doc(db, 'cards', card.id), updates);

    // Přejít na další kartu
    if (currentCardIndex < sectionCards.length - 1) {
      setCurrentCardIndex(i => i + 1);
    } else {
      setShowCards(false); // konec karet
    }
  };

  // Vytvoření testu a navigace na TestPage
  const handleStartTest = async (sectionId: string) => {
    if (!user) return;

    // Načteme otázky pro tuto sekci
    const q = query(
      collection(db, 'questions'),
      where('pdfId', '==', pdfId),
      where('sectionId', '==', sectionId),
      where('userId', '==', user.uid)
    );

    const snapshot = await getDocs(q);
    const questionIds = snapshot.docs.map(d => d.id);

    if (questionIds.length === 0) {
      alert('Pro tuto sekci nejsou žádné otázky. Nejprve ji zpracujte.');
      return;
    }

    // Vytvoříme Test dokument
    const testRef = await addDoc(collection(db, 'tests'), {
      pdfId,
      userId: user.uid,
      questionIds,
      createdAt: serverTimestamp(),
    });

    history.push(`/test/${testRef.id}`);
  };

  // Uložení aktuální stránky do Firestore (debounced)
  const savePageRef = useRef<ReturnType<typeof setTimeout>>();
  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);

    if (savePageRef.current) clearTimeout(savePageRef.current);
    savePageRef.current = setTimeout(() => {
      if (pdf) {
        const progress = Math.round((page / pdf.pageCount) * 100);
        updateDoc(doc(db, 'pdfs', pdfId), {
          lastOpenedPage: page,
          readingProgress: progress,
        });
      }
    }, 2000); // uložíme po 2s nečinnosti
  }, [pdf, pdfId]);

  if (loading) return <IonLoading isOpen message="Načítám..." />;
  if (!pdf) return (
    <IonPage>
      <IonContent>
        <IonText><p>PDF nenalezeno.</p></IonText>
      </IonContent>
    </IonPage>
  );

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()}>← Zpět</IonButton>
          </IonButtons>
          <IonTitle>{pdf.title}</IonTitle>
          <IonButtons slot="end">
            {/* RSVP tlačítko — otevře overlay */}
            {activeTab === 'reading' && (
              <IonButton onClick={() => {
                // RSVP text = aktuálně vybraná sekce nebo vše
                const text = ttsText || pdf.sections.map(s => s.rawText).join(' ');
                setRsvpText(text);
                setShowRsvp(true);
              }}>
                RSVP
              </IonButton>
            )}
          </IonButtons>
        </IonToolbar>

        {/* Záložky Čtení / Učení */}
        <IonToolbar>
          <IonSegment
            value={activeTab}
            onIonChange={e => setActiveTab(e.detail.value as 'reading' | 'learning')}
          >
            <IonSegmentButton value="reading">
              <IonLabel>Čtení</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="learning">
              <IonLabel>Učení</IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>

      <IonContent scrollY={false}>
        {/* ============ ZÁLOŽKA ČTENÍ ============ */}
        {activeTab === 'reading' && (
          <div style={{ display: 'flex', height: '100%' }}>
            {/* Sekce sidebar — na desktopu vlevo, na mobilu přes modal */}
            <div style={{
              width: '250px',
              overflowY: 'auto',
              borderRight: '1px solid #eee',
              // Na malých obrazovkách schováme sidebar
              display: window.innerWidth < 768 ? 'none' : 'block',
            }}>
              <SectionTree
                sections={pdf.sections}
                onNavigate={handleSectionNavigate}
              />
            </div>

            {/* PDF Viewer */}
            <div style={{ flex: 1, overflowY: 'auto', height: '100%' }}>
              <Document
                file={pdf.fileURL}
                onLoadSuccess={({ numPages }) => setTotalPages(numPages)}
                loading={<div style={{ padding: '32px', textAlign: 'center' }}><IonSpinner /></div>}
                error={<IonText color="danger"><p>Nepodařilo se načíst PDF.</p></IonText>}
              >
                {/* Renderujeme jen aktuální stránku a sousední pro výkon */}
                {[currentPage - 1, currentPage, currentPage + 1]
                  .filter(p => p >= 1 && p <= totalPages)
                  .map(pageNum => (
                    <Page
                      key={pageNum}
                      pageNumber={pageNum}
                      width={Math.min(window.innerWidth - 250, 800)}
                      onRenderSuccess={() => {
                        if (pageNum === currentPage) {
                          handlePageChange(pageNum);
                        }
                      }}
                    />
                  ))
                }
              </Document>

              {/* Navigace stránek */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', padding: '16px' }}>
                <IonButton
                  disabled={currentPage <= 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  ◀ Předchozí
                </IonButton>
                <IonText>
                  <p style={{ lineHeight: '36px' }}>
                    {currentPage} / {totalPages}
                  </p>
                </IonText>
                <IonButton
                  disabled={currentPage >= totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  Další ▶
                </IonButton>
              </div>
            </div>
          </div>
        )}

        {/* ============ ZÁLOŽKA UČENÍ ============ */}
        {activeTab === 'learning' && (
          <div style={{ overflowY: 'auto', height: '100%' }}>
            <div style={{ padding: '16px' }}>
              <IonButton
                expand="block"
                disabled={selectedSections.length === 0}
                onClick={handleProcess}
              >
                ⚡ Zpracovat vybrané sekce ({selectedSections.length})
              </IonButton>
            </div>

            {/* Seznam sekcí s checkboxy */}
            <SectionTree
              sections={pdf.sections}
              checkable
              selectedIds={selectedSections}
              onSelect={(id, checked) => {
                setSelectedSections(prev =>
                  checked ? [...prev, id] : prev.filter(s => s !== id)
                );
              }}
            />

            {/* Výsledky zpracovaných sekcí */}
            {pdf.sections.filter(s => s.processed).map(section => {
              const status = processingStatus[section.id];
              const sectionCardCount = cards.filter(c => c.sectionId === section.id).length;

              return (
                <IonCard key={section.id} style={{ margin: '16px' }}>
                  <IonCardHeader>
                    <IonCardTitle>{section.title}</IonCardTitle>
                  </IonCardHeader>
                  <IonCardContent>
                    {/* Stav zpracování */}
                    {status === 'pending' && <IonSpinner />}
                    {status === 'error' && (
                      <IonText color="danger"><p>Chyba při zpracování.</p></IonText>
                    )}

                    {/* Shrnutí */}
                    {section.summary && <p>{section.summary}</p>}

                    {/* Klíčové pojmy */}
                    {section.keyTerms && section.keyTerms.length > 0 && (
                      <div>
                        {section.keyTerms.map(term => (
                          <IonChip key={term}>{term}</IonChip>
                        ))}
                      </div>
                    )}

                    {/* Akce pro sekci */}
                    <div style={{ marginTop: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {sectionCardCount > 0 && (
                        <IonButton
                          size="small"
                          onClick={() => handleStartCards(section.id)}
                        >
                          🃏 {sectionCardCount} kartiček
                        </IonButton>
                      )}
                      <IonButton
                        size="small"
                        color="secondary"
                        onClick={() => handleStartTest(section.id)}
                      >
                        📝 Spustit test
                      </IonButton>
                    </div>
                  </IonCardContent>
                </IonCard>
              );
            })}
          </div>
        )}
      </IonContent>

      {/* TTS Player — vždy viditelný v patičce (jen na záložce Čtení) */}
      {activeTab === 'reading' && (
        <TtsPlayer
          text={ttsText || pdf.sections[0]?.rawText || ''}
          rate={preferences.ttsRate}
          onRateChange={rate => savePreferences({ ...preferences, ttsRate: rate })}
        />
      )}

      {/* RSVP Overlay */}
      <RsvpOverlay
        isOpen={showRsvp}
        text={rsvpText}
        wpm={preferences.rsvpWpm}
        onClose={() => setShowRsvp(false)}
        onWpmChange={wpm => savePreferences({ ...preferences, rsvpWpm: wpm })}
      />

      {/* Modal s kartičkami */}
      <IonModal isOpen={showCards} onDidDismiss={() => setShowCards(false)}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Kartičky ({currentCardIndex + 1}/{sectionCards.length})</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={() => setShowCards(false)}>Zavřít</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent>
          {sectionCards.length > 0 && currentCardIndex < sectionCards.length ? (
            <FlipCard
              card={sectionCards[currentCardIndex]}
              onRate={handleRate}
            />
          ) : (
            <div style={{ textAlign: 'center', padding: '32px' }}>
              <IonText><h2>🎉 Všechny kartičky procvičeny!</h2></IonText>
              <IonButton onClick={() => setShowCards(false)}>Zavřít</IonButton>
            </div>
          )}
        </IonContent>
      </IonModal>
    </IonPage>
  );
};

export default BookPage;
```

### 6.4 src/pages/TestPage.tsx

Průběh kvízu — otázky jednu po druhé.

```tsx
// src/pages/TestPage.tsx

import { useState, useEffect } from 'react';
import { useParams, useHistory } from 'react-router-dom';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonProgressBar, IonButton, IonText, IonLoading,
  IonList, IonItem, IonLabel, IonIcon, IonButtons,
} from '@ionic/react';
import { checkmarkCircle, closeCircle } from 'ionicons/icons';
import {
  doc, getDoc, getDocs, collection, query, where,
  updateDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Test, Question } from '../types';
import QuizQuestion from '../components/QuizQuestion';

const TestPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const history = useHistory();

  const [test, setTest] = useState<Test | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  // Index aktuální otázky
  const [currentIndex, setCurrentIndex] = useState(0);

  // Výsledky: { questionId: boolean } — true = správně, false = špatně
  const [results, setResults] = useState<Record<string, boolean>>({});

  // Čeká se na tlačítko Další (po zodpovězení otázky)
  const [waitingNext, setWaitingNext] = useState(false);

  // Test je dokončen
  const [finished, setFinished] = useState(false);

  // Načtení testu a jeho otázek
  useEffect(() => {
    const load = async () => {
      try {
        // Načtení Test dokumentu
        const testSnap = await getDoc(doc(db, 'tests', testId));
        if (!testSnap.exists()) {
          history.replace('/library');
          return;
        }

        const testData = { id: testSnap.id, ...testSnap.data() } as Test;
        setTest(testData);

        // Načtení otázek podle jejich ID
        const questionDocs = await Promise.all(
          testData.questionIds.map(qId => getDoc(doc(db, 'questions', qId)))
        );

        const qs = questionDocs
          .filter(d => d.exists())
          .map(d => ({ id: d.id, ...d.data() } as Question));

        // Zamícháme otázky
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        setQuestions(shuffled);
      } catch (err) {
        console.error('Chyba při načítání testu:', err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [testId]);

  // Zpracování odpovědi na aktuální otázku
  const handleAnswer = (isCorrect: boolean) => {
    const questionId = questions[currentIndex]?.id;
    if (!questionId) return;

    setResults(prev => ({ ...prev, [questionId]: isCorrect }));
    setWaitingNext(true);
  };

  // Přechod na další otázku
  const handleNext = () => {
    setWaitingNext(false);

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(i => i + 1);
    } else {
      // Test dokončen
      finishTest();
    }
  };

  // Uložení výsledků testu do Firestore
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

  if (loading) return <IonLoading isOpen message="Načítám test..." />;

  // Výsledková obrazovka
  if (finished) {
    const correctCount = Object.values(results).filter(Boolean).length;
    const total = questions.length;
    const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    return (
      <IonPage>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Výsledky testu</IonTitle>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          {/* Celkové skóre */}
          <div style={{ textAlign: 'center', padding: '32px' }}>
            <IonText>
              <h1>{correctCount} / {total}</h1>
              <h2>{percentage}%</h2>
              <p>
                {percentage >= 80 ? '🎉 Výborně!' :
                 percentage >= 60 ? '👍 Dobře!' :
                 '📚 Je třeba procvičit.'}
              </p>
            </IonText>
          </div>

          {/* Přehled odpovědí */}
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
                      <p>Správná odpověď: {q.correctAnswer}</p>
                    )}
                  </IonLabel>
                </IonItem>
              );
            })}
          </IonList>

          <IonButton expand="block" onClick={() => history.goBack()}>
            Zpět na knihu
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
            <IonButton onClick={() => history.goBack()}>← Zpět</IonButton>
          </IonButtons>
          <IonTitle>Otázka {currentIndex + 1} / {questions.length}</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        {/* Progress bar — jak daleko je v testu */}
        <IonProgressBar value={currentIndex / questions.length} />

        {/* Aktuální otázka */}
        {currentQuestion && (
          <QuizQuestion
            question={currentQuestion}
            onAnswer={handleAnswer}
          />
        )}

        {/* Tlačítko Další — zobrazí se po zodpovězení */}
        {waitingNext && (
          <div style={{ marginTop: '16px' }}>
            <IonButton expand="block" onClick={handleNext}>
              {currentIndex < questions.length - 1 ? 'Další otázka ▶' : 'Zobrazit výsledky'}
            </IonButton>
          </div>
        )}
      </IonContent>
    </IonPage>
  );
};

export default TestPage;
```

### 6.5 src/pages/SettingsPage.tsx

Nastavení uživatelských preferencí.

```tsx
// src/pages/SettingsPage.tsx

import { useHistory } from 'react-router-dom';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonItem, IonLabel, IonSegment, IonSegmentButton,
  IonRange, IonButton, IonButtons, IonText,
} from '@ionic/react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';

const SettingsPage: React.FC = () => {
  const history = useHistory();
  const { user } = useAuth();
  const { preferences, savePreferences } = usePreferences(user?.uid);

  const handleLogout = async () => {
    await signOut(auth);
    history.replace('/login');
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()}>← Zpět</IonButton>
          </IonButtons>
          <IonTitle>Nastavení</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        {/* Přihlášený uživatel */}
        {user && (
          <IonItem lines="none">
            <IonText color="medium">
              <small>Přihlášen jako: {user.email}</small>
            </IonText>
          </IonItem>
        )}

        {/* ===== FONT ===== */}
        <IonItem>
          <IonLabel>Font</IonLabel>
        </IonItem>
        <IonSegment
          value={preferences.font}
          onIonChange={e => savePreferences({ ...preferences, font: e.detail.value as any })}
        >
          <IonSegmentButton value="default">
            <IonLabel>Výchozí</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="opendyslexic">
            <IonLabel>OpenDyslexic</IonLabel>
          </IonSegmentButton>
        </IonSegment>

        {/* ===== VELIKOST TEXTU ===== */}
        <IonItem>
          <IonLabel>Velikost textu: {preferences.fontSize}px</IonLabel>
          <IonRange
            min={14}
            max={22}
            step={1}
            value={preferences.fontSize}
            onIonChange={e => savePreferences({ ...preferences, fontSize: e.detail.value as number })}
          />
        </IonItem>

        {/* ===== BAREVNÉ SCHÉMA ===== */}
        <IonItem>
          <IonLabel>Barevné schéma</IonLabel>
        </IonItem>
        <IonSegment
          value={preferences.colorScheme}
          onIonChange={e => savePreferences({ ...preferences, colorScheme: e.detail.value as any })}
        >
          <IonSegmentButton value="light">
            <IonLabel>Světlé</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="dark">
            <IonLabel>Tmavé</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="sepia">
            <IonLabel>Sépia</IonLabel>
          </IonSegmentButton>
        </IonSegment>

        {/* ===== RSVP WPM ===== */}
        <IonItem>
          <IonLabel>RSVP rychlost: {preferences.rsvpWpm} slov/min</IonLabel>
          <IonRange
            min={100}
            max={500}
            step={10}
            value={preferences.rsvpWpm}
            onIonChange={e => savePreferences({ ...preferences, rsvpWpm: e.detail.value as number })}
          />
        </IonItem>

        {/* ===== TTS RYCHLOST ===== */}
        <IonItem>
          <IonLabel>TTS rychlost: {preferences.ttsRate.toFixed(1)}×</IonLabel>
          <IonRange
            min={0.5}
            max={2.0}
            step={0.1}
            value={preferences.ttsRate}
            onIonChange={e => savePreferences({ ...preferences, ttsRate: e.detail.value as number })}
          />
        </IonItem>

        {/* Odhlášení */}
        <div style={{ marginTop: '32px' }}>
          <IonButton expand="block" color="danger" onClick={handleLogout}>
            Odhlásit se
          </IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SettingsPage;
```

---

## ČÁST 7: NVIDIA NIM API — setup a klíč

### 7.1 Získání API klíče

1. Jdi na [https://build.nvidia.com](https://build.nvidia.com)
2. Přihlas se nebo vytvoř účet (lze použít GitHub nebo email).
3. Klikni na **"Get API Key"** nebo jdi na [https://integrate.api.nvidia.com](https://integrate.api.nvidia.com).
4. V NVIDIA Cloud Console klikni **"Generate API Key"**.
5. Zkopíruj klíč — začíná `nvapi-...`
6. Vlož ho do `.env.local`:

```
VITE_NVIDIA_KEY=nvapi-xxxxxxxxxxxxxxxxx
```

### 7.2 Ověření klíče (volitelné)

V terminálu (nahraď `TVUJ_KLIC` skutečným klíčem):

```bash
curl https://integrate.api.nvidia.com/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TVUJ_KLIC" \
  -d '{
    "model": "meta/llama-3.1-70b-instruct",
    "max_tokens": 100,
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

Pokud dostaneš JSON odpověď s textem, klíč funguje.

### 7.3 Bezpečnostní poznámka

Pro školní projekt je `.env.local` v pořádku. Klíč se načítá přes Vite build a není přímo v git historii (pokud máš `.env.local` v `.gitignore`).

**Zkontroluj `.gitignore`** — měl by obsahovat:
```
.env.local
.env
```

---

## ČÁST 8: Spuštění a testování

### 8.1 Spuštění vývojového serveru

```bash
npm run dev
```

Otevře se na `http://localhost:5173`. Při změně souborů se automaticky obnoví.

### 8.2 Pořadí testování funkcí

Doporučuji testovat v tomto pořadí:

1. **Login** — registrace emailem, přihlášení, Google OAuth
2. **Library** — nahrání PDF souboru (začni malým PDF do ~10 stránek)
3. **BookPage / Čtení** — zobrazení PDF, navigace stránkami, seznam sekcí
4. **BookPage / Učení** — výběr sekce, zpracování LLM, zobrazení karet
5. **FlipCard** — otočení, hodnocení SM-2
6. **Test** — spuštění testu, průchod otázkami, výsledky
7. **RSVP** — otevření overlay, přehrání textu
8. **TTS** — přehrání textu hlasem
9. **Settings** — změna fontu, schématu, uložení

### 8.3 Časté problémy a jejich řešení

**PDF se nenačte:**
- Zkontroluj `pdfjs.GlobalWorkerOptions.workerSrc` v `main.tsx`
- Zkontroluj CORS pravidla Storage v Firebase console

**Upload selže:**
- Zkontroluj CORS nastavení (část 1.6)
- Zkontroluj Storage pravidla

**LLM nefunguje:**
- Zkontroluj NVIDIA klíč v `.env.local`
- Prohlédni Network tab v DevTools — jaký HTTP status vrací API
- Zkontroluj, zda sekce má `rawText` (extrahoval se text?)

**Google login nefunguje:**
- V Firebase console Authentication ověř, že je Google povoleno
- Ověř, zda `authDomain` v `.env.local` odpovídá Firebase projektu

**Firestore permission denied:**
- Zkontroluj Security Rules — jsou publikovány?
- Zkontroluj, zda je uživatel přihlášen (DevTools → Application → Local Storage)

---

## ČÁST 9: Deploy na Firebase Hosting

### 9.1 Instalace Firebase CLI

```bash
npm install -g firebase-tools
firebase login
```

### 9.2 Inicializace hostingu

```bash
firebase init hosting
```

Průvodce se zeptá:
- **Project:** vyber svůj Firebase projekt
- **Public directory:** zadej `dist`
- **Single-page app:** `Yes` (SPA routing)
- **Overwrite index.html:** `No`

### 9.3 Build a nasazení

```bash
npm run build      # Vite zkompiluje projekt do složky /dist
firebase deploy    # nahraje dist/ na Firebase Hosting
```

Po deployi dostaneš URL ve tvaru `https://learnpdf-xxxxx.web.app`.

### 9.4 Aktualizace po změnách

```bash
npm run build && firebase deploy
```

---

## ČÁST 10: Checklist před dokončením

Projdi každý bod a ověř funkčnost:

- [ ] Registrace emailem funguje a vytvoří dokument v Firestore `/users/{uid}`
- [ ] Přihlášení emailem funguje
- [ ] Google OAuth funguje
- [ ] Odhlášení funguje a přesměruje na `/login`
- [ ] Upload PDF funguje — soubor je v Storage, dokument v Firestore
- [ ] Cover obrázek se generuje a zobrazuje
- [ ] PDF Viewer zobrazí soubor (testovat s reálným PDF)
- [ ] Navigace stránkami funguje a ukládá se do Firestore
- [ ] SectionTree zobrazuje sekce s správnými ikonami
- [ ] LLM zpracování sekce funguje (zkontroluj Firestore → cards a questions)
- [ ] FlipCard se otočí a SM-2 hodnocení se uloží
- [ ] Test se vytvoří a průchod funguje
- [ ] Výsledky testu se uloží do Firestore
- [ ] RSVP overlay přehrává text slovo po slově
- [ ] TTS přehrává text hlasem (testovat na fyzickém zařízení pro iOS)
- [ ] Nastavení se ukládají a aplikují (font, schéma, WPM)
- [ ] Swipe-to-delete maže PDF z Firestore i Storage
- [ ] Offline režim — kartičky jsou dostupné bez internetu

---

## PŘÍLOHA A: Přehled datové struktury Firestore

```
users/
  {userId}/
    email: string
    createdAt: Timestamp
    preferences: { font, fontSize, colorScheme, rsvpWpm, ttsRate }

pdfs/
  {pdfId}/
    userId: string
    title: string
    author: string
    fileURL: string
    coverURL: string
    fileSize: number
    pageCount: number
    uploadedAt: Timestamp
    lastOpenedAt: Timestamp
    lastOpenedPage: number
    readingProgress: number (0-100)
    sections: Section[]

cards/
  {cardId}/
    userId, pdfId, sectionId: string
    front, back: string
    hint?: string
    createdAt: Timestamp
    nextReview: Timestamp
    interval: number
    repetitions: number
    easeFactor: number

questions/
  {questionId}/
    userId, pdfId, sectionId: string
    text: string
    type: 'multiple_choice' | 'true_false'
    options?: string[]
    correctAnswer: string
    explanation?: string
    createdAt: Timestamp

tests/
  {testId}/
    userId, pdfId: string
    questionIds: string[]
    score?: number
    completedAt?: Timestamp
    createdAt: Timestamp
```

---

## PŘÍLOHA B: Pořadí vytváření souborů

Pokud začínáš od nuly, vytvárej soubory v tomto pořadí (každý závisí na předchozích):

1. `.env.local` — bez toho nic nefunguje
2. `src/lib/firebase.ts` — základ pro všechny Firebase operace
3. `src/types.ts` — typy potřebují všechny ostatní soubory
4. `src/lib/sm2.ts` — bez závislostí
5. `src/lib/pdfExtract.ts` — bez závislostí
6. `src/lib/llm.ts` — závisí na firebase.ts a types.ts
7. `src/hooks/useAuth.ts` — závisí na firebase.ts
8. `src/hooks/usePdf.ts` — závisí na firebase.ts a types.ts
9. `src/hooks/useCards.ts` — závisí na firebase.ts a types.ts
10. `src/hooks/usePreferences.ts` — závisí na firebase.ts a types.ts
11. `src/components/PdfCard.tsx` — závisí na types.ts
12. `src/components/SectionTree.tsx` — závisí na types.ts
13. `src/components/FlipCard.tsx` — závisí na types.ts
14. `src/components/QuizQuestion.tsx` — závisí na types.ts
15. `src/components/RsvpOverlay.tsx` — bez závislostí na custom typech
16. `src/components/TtsPlayer.tsx` — bez závislostí na custom typech
17. `src/pages/LoginPage.tsx` — závisí na hooks a firebase
18. `src/pages/LibraryPage.tsx` — závisí na všem výše
19. `src/pages/BookPage.tsx` — závisí na všem výše
20. `src/pages/TestPage.tsx` — závisí na types, firebase, QuizQuestion
21. `src/pages/SettingsPage.tsx` — závisí na hooks
22. `src/App.tsx` — importuje všechny stránky