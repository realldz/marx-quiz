// Script to parse the markdown file and generate questions.js
const fs = require('fs');
const path = require('path');

const mdContent = fs.readFileSync(path.join(__dirname, 'Đề cương ôn tập Triết học.md'), 'utf-8');

const lines = mdContent.split('\n');

const questions = [];
let currentChapter = 0;
let currentQuestion = null;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect chapter headers
    if (line.includes('CHƯƠNG 1')) currentChapter = 1;
    else if (line.includes('CHƯƠNG 2')) currentChapter = 2;
    else if (line.includes('CHƯƠNG 3')) currentChapter = 3;

    // Detect question start: number followed by period
    const qMatch = line.match(/^(\d+)\.\s+(.+)/);
    if (qMatch) {
        const qNum = parseInt(qMatch[1]);
        const qText = qMatch[2].replace(/\s+$/, '').replace(/\\-/g, '-').replace(/\\\./g, '.').replace(/\\/g, '');
        if (currentQuestion) {
            questions.push(currentQuestion);
        }
        currentQuestion = {
            id: qNum,
            chapter: currentChapter,
            text: qText,
            options: [],
            correctIndex: -1,
            explanation: ''
        };
        continue;
    }

    // Detect options
    if (currentQuestion) {
        // Match lines starting with * (option lines)
        const optMatch = line.match(/^\*\s+(.+)/);
        if (optMatch) {
            let optText = optMatch[1];
            let isCorrect = false;
            let explanation = '';

            // Check if this option is bold (correct answer)
            if (optText.includes('**')) {
                isCorrect = true;
            }

            // Extract explanation
            const explMatch = optText.match(/\*\(Giải thích:\s*(.+?)\)\.\*/);
            if (explMatch) {
                explanation = explMatch[1];
            }

            // Clean up the option text
            // Remove bold markers
            optText = optText.replace(/\*\*/g, '');
            // Remove explanation part
            optText = optText.replace(/\s*\*\(Giải thích:.*?\)\.\*/, '');
            // Remove leading letter labels like "A. ", "a. ", "B. "
            optText = optText.replace(/^[A-Ea-e]\.\s*/, '');
            // Clean escapes
            optText = optText.replace(/\\-/g, '-').replace(/\\\./g, '.').replace(/\\/g, '');
            // Trim
            optText = optText.trim();

            const optIndex = currentQuestion.options.length;
            currentQuestion.options.push(optText);

            if (isCorrect) {
                currentQuestion.correctIndex = optIndex;
                if (explanation) {
                    currentQuestion.explanation = explanation;
                }
            }
        }
    }
}

// Push last question
if (currentQuestion) {
    questions.push(currentQuestion);
}

// Clean up explanations
questions.forEach(q => {
    q.explanation = q.explanation.replace(/\\-/g, '-').replace(/\\\./g, '.').replace(/\\/g, '');
});

// Generate JavaScript file
const output = `// Auto-generated from "Đề cương ôn tập Triết học.md"
// Total: ${questions.length} questions, 3 chapters
const QUESTIONS = ${JSON.stringify(questions, null, 2)};
`;

fs.writeFileSync(path.join(__dirname, 'questions.js'), output, 'utf-8');
console.log(`Generated ${questions.length} questions`);
console.log(`Chapter 1: ${questions.filter(q => q.chapter === 1).length}`);
console.log(`Chapter 2: ${questions.filter(q => q.chapter === 2).length}`);
console.log(`Chapter 3: ${questions.filter(q => q.chapter === 3).length}`);

// Validate
const noCorrect = questions.filter(q => q.correctIndex === -1);
if (noCorrect.length > 0) {
    console.warn(`WARNING: ${noCorrect.length} questions have no correct answer:`, noCorrect.map(q => q.id));
}
