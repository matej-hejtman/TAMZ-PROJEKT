import { useState, useEffect, useRef } from 'react';
import { useHistory } from 'react-router-dom';
import { IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonFab, IonFabButton, IonIcon, IonModal, IonButton, IonProgressBar, IonGrid, IonRow, IonCol, IonText, IonLoading, IonItem, IonItemSliding, IonItemOptions, IonItemOption, IonList, IonButtons } from '@ionic/react';
import { add, trash } from 'ionicons/icons';
import { collection, query, where, onSnapshot, doc, deleteDoc, setDoc, Timestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { db, storage } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { extractSections } from '../lib/pdfExtract';
import { PdfDocument } from '../types';
import PdfCard from '../components/PdfCard';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;

const LibraryPage: React.FC = () => {
    
    const history = useHistory();
    const { user, loading } = useAuth();

    const [pdfs, setPdfs] = useState<PdfDocument[]>([]);

    const [showUpload, setShowUpload] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploading, setUploading] = useState(false);
    const [uploadStatus, setUploadStatus] = useState('');
    const [uploadError, setUploadError] = useState('');

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!loading && !user) {
            history.replace('/login');
        }
    }, [user, loading]);

    useEffect(() => {
        if (!user) return;

        const q = query(
            collection(db, 'pdfs'),
            where('userId', '==', user.uid)
        );

        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as PdfDocument));
                data.sort((a, b) => {
                    const aTime = a.lastOpenedAt?.toMillis?.() ?? a.uploadedAt?.toMillis?.() ?? 0;
                    const bTime = b.lastOpenedAt?.toMillis?.() ?? b.uploadedAt?.toMillis?.() ?? 0;
                    return bTime - aTime;
                });
                setPdfs(data);
            },
            (err) => {
                console.error('Failed to load library:', err);
            }
        );

        return unsubscribe;
    }, [user]);

    const generateCover = async (pdfDoc: any): Promise<Blob | null> => {
        try {
            const page = await pdfDoc.getPage(1);
            const scale = 0.5;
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

    const waitForUpload = (task: ReturnType<typeof uploadBytesResumable>) =>
        new Promise<void>((resolve, reject) => {
            task.on('state_changed', undefined, reject, resolve);
        });

    const handleUpload = async (file: File) => {
        if (!user) return;
        if (!file.name.toLowerCase().endsWith('.pdf')) {
            setUploadStatus('Only PDF files are supported');
            return;
        }

        setUploading(true);
        setUploadProgress(0);
        setUploadError('');

        try {
        const pdfId = crypto.randomUUID();

        setUploadStatus('Uploading file...');
      
        const storageRef = ref(storage, `pdfs/${user.uid}/${pdfId}.pdf`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        await new Promise<void>((resolve, reject) => {
            uploadTask.on(
                'state_changed',
                (snapshot) => {
                    const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                    setUploadProgress(progress / 3); // Prvni tretina
                },
                reject,
                resolve
        );
        });

        const fileURL = await getDownloadURL(storageRef);

        setUploadStatus('Analising PDF...');
        const arrayBuffer = await file.arrayBuffer();
        const pdfDoc = await pdfjs.getDocument({
            data: arrayBuffer,
            standardFontDataUrl: `${window.location.origin}/standard_fonts/`,
            wasmUrl: `${window.location.origin}/pdfjs-wasm-v57/`,
        }).promise;
        setUploadProgress(50); // polovina...

        setUploadStatus('Recognising Sections...');
        const sections = await extractSections(pdfDoc);
        setUploadProgress(60); // 60%

        setUploadStatus('Extrahuji text...');
        const { extractText } = await import('../lib/pdfExtract');
        for (let i = 0; i < sections.length; i++) {
            sections[i].rawText = await extractText(pdfDoc, sections[i].pageStart, sections[i].pageEnd);
            setUploadProgress(60 + (i / sections.length) * 20); // ostatni :(
        }

        setUploadStatus('Generating Icon...');
        const coverBlob = await generateCover(pdfDoc);
        let coverURL = '';

        if (coverBlob) {
            const coverRef = ref(storage, `covers/${user.uid}/${pdfId}.jpg`);
            const coverUploadTask = uploadBytesResumable(coverRef, coverBlob);
            await waitForUpload(coverUploadTask);
            coverURL = await getDownloadURL(coverRef);
        }
        setUploadProgress(90); // skoro hotovson

        setUploadStatus('Saving PDF ...');
        await setDoc(doc(db, 'pdfs', pdfId), {
            userId: user.uid,
            title: file.name.replace('.pdf', ''),
            author: '',
            fileURL,
            coverURL,
            fileSize: file.size,
            pageCount: pdfDoc.numPages,
            uploadedAt: Timestamp.now(),
            lastOpenedAt: Timestamp.now(),
            lastOpenedPage: 1,
            readingProgress: 0,
            sections,
        });

      setUploadProgress(100);
      setUploadStatus('All set!'); // endlich

      setTimeout(() => { // toto tuy musi byt jinak by to neslo videt
        setShowUpload(false);
        setUploading(false);
        setUploadStatus('');
        setUploadProgress(0);
      }, 1000);

    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown upload error';
      setUploadStatus(`ERROR: ${message}`);
      setUploadError(message);
      setUploading(false);
    }
  };

  const handleDelete = async (pdf: PdfDocument) => {
        if (!user) return;

        try {
        await deleteDoc(doc(db, 'pdfs', pdf.id));

        if (pdf.fileURL) {
            try {
            const fileRef = ref(storage, `pdfs/${user.uid}/${pdf.id}.pdf`);
            await deleteObject(fileRef);
            } catch {}
        }

        if (pdf.coverURL || pdf.coverUrl) {
            try {
            const coverRef = ref(storage, `covers/${user.uid}/${pdf.id}.jpg`);
            await deleteObject(coverRef);
            } catch {}
        }
        } catch (err: any) {
            console.error('ERROR WHILE DELETING', err);
        }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Pangolin PDF - Library</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink="/settings">Settings</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        {pdfs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px' }}>
            <IonText color="medium">
              <p>No books yet</p>
              <p>Add some :)</p>
            </IonText>
          </div>
        ) : (
          <IonList>
            {pdfs.map(pdf => (
              <IonItemSliding key={pdf.id}>
                <IonItem lines="none">
                  <PdfCard
                    pdf={pdf}
                    onClick={() => history.push(`/book/${pdf.id}`)}
                  />
                </IonItem>

                <IonItemOptions side="end">
                  <IonItemOption color="danger" onClick={() => handleDelete(pdf)}>
                    <IonIcon icon={trash} />
                    Delete
                  </IonItemOption>
                </IonItemOptions>
              </IonItemSliding>
            ))}
          </IonList>
        )}

        <IonFab vertical="bottom" horizontal="end" slot="fixed">
          <IonFabButton onClick={() => setShowUpload(true)}>
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>

        <IonModal isOpen={showUpload} onDidDismiss={() => {
          if (!uploading) setShowUpload(false);
        }}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Upload PDF</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => {
                  if (!uploading) setShowUpload(false);
                }}>
                  Close
                </IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>

          <IonContent className="ion-padding">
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
              <>
                {uploadError && (
                  <IonText color="danger">
                    <p style={{ marginBottom: '12px' }}>Upload failed: {uploadError}</p>
                  </IonText>
                )}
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
                    <h3>Pick your PDF</h3>
                    <p>Click and pick, or drag and drop your PDF here</p>
                  </IonText>
                  <IonButton onClick={() => fileInputRef.current?.click()}>
                    Pick PDF
                  </IonButton>
                </div>
              </>
            ) : (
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
