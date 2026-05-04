import { IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonCardSubtitle, IonProgressBar } from '@ionic/react';
import { PdfDocument } from '../types';

interface Props {
  pdf: PdfDocument;
  onClick: () => void;
}

const PdfCard: React.FC<Props> = ({ pdf, onClick }) => {
  const coverUrl = pdf.coverURL ?? pdf.coverUrl;
  const readingProgress = pdf.readingProgress ?? pdf.redingProgress ?? 0;

  return (
    <IonCard onClick={onClick} style={{cursor: 'pointer'}}>
        {
            coverUrl ? (
                <img
                    src={coverUrl}
                    alt={pdf.title}
                    style={{width: '100%', height: '100px', objectFit: 'cover'}}
                />
            ) : (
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
            )
        }

        <IonCardHeader>
            <IonCardTitle>
                {pdf.title}
            </IonCardTitle>
            {
                pdf.author && 
                <IonCardSubtitle>
                    {pdf.author}
                </IonCardSubtitle>
            }
        </IonCardHeader>
        <IonCardContent>
            <IonProgressBar value={readingProgress / 100} />
            <small>{readingProgress}% read</small>
            {
                pdf.lastOpenedAt && (
                    <p>
                        <small>
                            Last Opened: {pdf.lastOpenedAt.toDate().toLocaleDateString('cs-CZ')}
                        </small>
                    </p>
                )
            }
        </IonCardContent>
    </IonCard>
  );
};

export default PdfCard;
