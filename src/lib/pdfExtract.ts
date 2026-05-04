import * as pdfjs from 'pdfjs-dist';
import { PDFDocumentProxy } from 'pdfjs-dist';
import { Section } from '../types';

export async function extractSections(pdfDoc: PDFDocumentProxy): Promise<Section[]> {
    const outline = await pdfDoc.getOutline();

    if (outline && outline.length > 0) {
        const sections: Section[] = [];

        for (let i = 0; i < outline.length; i++) {
            const item = outline[i];

            try {
                const dest = await pdfDoc.getDestination(item.dest as string);
                const pageIndex = await pdfDoc.getPageIndex(dest?.[0]);
                const pageStart = pageIndex + 1; // stranky nejsou 0,1.. jsou 1,2,... 
            
                let pageEnd = pdfDoc.numPages;

                if(i+1 < outline.length) {
                    const nextDest = await pdfDoc.getDestination(outline[i + 1].dest as string);
                    const nextPageIndex = await pdfDoc.getPageIndex(nextDest?.[0]);
                    pageEnd = nextPageIndex;
                }

                sections.push({
                    id: crypto.randomUUID(),
                    title: item.title || `Section ${i + 1}`,
                    level: 1,
                    pageStart,
                    pageEnd,
                    rawText: '',
                    processed: false,
                });
            } catch {
                // proste nema platny cil
                continue;
            }
        }
    
        if (sections.length > 0) return sections;
    }

    // boze, pdfko je cely jen jedna sekce :(((((((

    return [{
        id: crypto.randomUUID(),
        title: 'Full document',
        level: 1,
        pageStart: 1,
        pageEnd: pdfDoc.numPages,
        rawText: '',
        processed: false,
    }];
}

export async function extractText(
    pdfDoc: PDFDocumentProxy,
    pageStart: number,
    pageEnd: number
) : Promise<string> {
    let text = '';

    for (let i = pageStart; i <= Math.min(pageEnd, pdfDoc.numPages); i++) {
        const page = await pdfDoc.getPage(i);
        const content = await page.getTextContent();

        text += content.items.map((item: any) => item.str).join(' ') + '\n';
    }

    return text;
}