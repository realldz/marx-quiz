// ============ State ============
let selectedChapter = 'all';
let practiceQuestions = [];
let practiceIndex = 0;
let practiceAnswered = false;

let examQuestions = [];
let examAnswers = [];
let examIndex = 0;
let examTimer = null;
let examStartTime = null;
let examElapsed = 0;

let stats = JSON.parse(localStorage.getItem('quiz-stats') || '{"practiced":0,"correct":0,"wrongQuestions":[]}');
if (!stats.wrongQuestions) stats.wrongQuestions = [];

// ============ Init ============
document.addEventListener('DOMContentLoaded', () => {
    updateStats();
    updateChapterCounts();
});

function updateChapterCounts() {
    const counts = { all: QUESTIONS.length };
    QUESTIONS.forEach(q => {
        counts[q.chapter] = (counts[q.chapter] || 0) + 1;
    });
    document.querySelectorAll('.chip').forEach(chip => {
        const ch = chip.dataset.chapter;
        if (counts[ch] !== undefined) {
            const label = ch === 'all' ? 'Tất cả' : `Chương ${ch}`;
            chip.textContent = `${label} (${counts[ch]})`;
        }
    });
}

function updateStats() {
    document.getElementById('stat-practiced').textContent = stats.practiced;
    document.getElementById('stat-correct').textContent = stats.correct;
    document.getElementById('stat-accuracy').textContent = stats.practiced > 0
        ? Math.round(stats.correct / stats.practiced * 100) + '%'
        : '--%';

    const wrongCount = stats.wrongQuestions.length;
    const btnWrong = document.getElementById('btn-wrong-practice');
    if (btnWrong) {
        btnWrong.style.display = wrongCount > 0 ? 'flex' : 'none';
        const countSpan = document.getElementById('wrong-count');
        if (countSpan) countSpan.textContent = wrongCount;
    }
}

function saveStats() {
    localStorage.setItem('quiz-stats', JSON.stringify(stats));
    updateStats();
}

// ============ Screen Management ============
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
    window.scrollTo(0, 0);
}

function goHome() {
    stopExamTimer();
    showScreen('home-screen');
    updateStats();
}

// ============ Chapter Filter ============
function toggleChapter(btn) {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    selectedChapter = btn.dataset.chapter;
}

function getFilteredQuestions() {
    if (selectedChapter === 'all') return [...QUESTIONS];
    return QUESTIONS.filter(q => q.chapter === parseInt(selectedChapter));
}

// ============ Shuffle ============
function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// ============ Practice Mode ============
function startPractice() {
    practiceQuestions = shuffle(getFilteredQuestions());
    practiceIndex = 0;
    practiceAnswered = false;
    showScreen('practice-screen');
    renderPracticeQuestion();
}

function startWrongPractice() {
    if (stats.wrongQuestions.length === 0) return;
    practiceQuestions = shuffle(QUESTIONS.filter(q => stats.wrongQuestions.includes(q.id)));
    practiceIndex = 0;
    practiceAnswered = false;
    showScreen('practice-screen');
    renderPracticeQuestion();
}

function renderPracticeQuestion() {
    if (practiceIndex >= practiceQuestions.length) {
        practiceIndex = 0;
        practiceQuestions = shuffle(practiceQuestions);
    }

    const q = practiceQuestions[practiceIndex];
    practiceAnswered = false;

    document.getElementById('practice-progress').textContent = `${practiceIndex + 1}/${practiceQuestions.length}`;
    document.getElementById('practice-progress-bar').style.width = `${(practiceIndex + 1) / practiceQuestions.length * 100}%`;
    document.getElementById('practice-q-number').textContent = `Câu ${q.id} · Chương ${q.chapter}`;
    document.getElementById('practice-q-text').textContent = q.text;

    const optionsEl = document.getElementById('practice-options');
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
    optionsEl.innerHTML = q.options.map((opt, i) => `
        <button class="option-btn" onclick="selectPracticeAnswer(${i})" id="practice-opt-${i}">
            <span class="option-label">${labels[i]}</span>
            <span class="option-text">${escapeHtml(opt)}</span>
        </button>
    `).join('');

    document.getElementById('practice-explanation').classList.add('hidden');
    document.getElementById('practice-next-btn').classList.add('hidden');
}

