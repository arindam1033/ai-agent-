// ============================================================
//  StudyMind AI — Groq Edition (Llama 3.3 70B)
//  100% FREE — No credit card required
// ============================================================

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL   = 'llama-3.3-70b-versatile'; // free & fast

// ---- State ----
let apiKey        = localStorage.getItem('studymind_groq_key') || '';
let currentMode   = 'chat';
let questionsCount = 0;
let quizzesCount   = 0;
let quizData       = [];
let quizIndex      = 0;
let quizScore      = 0;
let quizAnswered   = false;
let lastQuizTopic  = '';

// ---- System Prompts ----
const systemPrompts = {
  chat: `You are StudyMind, an expert AI study assistant for students.
Explain concepts clearly with real-world examples. Make learning engaging and fun.
Use bullet points, bold key terms (**term**), and short paragraphs.
Always be warm and encouraging. Keep answers focused and academic.`,

  quiz: `You are StudyMind Quiz Generator.
When given a topic, generate EXACTLY 5 multiple-choice questions.
Return ONLY a valid JSON array. No extra text, no markdown fences, nothing else.
Use this exact format:
[
  {
    "question": "Question text here?",
    "options": ["A) First option", "B) Second option", "C) Third option", "D) Fourth option"],
    "correct": 0,
    "explanation": "Why this answer is correct."
  }
]
The "correct" field is the 0-based index of the correct option (0=A, 1=B, 2=C, 3=D).
Make questions educational, clear, and appropriately challenging.`,

  summarize: `You are StudyMind Summarizer. Create crisp, structured summaries.
Always use this exact format:
**📌 Key Concept:** [one-line definition]

**🔑 Main Points:**
- Point 1
- Point 2
- Point 3
- Point 4

**⚡ Key Formula/Rule:** [if applicable, else skip]

**💡 Remember:** [one memorable insight or mnemonic]

**📚 Study Tip:** [how to master this topic]

Keep it concise but complete — perfect for revision.`,

  tips: `You are StudyMind Coach, a warm and motivating study advisor.
Give practical, specific, science-backed study tips.
Format as a numbered list with bold headers for each tip.
Reference proven techniques: Pomodoro, spaced repetition, active recall, Feynman technique, mind maps.
End with an encouraging message.`
};

// ---- Mode Config ----
const modeHints = {
  chat:      'Ask any academic question (e.g. "Explain photosynthesis")',
  quiz:      'Enter a topic to generate quiz (e.g. "Newton\'s Laws")',
  summarize: 'Enter a topic to summarize (e.g. "World War 2")',
  tips:      'Tell me what you\'re studying or your challenge...'
};
const modeTitles = {
  chat:      { icon: '💬', text: 'Ask Me Anything' },
  quiz:      { icon: '🎯', text: 'Quiz Generator' },
  summarize: { icon: '📄', text: 'Topic Summarizer' },
  tips:      { icon: '💡', text: 'Study Tips Coach' }
};

// ============================================================
//  INIT
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  checkApiKey();
  document.querySelectorAll('.mode-card').forEach(c =>
    c.addEventListener('click', () => switchMode(c.dataset.mode))
  );
  document.querySelectorAll('.pill').forEach(p =>
    p.addEventListener('click', () => switchMode(p.dataset.mode))
  );
  adjustLayout();
});

// ============================================================
//  API KEY
// ============================================================
function checkApiKey() {
  if (apiKey) hideBanner();
  else showBanner();
}

function showBanner() {
  document.getElementById('setupBanner').style.display = 'block';
  adjustLayout(true);
}

function hideBanner() {
  document.getElementById('setupBanner').style.display = 'none';
  adjustLayout(false);
}

