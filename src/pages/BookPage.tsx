import { useState, useCallback, useMemo, useRef } from 'react';
import { useParams, useHistory } from 'react-router-dom';
import { IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonSegment, IonSegmentButton, IonLabel, IonButton, IonButtons, IonModal, IonLoading, IonText, IonChip, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonSpinner, IonList, IonItem } from '@ionic/react';
import { Document, Page, pdfjs } from 'react-pdf';
import reactPdfWorkerSrc from 'react-pdf/node_modules/pdfjs-dist/build/pdf.worker.min.mjs?url';
import { doc, addDoc, collection, serverTimestamp, updateDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { usePdf } from '../hooks/usePdf';
import { useAuth } from '../hooks/useAuth';
import { useCards } from '../hooks/useCards';
import { UsePreferences } from '../hooks/usePreferences';
import { processSection, saveLLMResults } from '../lib/llm';
import { sm2 } from '../lib/sm2';
import { Section, Card } from '../types';
import SectionTree from '../components/SectionTree';
import FlipCard from '../components/FlipCard';
import RsvpOverlay from '../components/RsvpOverlay';
import TtsPlayer from '../components/TtsPlayer';

type ProcessingStatus = 'idle' | 'pending' | 'done' | 'error';

pdfjs.GlobalWorkerOptions.workerSrc = reactPdfWorkerSrc;

const BookPage: React.FC = () => {
    const { pdfId } = useParams<{ pdfId: string }>();
    const history = useHistory();
    const { user } = useAuth();
    const { pdf, loading } = usePdf(pdfId);
    const { cards } = useCards(pdfId, user?.uid || '');
    const { preferences, savePreferences } = UsePreferences(user?.uid);

    const [activeTab, setActiveTab] = useState<'reading' | 'learning'>('reading');

    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);

    const [selectedSections, setSelectedSections] = useState<string[]>([]);

    const [processingStatus, setProcessingStatus] = useState<Record<string, ProcessingStatus>>({});

    const [showCards, setShowCards] = useState(false);
    const [currentCardIndex, setCurrentCardIndex] = useState(0);
    const [sectionCards, setSectionCards] = useState<Card[]>([]);

    const [showRsvp, setShowRsvp] = useState(false);
    const [rsvpText, setRsvpText] = useState('');

    const [ttsText, setTtsText] = useState('');
    const documentOptions = useMemo(
      () => ({
        standardFontDataUrl: `${window.location.origin}/standard_fonts/`,
        wasmUrl: `${window.location.origin}/pdfjs-wasm/`,
      }),
      []
    );
    const documentFile = useMemo(
      () =>
        pdf
          ? (import.meta.env.DEV
            ? `/api/pdf?url=${encodeURIComponent(pdf.fileURL)}`
            : pdf.fileURL)
          : '',
      [pdf]
    );

    const handleSectionNavigate = (section: Section) => {
        setCurrentPage(section.pageStart);
        setTtsText(section.rawText);
    };

    const handleProcess = async () => {
        if (!user || !pdf) return;

        for (const sectionId of selectedSections) {
            const section = pdf.sections.find(s => s.id === sectionId);
            if (!section || section.processed) continue;

            setProcessingStatus(prev => ({ ...prev, [sectionId]: 'pending' }));

            try {
                const output = await processSection(section.rawText);
                await saveLLMResults(pdfId, sectionId, user.uid, output);
                setProcessingStatus(prev => ({ ...prev, [sectionId]: 'done' }));
            } catch {
                setProcessingStatus(prev => ({ ...prev, [sectionId]: 'error' }));
            }
        }
    };

    const handleStartCards = async (sectionId: string) => {
        const filtered = cards.filter(c => c.sectionId === sectionId);
        setSectionCards(filtered);
        setCurrentCardIndex(0);
        setShowCards(true);
    };

    const handleRate = async (card: Card, rating: 1 | 2 | 4 | 5) => {
        const updates = sm2(card, rating);
        await updateDoc(doc(db, 'cards', card.id), updates);

        if (currentCardIndex < sectionCards.length - 1) {
        setCurrentCardIndex(i => i + 1);
        } else {
        setShowCards(false);
        }
    };

    const handleStartTest = async (sectionId: string) => {
        if (!user) return;

        const q = query(
            collection(db, 'questions'),
            where('pdfId', '==', pdfId),
            where('sectionId', '==', sectionId),
            where('userId', '==', user.uid)
        );

        const snapshot = await getDocs(q);
        const questionIds = snapshot.docs.map(d => d.id);

        if (questionIds.length === 0) {
        alert('No questions for this section, you need to create them first');
        return;
        }

        const testRef = await addDoc(collection(db, 'tests'), {
            pdfId,
            userId: user.uid,
            questionIds,
            createdAt: serverTimestamp(),
        });

        history.push(`/test/${testRef.id}`);
    };

    const savePageRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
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
        }, 2000);
    }, [pdf, pdfId, db]);

    if (loading) return <IonLoading isOpen message="Loading..." />;
    if (!pdf) return (
        <IonPage>
        <IonContent>
            <IonText><p>PDF not Found</p></IonText>
        </IonContent>
        </IonPage>
    );

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => history.goBack()}>Back</IonButton>
          </IonButtons>
          <IonTitle>{pdf.title}</IonTitle>
          <IonButtons slot="end">
            {activeTab === 'reading' && (
              <IonButton onClick={() => {
                const text = ttsText || pdf.sections.map(s => s.rawText).join(' ');
                setRsvpText(text);
                setShowRsvp(true);
              }}>
                RSVP
              </IonButton>
            )}
          </IonButtons>
        </IonToolbar>

        <IonToolbar>
          <IonSegment
            value={activeTab}
            onIonChange={e => setActiveTab(e.detail.value as 'reading' | 'learning')}
          >
            <IonSegmentButton value="reading">
              <IonLabel>Reading</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="learning">
              <IonLabel>Learning</IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>

      <IonContent scrollY={false}>
        {activeTab === 'reading' && (
          <div style={{ display: 'flex', height: '100%' }}>
            <div style={{
              width: '250px',
              overflowY: 'auto',
              borderRight: '1px solid #eee',
              display: window.innerWidth < 768 ? 'none' : 'block',
            }}>
              <SectionTree
                sections={pdf.sections}
                onNavigate={handleSectionNavigate}
              />
            </div>

            <div style={{ flex: 1, overflowY: 'auto', height: '100%' }}>
                <Document
                    file={documentFile}
                    options={documentOptions}
                    onLoadSuccess={({ numPages }) => setTotalPages(numPages)}
                    loading={<div style={{ padding: '32px', textAlign: 'center' }}><IonSpinner /></div>}
                    error={<IonText color="danger"><p>Loading PDF failed.</p></IonText>}
                >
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

              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', padding: '16px' }}>
                <IonButton
                  disabled={currentPage <= 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  ◀ Previous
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
                  Next ▶
                </IonButton>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'learning' && (
          <div style={{ overflowY: 'auto', height: '100%' }}>
            <div style={{ padding: '16px' }}>
              <IonButton
                expand="block"
                disabled={selectedSections.length === 0}
                onClick={handleProcess}
              >
                Create questions for this Section ({selectedSections.length})
              </IonButton>
            </div>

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

            {pdf.sections.filter(s => s.processed).map(section => {
              const status = processingStatus[section.id];
              const sectionCardCount = cards.filter(c => c.sectionId === section.id).length;

              return (
                <IonCard key={section.id} style={{ margin: '16px' }}>
                  <IonCardHeader>
                    <IonCardTitle>{section.title}</IonCardTitle>
                  </IonCardHeader>
                  <IonCardContent>
                    {status === 'pending' && <IonSpinner />}
                    {status === 'error' && (
                      <IonText color="danger"><p>Error while Creating Questions.</p></IonText>
                    )}

                    {section.summary && <p>{section.summary}</p>}

                    {section?.ketTerms && section?.ketTerms.length > 0 && (
                      <div>
                        {section.ketTerms.map(term => (
                          <IonChip key={term}>{term}</IonChip>
                        ))}
                      </div>
                    )}

                    <div style={{ marginTop: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {sectionCardCount > 0 && (
                        <IonButton
                          size="small"
                          onClick={() => handleStartCards(section.id)}
                        >
                          {sectionCardCount} Cards
                        </IonButton>
                      )}
                      <IonButton
                        size="small"
                        color="secondary"
                        onClick={() => handleStartTest(section.id)}
                      >
                        Take a Test
                      </IonButton>
                    </div>
                  </IonCardContent>
                </IonCard>
              );
            })}
          </div>
        )}
      </IonContent>

      {activeTab === 'reading' && (
        <TtsPlayer
          text={ttsText || pdf.sections[0]?.rawText || ''}
          rate={preferences.ttsRate}
          onRateChange={rate => savePreferences({ ...preferences, ttsRate: rate })}
        />
      )}

      <RsvpOverlay
        isOpen={showRsvp}
        text={rsvpText}
        wpm={preferences.rsvpWpm}
        onClose={() => setShowRsvp(false)}
        onWpmChange={wpm => savePreferences({ ...preferences, rsvpWpm: wpm })}
      />

      <IonModal isOpen={showCards} onDidDismiss={() => setShowCards(false)}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Cards ({currentCardIndex + 1}/{sectionCards.length})</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={() => setShowCards(false)}>Close</IonButton>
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
              <IonText><h2>All Cards Done :) </h2></IonText>
              <IonButton onClick={() => setShowCards(false)}>Close</IonButton>
            </div>
          )}
        </IonContent>
      </IonModal>
    </IonPage>
  );
};

export default BookPage;