function selectPracticeAnswer(index) {
    if (practiceAnswered) return;
    practiceAnswered = true;

    const q = practiceQuestions[practiceIndex];
    const isCorrect = index === q.correctIndex;

    // Update stats
    stats.practiced++;
    if (isCorrect) {
        stats.correct++;
        stats.wrongQuestions = stats.wrongQuestions.filter(id => id !== q.id);
    } else {
        if (!stats.wrongQuestions.includes(q.id)) {
            stats.wrongQuestions.push(q.id);
        }
    }
    saveStats();

    // Mark all options
    q.options.forEach((_, i) => {
        const btn = document.getElementById(`practice-opt-${i}`);
        btn.classList.add('disabled');
        if (i === q.correctIndex) {
            btn.classList.add('correct');
            btn.innerHTML = btn.innerHTML + '<span class="option-result">✅</span>';
        } else if (i === index && !isCorrect) {
            btn.classList.add('wrong');
            btn.innerHTML = btn.innerHTML + '<span class="option-result">❌</span>';
        }
    });

    // Show explanation
    if (q.explanation) {
        document.getElementById('practice-explanation-text').textContent = q.explanation;
        document.getElementById('practice-explanation').classList.remove('hidden');
    }

    document.getElementById('practice-next-btn').classList.remove('hidden');

    // Scroll to show explanation/next button
    setTimeout(() => {
        document.getElementById('practice-next-btn').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
}

function nextPracticeQuestion() {
    practiceIndex++;
    renderPracticeQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============ Exam Mode ============
function showExamSetup() {
    startExam();
}

function startExam() {
    const pool = getFilteredQuestions();
    const count = Math.min(40, pool.length);
    examQuestions = shuffle(pool).slice(0, count);
    examAnswers = new Array(count).fill(-1);
    examIndex = 0;

    showScreen('exam-screen');
    startExamTimer();
    renderExamDots();
    renderExamQuestion();
}

function startExamTimer() {
    examStartTime = Date.now();
    examElapsed = 0;
    if (examTimer) clearInterval(examTimer);
    examTimer = setInterval(() => {
        examElapsed = Math.floor((Date.now() - examStartTime) / 1000);
        const m = Math.floor(examElapsed / 60);
        const s = examElapsed % 60;
        document.getElementById('exam-timer').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }, 1000);
}

function stopExamTimer() {
    if (examTimer) {
        clearInterval(examTimer);
        examTimer = null;
    }
}

function renderExamDots() {
    const dotsEl = document.getElementById('exam-dots');
    dotsEl.innerHTML = examQuestions.map((_, i) =>
        `<button class="dot${i === examIndex ? ' current' : ''}${examAnswers[i] !== -1 ? ' answered' : ''}" onclick="goToExamQuestion(${i})"></button>`
    ).join('');
}

function renderExamQuestion() {
    const q = examQuestions[examIndex];
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];

    document.getElementById('exam-progress').textContent = `${examIndex + 1}/${examQuestions.length}`;
    document.getElementById('exam-progress-bar').style.width = `${(examIndex + 1) / examQuestions.length * 100}%`;
    document.getElementById('exam-q-number').textContent = `Câu ${examIndex + 1} · (Đề gốc: Câu ${q.id})`;
    document.getElementById('exam-q-text').textContent = q.text;

    const optionsEl = document.getElementById('exam-options');
    optionsEl.innerHTML = q.options.map((opt, i) => `
        <button class="option-btn${examAnswers[examIndex] === i ? ' selected' : ''}" onclick="selectExamAnswer(${i})" id="exam-opt-${i}">
            <span class="option-label">${labels[i]}</span>
            <span class="option-text">${escapeHtml(opt)}</span>
        </button>
    `).join('');

    // Nav buttons
    document.getElementById('exam-prev-btn').disabled = examIndex === 0;
    document.getElementById('exam-next-btn').disabled = examIndex === examQuestions.length - 1;
    document.getElementById('exam-next-btn').textContent = examIndex === examQuestions.length - 1 ? 'Nộp bài' : 'Tiếp →';
    if (examIndex === examQuestions.length - 1) {
        document.getElementById('exam-next-btn').onclick = submitExam;
    } else {
        document.getElementById('exam-next-btn').onclick = nextExamQuestion;
    }

    renderExamDots();
}

function selectExamAnswer(index) {
    examAnswers[examIndex] = index;
    renderExamQuestion();
}

function nextExamQuestion() {
    if (examIndex < examQuestions.length - 1) {
        examIndex++;
        renderExamQuestion();
    }
}

function prevExamQuestion() {
    if (examIndex > 0) {
        examIndex--;
        renderExamQuestion();
    }
}

function goToExamQuestion(index) {
    examIndex = index;
    renderExamQuestion();
}

function confirmExitExam() {
    if (confirm('Bạn có chắc muốn thoát? Bài làm sẽ không được lưu.')) {
        goHome();
    }
}

function submitExam() {
    const unanswered = examAnswers.filter(a => a === -1).length;
    if (unanswered > 0) {
        if (!confirm(`Bạn còn ${unanswered} câu chưa trả lời. Nộp bài ngay?`)) return;
    }

    stopExamTimer();

    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    examQuestions.forEach((q, i) => {
        if (examAnswers[i] === -1) {
            skipped++;
        } else if (examAnswers[i] === q.correctIndex) {
            correct++;
            stats.wrongQuestions = stats.wrongQuestions.filter(id => id !== q.id);
        } else {
            wrong++;
            if (!stats.wrongQuestions.includes(q.id)) {
                stats.wrongQuestions.push(q.id);
            }
        }
    });

    saveStats();

    const total = examQuestions.length;
    const score = Math.round(correct / total * 10 * 10) / 10; // Round to 1 decimal

    // Render result
    document.getElementById('score-value').textContent = score;
    const circle = document.getElementById('score-circle');
    circle.className = 'score-circle';
    if (score >= 8) {
        circle.classList.add('excellent');
        document.getElementById('result-title').textContent = 'Xuất sắc! 🎉';
        document.getElementById('result-subtitle').textContent = 'Bạn đã nắm vững kiến thức!';
    } else if (score >= 5) {
        circle.classList.add('good');
        document.getElementById('result-title').textContent = 'Khá tốt! 👍';
        document.getElementById('result-subtitle').textContent = 'Cần ôn lại một số kiến thức.';
    } else {
        circle.classList.add('poor');
        document.getElementById('result-title').textContent = 'Cần cố gắng thêm 💪';
        document.getElementById('result-subtitle').textContent = 'Hãy xem lại đáp án và ôn tập thêm.';
    }

    document.getElementById('result-correct').textContent = correct;
    document.getElementById('result-wrong').textContent = wrong;
    document.getElementById('result-skipped').textContent = skipped;

    const m = Math.floor(examElapsed / 60);
    const s = examElapsed % 60;
    document.getElementById('result-time').textContent = `${m}:${String(s).padStart(2, '0')}`;

    showScreen('result-screen');
}

// ============ Review ============
function reviewExam() {
    const reviewList = document.getElementById('review-list');
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];

    reviewList.innerHTML = examQuestions.map((q, i) => {
        const userAns = examAnswers[i];
        const correctAns = q.correctIndex;
        let status, badgeClass, badgeText;

        if (userAns === -1) {
            status = 'review-skipped';
            badgeClass = 'badge-skipped';
            badgeText = 'Bỏ qua';
        } else if (userAns === correctAns) {
            status = 'review-correct';
            badgeClass = 'badge-correct';
            badgeText = 'Đúng ✅';
        } else {
            status = 'review-wrong';
            badgeClass = 'badge-wrong';
            badgeText = 'Sai ❌';
        }

        let answersHtml = '';
        if (userAns !== -1 && userAns !== correctAns) {
            answersHtml += `<div class="review-answer your-answer">❌ Bạn chọn: ${labels[userAns]}. ${escapeHtml(q.options[userAns])}</div>`;
        }
        answersHtml += `<div class="review-answer correct-answer">✅ Đáp án: ${labels[correctAns]}. ${escapeHtml(q.options[correctAns])}</div>`;

        const explHtml = q.explanation
            ? `<div class="review-explanation">💡 ${escapeHtml(q.explanation)}</div>`
            : '';

        return `
            <div class="review-item ${status}">
                <div class="review-q-header">
                    <span class="review-q-num">Câu ${i + 1} (Gốc: ${q.id})</span>
                    <span class="review-badge ${badgeClass}">${badgeText}</span>
                </div>
                <div class="review-q-text">${escapeHtml(q.text)}</div>
                ${answersHtml}
                ${explHtml}
            </div>
        `;
    }).join('');

    showScreen('review-screen');
}

// ============ Util ============
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