function adjustLayout(bannerOpen) {
  const hasBanner = bannerOpen !== undefined ? bannerOpen : !apiKey;
  const offset = hasBanner ? '128px' : '57px';
  const h = hasBanner ? 'calc(100vh - 128px)' : 'calc(100vh - 57px)';

  document.getElementById('mainLayout').style.paddingTop = offset;
  const panel = document.querySelector('.agent-panel');
  const chat  = document.querySelector('.chat-section');
  if (panel) { panel.style.top = offset; panel.style.height = h; }
  if (chat)  { chat.style.minHeight = h; chat.style.maxHeight = h; }
}

function saveApiKey() {
  const val = document.getElementById('apiKeyInput').value.trim();
  if (!val.startsWith('gsk_')) {
    showAlert('❌ Invalid key. Groq API keys start with "gsk_". Get yours free at console.groq.com/keys');
    return;
  }
  apiKey = val;
  localStorage.setItem('studymind_groq_key', apiKey);
  hideBanner();
  addAIMessage(`🎉 **You're all set!** I'm **StudyMind AI**, powered by Groq's blazing-fast Llama 3.3.

Here's what I can do:
- 💬 **Ask** — Answer any academic question instantly
- 🎯 **Quiz** — Generate 5-question MCQ on any topic
- 📄 **Summarize** — Create structured revision notes
- 💡 **Study Tips** — Give you science-backed study strategies

What would you like to learn today?`);
}

function showAlert(msg) {
  const banner = document.getElementById('setupBanner');
  let el = banner.querySelector('.alert-msg');
  if (!el) { el = document.createElement('div'); el.className = 'alert-msg'; el.style.cssText='color:#ff9999;font-size:0.78rem;text-align:center;'; banner.querySelector('.setup-inner').appendChild(el); }
  el.textContent = msg;
}

// ============================================================
//  MODE SWITCHING
// ============================================================
function switchMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('active', c.dataset.mode === mode));
  document.querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.mode === mode));

  const t = modeTitles[mode];
  document.getElementById('modeTitleIcon').textContent = t.icon;
  document.getElementById('modeTitleText').textContent = t.text;
  document.getElementById('inputHint').textContent = modeHints[mode];
  document.getElementById('userInput').placeholder = modeHints[mode];

  const msgBox  = document.getElementById('messagesContainer');
  const quizBox = document.getElementById('quizArea');

  if (mode === 'quiz') {
    msgBox.style.display  = 'none';
    quizBox.style.display = 'block';
    if (!quizBox.innerHTML.trim()) showQuizWelcome();
  } else {
    msgBox.style.display  = 'flex';
    quizBox.style.display = 'none';
  }
  document.getElementById('userInput').focus();
}

function showQuizWelcome() {
  document.getElementById('quizArea').innerHTML = `
    <div class="welcome-card">
      <div class="welcome-emoji">🎯</div>
      <h3>Quiz Generator</h3>
      <p>Enter any topic and I'll instantly generate <strong>5 multiple-choice questions</strong> with explanations!</p>
      <p class="welcome-hint">Try: "Photosynthesis" · "French Revolution" · "Trigonometry" · "Python loops"</p>
    </div>`;
}

// ============================================================
//  QUICK TOPICS
// ============================================================
function quickTopic(topic) {
  const input = document.getElementById('userInput');
  const map = {
    chat:      `Explain ${topic} in simple terms with examples`,
    quiz:      topic,
    summarize: `Summarize ${topic}`,
    tips:      `Give me study tips for ${topic}`
  };
  input.value = map[currentMode];
  autoResize(input);
  input.focus();
}

// ============================================================
//  INPUT HANDLERS
// ============================================================
function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 130) + 'px';
}

// ============================================================
//  SEND MESSAGE
// ============================================================
async function sendMessage() {
  if (!apiKey) {
    showBanner();
    document.getElementById('apiKeyInput').focus();
    return;
  }
  const input = document.getElementById('userInput');
  const text  = input.value.trim();
  if (!text) return;

  setLoading(true);
  input.value = '';
  autoResize(input);

  if (currentMode === 'quiz') await generateQuiz(text);
  else                        await chatWithAI(text);

  setLoading(false);
}

