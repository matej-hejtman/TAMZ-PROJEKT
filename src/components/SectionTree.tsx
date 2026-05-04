import { IonList, IonItem, IonLabel, IonCheckbox, IonIcon } from '@ionic/react';
import { checkmarkCircle, timeOutline, ellipseOutline, alertCircle } from 'ionicons/icons';
import { Section } from '../types';

interface Props {
  sections: Section[];
  checkable?: boolean;
  selectedIds?: string[];
  onSelect?: (sectionId: string, checked: boolean) => void;
  onNavigate?: (section: Section) => void;
}

function getStatusIcon(section: Section) {
  if (section.processed) return checkmarkCircle;
  if (section.rawText) return timeOutline;
  return ellipseOutline;
}

const SectionTree: React.FC<Props> = ({sections, checkable = false, selectedIds = [], onSelect, onNavigate}) => {
  return (
    <IonList>
        {
            sections.map(section => (
                <IonItem
                    key={section.id}
                    style={{'--padding-start': section.level === 2 ? '32px' : '16px'}}
                    button={!checkable}
                    onClick={() => {
                        if (!checkable && onNavigate) {
                            onNavigate(section);
                        }
                    }}
                    >
                    {
                        checkable ? (
                            <IonCheckbox
                            slot='start'
                            checked={selectedIds.includes(section.id)}
                            onIonChange={e => onSelect?.(section.id, e.detail.checked)}
                            />
                        ) : (
                            <IonIcon
                                slot='start'
                                icon={getStatusIcon(section)}
                                color={section.processed ? 'success' : 'medium'}
                            />
                        )
                    }

                    <IonLabel>
                        <h2 style={{
                            fontWeight: section.level === 1 ? 'bold' : 'normal',
                            fontSize: section.level === 2 ? '0.9rem' : '1rem',
                        }}>
                            {section.title}
                        </h2>

                        <p>Pages {section.pageStart} - {section.pageEnd}</p>
                    </IonLabel>
                </IonItem>
            ))
        }
    </IonList>
  );
};

export default SectionTree;
