import { collection, doc, writeBatch, serverTimestamp, Timestamp, getDoc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { LLMOutput, Section } from '../types';

const SYSTEM_PROMPT = `You are an expert educational content designer. You will receive a section of text from a document.

Return ONLY a valid JSON object — no markdown fences, no comments, no preamble.

QUALITY STANDARDS:
- Cards should test genuine understanding, not trivial recall
- Questions must be unambiguous with clearly correct answers
- Distractors (wrong options) should be plausible but definitively incorrect
- Explanations should teach, not just restate the answer
- Key terms should be domain-specific, non-obvious vocabulary
- Summary should capture the "so what" — the key insight, not just a list of topics

OUTPUT FORMAT:
{
  "summary": "A 3–5 sentence paragraph capturing the section's core argument or insight. Lead with the main idea, then support it. End with why it matters.",
  "keyTerms": [
    { "term": "Term", "definition": "Concise, precise definition in context" }
  ],
  "cards": [
    {
      "front": "Clear question or concept prompt",
      "back": "Accurate, complete answer (1–3 sentences)",
      "hint": "Optional nudge toward the answer without giving it away",
      "difficulty": "beginner | intermediate | advanced"
    }
  ],
  "questions": [
    {
      "text": "Question text ending with a question mark?",
      "type": "multiple_choice",
      "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
      "correctAnswer": "A) ...",
      "explanation": "Explain why this answer is correct AND briefly why the main distractor is wrong."
    },
    {
      "text": "A specific, falsifiable statement about the content.",
      "type": "true_false",
      "correctAnswer": "true | false",
      "explanation": "Cite the evidence from the text that makes this true or false."
    }
  ]
}

GENERATION TARGETS:
- Summary: exactly 3–5 sentences
- Key terms: 4–8 terms (prioritize terms a learner couldn't guess from context)
- Cards: 6–10 cards with varied difficulty (≥2 per level)
- Questions: 4–6 questions (at least 2 multiple_choice and 1 true_false)

STRICT RULES:
- Write in the same language as the input text
- Never invent facts not present in the source
- Cards and questions must not duplicate each other
- Multiple choice distractors must all be plausible
- Do not use "All of the above" or "None of the above" as options
- Prefer questions that require application or analysis over simple recall`;

export async function processSection(rawText: string) : Promise<LLMOutput> {
    const endpoint = import.meta.env.DEV
        ? '/api/nvidia/chat/completions'
        : 'https://integrate.api.nvidia.com/v1/chat/completions';

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };

    if (!import.meta.env.DEV) {
        headers.Authorization = `Bearer ${import.meta.env.VITE_NVIDIA_KEY}`;
    }

    const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
        model: 'meta/llama-3.1-70b-instruct',
        max_tokens: 2048,
        temperature: 0.3,
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: rawText.slice(0, 4000) },
        ],
        }),
    });

    if (!response.ok) {
        throw new Error(`NVIDIA API ERROR: ${response.status}`);
    }

    const data = await response.json()
    const raw = data.choices[0].message.content;


    // pokud je AI inteligentni, toto by tu nemuselo byt ale NENI
    try {
        const clean = raw.replace(/```json|```/g, '').trim();
        return JSON.parse(clean);
    } catch {
        console.error('LLM JSON PARSE ERROR (aka. AI vraci nesmysly): ', raw);

        return {
            summary: '',
            keyTerms: [],
            cards: [],
            questions: []
        };
    }
}

export async function saveLLMResults(
        pdfId: string,
        sectionId: string,
        userId: string,
        output: LLMOutput
    ) : Promise<void> {
    const batch = writeBatch(db);

    output.cards.forEach(crd => {
        const ref = doc(collection(db, 'cards'));
        batch.set(ref, {
            ...crd,
            pdfId,
            sectionId,
            userId,
            createdAt: serverTimestamp(),
            nextReview: Timestamp.now(),
            interval: 1,
            repetitions: 0,
            easefactor: 2.5,
        });
    });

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

    // Mega ulozeni nakonec !!! DULEZITE !!!
    await batch.commit();
    // !!! konec DULEZITE !!!

    const pdfRef = doc(db, 'pdfs', pdfId);
    const pdfSnap = await getDoc(pdfRef);

    if (pdfSnap.exists()) {
        const sections: Section[] = pdfSnap.data().sections || [];

        const updatedSections = sections.map(s => {
            if(s.id == sectionId) {
                return {
                    ...s,
                    processed: true,
                    summary: output.summary,
                    ketTerms : output.keyTerms,
                };
            }
            return s;
        });

        await updateDoc(pdfRef, {sections: updatedSections});
    }
}