// ============================================================
//  CHAT MODE
// ============================================================
async function chatWithAI(userText) {
  addUserMessage(userText);
  questionsCount++;
  updateStats();
  const id = showTyping();
  try {
    const reply = await callGroq(systemPrompts[currentMode], userText);
    removeTyping(id);
    addAIMessage(reply);
  } catch (err) {
    removeTyping(id);
    addErrorMessage(err.message);
  }
}

// ============================================================
//  QUIZ MODE
// ============================================================
async function generateQuiz(topic) {
  lastQuizTopic = topic;
  const quizArea = document.getElementById('quizArea');
  quizArea.innerHTML = `
    <div class="welcome-card">
      <div class="welcome-emoji" style="display:inline-block;animation:spin 1s linear infinite;">⚡</div>
      <h3>Generating Quiz...</h3>
      <p>Creating 5 questions on: <strong>${escHtml(topic)}</strong></p>
    </div>`;

  try {
    const raw     = await callGroq(systemPrompts.quiz, `Generate 5 quiz questions about: ${topic}`);
    const cleaned = raw.replace(/```json|```/g, '').trim();
    // Find JSON array in response
    const match   = cleaned.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('Could not parse quiz. Please try a different topic.');
    quizData  = JSON.parse(match[0]);
    quizIndex = 0;
    quizScore = 0;
    quizzesCount++;
    updateStats();
    renderQuizQuestion();
  } catch (err) {
    quizArea.innerHTML = `<div class="error-msg" style="margin:22px;">❌ ${escHtml(err.message)}<br><br>Try a more specific academic topic.</div>`;
  }
}

function renderQuizQuestion() {
  if (quizIndex >= quizData.length) { renderQuizScore(); return; }
  const q = quizData[quizIndex];
  quizAnswered = false;

  document.getElementById('quizArea').innerHTML = `
    <div class="quiz-card">
      <h3>Question ${quizIndex + 1} of ${quizData.length}</h3>
      <div class="quiz-question">${escHtml(q.question)}</div>
      <div class="quiz-options" id="quizOptions">
        ${q.options.map((opt, i) =>
          `<button class="quiz-option" onclick="selectAnswer(${i})">${escHtml(opt)}</button>`
        ).join('')}
      </div>
      <div id="quizFeedback"></div>
      <div class="quiz-nav">
        <span class="quiz-progress">Score: ${quizScore} / ${quizIndex}</span>
        <button class="next-btn" id="nextBtn" onclick="nextQuestion()" disabled>Next →</button>
      </div>
    </div>`;
}

function selectAnswer(idx) {
  if (quizAnswered) return;
  quizAnswered = true;
  const q = quizData[quizIndex];
  const opts = document.querySelectorAll('.quiz-option');
  opts.forEach(b => b.disabled = true);
  opts[q.correct].classList.add('correct');
  const fb = document.getElementById('quizFeedback');
  if (idx === q.correct) {
    quizScore++;
    fb.innerHTML = `<div class="quiz-feedback correct">✅ Correct! ${escHtml(q.explanation)}</div>`;
  } else {
    opts[idx].classList.add('wrong');
    fb.innerHTML = `<div class="quiz-feedback wrong">❌ Not quite. ${escHtml(q.explanation)}</div>`;
  }
  document.getElementById('nextBtn').disabled = false;
  document.querySelector('.quiz-progress').textContent = `Score: ${quizScore} / ${quizIndex + 1}`;
}

function nextQuestion() { quizIndex++; renderQuizQuestion(); }

function renderQuizScore() {
  const pct  = Math.round((quizScore / quizData.length) * 100);
  const emoji = pct >= 80 ? '🏆' : pct >= 60 ? '👍' : '📚';
  const msg   = pct >= 80 ? 'Outstanding!' : pct >= 60 ? 'Good effort!' : 'Keep practising!';
  document.getElementById('quizArea').innerHTML = `
    <div class="quiz-card quiz-score">
      <div class="score-emoji">${emoji}</div>
      <div class="score-num">${quizScore} / ${quizData.length}</div>
      <div style="font-size:1.15rem;font-weight:600;margin-top:8px;">${msg}</div>
      <div class="score-text">You scored ${pct}% · Topic: ${escHtml(lastQuizTopic)}</div>
      <button class="retry-btn" onclick="generateQuiz('${escHtml(lastQuizTopic)}')">🔄 Retry Same Topic</button>
    </div>`;
}

// ============================================================
//  GROQ API CALL  (OpenAI-compatible endpoint)
// ============================================================
async function callGroq(systemPrompt, userMessage) {
  const res = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model:       GROQ_MODEL,
      max_tokens:  1024,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userMessage  }
      ]
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Error('Invalid API key. Get your free key at console.groq.com/keys');
    if (res.status === 429) throw new Error('Rate limit reached. Wait a moment and try again.');
    throw new Error(err.error?.message || `Groq API error: ${res.status}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

// ============================================================
//  UI HELPERS
// ============================================================
function addUserMessage(text) {
  const c = document.getElementById('messagesContainer');
  c.querySelector('.welcome-card')?.remove();
  const d = document.createElement('div');
  d.className = 'msg user';
  d.innerHTML = `<div class="msg-avatar">👤</div><div class="msg-bubble">${escHtml(text)}</div>`;
  c.appendChild(d); scrollBottom();
}

function addAIMessage(text) {
  const c = document.getElementById('messagesContainer');
  c.querySelector('.welcome-card')?.remove();
  const d = document.createElement('div');
  d.className = 'msg ai';
  d.innerHTML = `<div class="msg-avatar">🧠</div><div class="msg-bubble">${formatMd(text)}</div>`;
  c.appendChild(d); scrollBottom();
}

function addErrorMessage(msg) {
  const c = document.getElementById('messagesContainer');
  const d = document.createElement('div');
  d.className = 'error-msg';
  d.textContent = '❌ ' + msg;
  c.appendChild(d); scrollBottom();
}

function showTyping() {
  const c  = document.getElementById('messagesContainer');
  const id = 'typing-' + Date.now();
  const d  = document.createElement('div');
  d.className = 'msg ai'; d.id = id;
  d.innerHTML = `<div class="msg-avatar">🧠</div><div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>`;
  c.appendChild(d); scrollBottom(); return id;
}

function removeTyping(id) { document.getElementById(id)?.remove(); }

function setLoading(on) {
  const btn  = document.getElementById('sendBtn');
  const icon = document.getElementById('sendIcon');
  btn.disabled = on;
  icon.textContent = on ? '⟳' : '➤';
  btn.classList.toggle('loading', on);
}

function scrollBottom() {
  const c = document.getElementById('messagesContainer');
  setTimeout(() => c.scrollTop = c.scrollHeight, 60);
}

function clearChat() {
  document.getElementById('messagesContainer').innerHTML = `
    <div class="welcome-card">
      <div class="welcome-emoji">🎓</div>
      <h3>Chat Cleared!</h3>
      <p>Ready for a fresh start. What would you like to learn?</p>
    </div>`;
  if (currentMode === 'quiz') showQuizWelcome();
}

function updateStats() {
  document.getElementById('questionsCount').textContent = questionsCount;
  document.getElementById('quizzesCount').textContent   = quizzesCount;
}

// ---- Markdown → HTML ----
function formatMd(t) {
  return t
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
    .replace(/\*(.*?)\*/g,'<em>$1</em>')
    .replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/^### (.+)$/gm,'<h3>$1</h3>')
    .replace(/^## (.+)$/gm,'<h2>$1</h2>')
    .replace(/^# (.+)$/gm,'<h1>$1</h1>')
    .replace(/^[-•] (.+)$/gm,'<li>$1</li>')
    .replace(/(<li>.*?<\/li>(\n|$))+/g, m => `<ul>${m}</ul>`)
    .replace(/\n\n/g,'</p><p>')
    .replace(/\n/g,'<br>');
}

function escHtml(t) {
  return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
