//КЛАСС ДАННЫХ С РЕГИСТРАЦИЕЙ 
class MoodDiary {
    constructor() {
        this.currentUser = null;      // email текущего пользователя
        this.storageKey = null;
        this.entries = [];
        this.users = [];
        this.loadUsers();
        this.checkAutoLogin();
    }

    loadUsers() {
        const users = localStorage.getItem('mood_users');
        this.users = users ? JSON.parse(users) : [];
    }

    saveUsers() {
        localStorage.setItem('mood_users', JSON.stringify(this.users));
    }

    checkAutoLogin() {
        const savedSession = localStorage.getItem('mood_current_user');
        if (savedSession) {
            const user = this.users.find(u => u.email === savedSession);
            if (user) {
                this.currentUser = savedSession;
                this.storageKey = 'moodDiary_' + this.currentUser;
                this.loadFromStorage();
            } else {
                localStorage.removeItem('mood_current_user');
            }
        }
    }

    register(email, password, name) {
        if (!email || !password) throw new Error('Email и пароль обязательны');
        if (this.users.find(u => u.email === email)) throw new Error('Пользователь уже существует');
    
        const passwordHash = btoa(password);
        this.users.push({ email, passwordHash, name: name || email.split('@')[0] });
        this.saveUsers();
        return true;
    }

    login(email, password) {
        const user = this.users.find(u => u.email === email);
        if (!user) throw new Error('Пользователь не найден');
        const passwordHash = btoa(password);
        if (user.passwordHash !== passwordHash) throw new Error('Неверный пароль');
        this.currentUser = email;
        this.storageKey = 'moodDiary_' + this.currentUser;
        localStorage.setItem('mood_current_user', this.currentUser);
        this.loadFromStorage();
        return user;
    }

    logout() {
        this.currentUser = null;
        this.storageKey = null;
        this.entries = [];
        localStorage.removeItem('mood_current_user');
    }

    getCurrentUserName() {
        const user = this.users.find(u => u.email === this.currentUser);
        return user ? user.name : 'Гость';
    }

    loadFromStorage() {
        if (!this.storageKey) return;
        const stored = localStorage.getItem(this.storageKey);
        this.entries = stored ? JSON.parse(stored) : [];
        this.sortEntries();
    }

    saveToStorage() {
        if (!this.storageKey) return;
        localStorage.setItem(this.storageKey, JSON.stringify(this.entries));
    }

    sortEntries() {
        this.entries.sort((a, b) => new Date(a.date) - new Date(b.date));
    }

    addEntry(date, mood, note) {
        if (!date) throw new Error('Дата не может быть пустой');
        if (mood < 1 || mood > 5) throw new Error('Оценка от 1 до 5');
        if (note.length > 200) throw new Error('Заметка не длиннее 200 символов');
        if (!this.currentUser) throw new Error('Пользователь не авторизован');

        const existingIndex = this.entries.findIndex(e => e.date === date);
        if (existingIndex !== -1) {
            this.entries[existingIndex] = { date, mood, note };
        } else {
            this.entries.push({ date, mood, note });
        }
        this.sortEntries();
        this.saveToStorage();
    }

    deleteEntry(date) {
        if (!this.currentUser) return;
        this.entries = this.entries.filter(e => e.date !== date);
        this.saveToStorage();
    }

    getEntriesByPeriod(startDate, endDate) {
        if (!this.currentUser) return [];
        if (!startDate && !endDate) return this.entries;
        return this.entries.filter(entry => {
            const d = new Date(entry.date);
            const start = startDate ? new Date(startDate) : null;
            const end = endDate ? new Date(endDate) : null;
            if (start && end) return d >= start && d <= end;
            if (start) return d >= start;
            if (end) return d <= end;
            return true;
        });
    }

    calculateStats(entries) {
        if (entries.length === 0) {
            return { total: 0, average: 0, max: 0, min: 0 };
        }
        const moods = entries.map(e => e.mood);
        const total = moods.length;
        const sum = moods.reduce((a,b) => a+b, 0);
        const average = sum / total;
        return {
            total: total,
            average: Math.round(average * 10) / 10,
            max: Math.max(...moods),
            min: Math.min(...moods)
        };
    }

    getTrend() {
        if (this.entries.length < 2) return { direction: '➡️', value: 0 };
        const sorted = [...this.entries].sort((a,b) => new Date(a.date) - new Date(b.date));
        const last7 = sorted.slice(-7);
        if (last7.length < 2) return { direction: '➡️', value: 0 };
        const firstHalf = last7.slice(0, Math.floor(last7.length/2));
        const secondHalf = last7.slice(Math.floor(last7.length/2));
        const avgFirst = firstHalf.reduce((s,e) => s+e.mood,0)/firstHalf.length;
        const avgSecond = secondHalf.reduce((s,e) => s+e.mood,0)/secondHalf.length;
        const diff = avgSecond - avgFirst;
        if (diff > 0.2) return { direction: '📈', value: diff.toFixed(1) };
        if (diff < -0.2) return { direction: '📉', value: diff.toFixed(1) };
        return { direction: '➡️', value: diff.toFixed(1) };
    }

    getBestDayOfWeek() {
        const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
        const sumByDay = [0,0,0,0,0,0,0];
        const countByDay = [0,0,0,0,0,0,0];
        for (let entry of this.entries) {
            const d = new Date(entry.date);
            const dayOfWeek = d.getDay();
            sumByDay[dayOfWeek] += entry.mood;
            countByDay[dayOfWeek]++;
        }
        let bestDayIdx = -1, bestAvg = -1;
        for (let i=0; i<7; i++) {
            if (countByDay[i] > 0) {
                const avg = sumByDay[i] / countByDay[i];
                if (avg > bestAvg) {
                    bestAvg = avg;
                    bestDayIdx = i;
                }
            }
        }
        return bestDayIdx !== -1 ? days[bestDayIdx] : '—';
    }

    getMostActiveDay() {
        const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
        const countByDay = [0,0,0,0,0,0,0];
        for (let entry of this.entries) {
            const d = new Date(entry.date);
            countByDay[d.getDay()]++;
        }
        let maxCount = -1, maxDayIdx = -1;
        for (let i=0; i<7; i++) {
            if (countByDay[i] > maxCount) {
                maxCount = countByDay[i];
                maxDayIdx = i;
            }
        }
        return maxCount > 0 ? days[maxDayIdx] : '—';
    }

    getEmotionalSummary() {
        const all = this.entries;
        if (all.length === 0) return 'Нет данных';
        const avg = this.calculateStats(all).average;
        if (avg >= 4) return '🌟 Вы чаще в отличном настроении!';
        if (avg >= 3) return '😐 Настроение стабильно, но есть куда расти';
        if (avg >= 2) return '😟 Стоит позаботиться о себе';
        return ' Обратите внимание на эмоциональное состояние';
    }

    getChartData(entries) {
        return {
            dates: entries.map(e => e.date),
            moods: entries.map(e => e.mood)
        };
    }

    getMoodDistribution(entries) {
        const dist = {1:0,2:0,3:0,4:0,5:0};
        for (let e of entries) dist[e.mood]++;
        return dist;
    }

    clearAll() {
        if (!this.currentUser) return;
        this.entries = [];
        this.saveToStorage();
    }

    addSampleData() {
        if (!this.currentUser) return;
        const samples = [
            { date: '2026-05-01', mood: 4, note: 'Майские, солнце!' },
            { date: '2026-05-02', mood: 5, note: 'Пикник с друзьями' },
            { date: '2026-05-03', mood: 3, note: 'Немного устал' },
            { date: '2026-05-04', mood: 2, note: 'Голова болит' },
            { date: '2026-05-05', mood: 4, note: 'Работа спорится' },
            { date: '2026-05-06', mood: 5, note: 'Влюблён! Отличный день' },
            { date: '2026-05-07', mood: 3, note: 'Обычный день' },
            { date: '2026-05-08', mood: 4, note: 'Купил подарок' },
            { date: '2026-05-09', mood: 5, note: 'Выходной, счастье' }
        ];
        for (let s of samples) {
            const exists = this.entries.some(e => e.date === s.date);
            if (!exists) {
                try {
                    this.addEntry(s.date, s.mood, s.note);
                } catch(e) { console.warn(e); }
            }
        }
    }
}

// КЛАСС ИНТЕРФЕЙСА 
class UI {
    constructor(diary) {
        this.diary = diary;
        this.lineChart = null;
        this.pieChart = null;
        this.initElements();
        this.initEventListeners();
        this.updateAuthUI();
    }

    initElements() {
        // Кнопки и UI
        this.themeToggle = document.getElementById('themeToggle');
        this.loginBtn = document.getElementById('loginBtn');
        this.registerBtn = document.getElementById('registerBtn');
        this.logoutBtn = document.getElementById('logoutBtn');
        this.authButtonsDiv = document.getElementById('authButtons');
        this.userInfoDiv = document.getElementById('userInfo');
        this.loggedUserSpan = document.getElementById('loggedUserEmail');
        this.mainContent = document.getElementById('mainContent');
        this.preLoginMessage = document.getElementById('preLoginMessage');

        // Модальные окна
        this.registerModal = document.getElementById('registerModal');
        this.loginModal = document.getElementById('loginModal');
        this.doRegisterBtn = document.getElementById('doRegisterBtn');
        this.doLoginBtn = document.getElementById('doLoginBtn');
        this.regEmail = document.getElementById('regEmail');
        this.regPassword = document.getElementById('regPassword');
        this.regName = document.getElementById('regName');
        this.loginEmail = document.getElementById('loginEmail');
        this.loginPassword = document.getElementById('loginPassword');
        this.regMessage = document.getElementById('regMessage');
        this.loginMessage = document.getElementById('loginMessage');

        // Элементы форм и статистики
        this.moodButtons = document.querySelectorAll('.mood-btn');
        this.moodValue = document.getElementById('moodValue');
        this.noteTextarea = document.getElementById('note');
        this.charCounter = document.querySelector('.char-counter');
        this.entryDate = document.getElementById('entryDate');
        this.addBtn = document.getElementById('addEntryBtn');

        this.totalCount = document.getElementById('totalCount');
        this.avgMood = document.getElementById('avgMood');
        this.maxMood = document.getElementById('maxMood');
        this.minMood = document.getElementById('minMood');
        this.trendElem = document.getElementById('trend');
        this.bestDayElem = document.getElementById('bestDay');
        this.mostActiveDayElem = document.getElementById('mostActiveDay');
        this.emotionalSummaryElem = document.getElementById('emotionalSummary');
        this.refreshStatsBtn = document.getElementById('refreshStatsBtn');
        this.consoleGraphBtn = document.getElementById('consoleGraphBtn');

        this.startDate = document.getElementById('startDate');
        this.endDate = document.getElementById('endDate');
        this.filterBtn = document.getElementById('filterBtn');
        this.historyList = document.getElementById('historyList');

        this.updateChartBtn = document.getElementById('updateChartBtn');
        this.chartCanvas = document.getElementById('moodChart');
        this.updatePieBtn = document.getElementById('updatePieBtn');
        this.pieCanvas = document.getElementById('pieChart');

        this.clearAllBtn = document.getElementById('clearAllBtn');
        this.sampleDataBtn = document.getElementById('sampleDataBtn');

        
        const savedTheme = localStorage.getItem('moodTheme');
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-theme');
            if (this.themeToggle) this.themeToggle.textContent = '☀️ Светлая тема';
        } else {
            if (this.themeToggle) this.themeToggle.textContent = '🌙 Тёмная тема';
        }

        if (this.entryDate) {
            this.entryDate.value = new Date().toISOString().split('T')[0];
        }
        const defaultBtn = document.querySelector('[data-mood="3"]');
        if (defaultBtn) defaultBtn.classList.add('active');
    }

    initEventListeners() {
        // Тёмная тема
        if (this.themeToggle) {
        this.themeToggle.addEventListener('click', () => this.toggleTheme());
        }

        // Авторизация
        if (this.loginBtn) this.loginBtn.addEventListener('click', () => this.showLoginModal());
        if (this.registerBtn) this.registerBtn.addEventListener('click', () => this.showRegisterModal());
        if (this.logoutBtn) this.logoutBtn.addEventListener('click', () => this.logout());
        if (this.doRegisterBtn) this.doRegisterBtn.addEventListener('click', () => this.register());
        if (this.doLoginBtn) this.doLoginBtn.addEventListener('click', () => this.login());

        // Закрытие модалок
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modalId = btn.dataset.modal;
                if (modalId === 'registerModal') this.registerModal.style.display = 'none';
                if (modalId === 'loginModal') this.loginModal.style.display = 'none';
            });
        });
        window.addEventListener('click', (e) => {
            if (e.target === this.registerModal) this.registerModal.style.display = 'none';
            if (e.target === this.loginModal) this.loginModal.style.display = 'none';
        });

        // Работа с заметками
        if (this.noteTextarea) {
            this.noteTextarea.addEventListener('input', () => {
                const len = this.noteTextarea.value.length;
                this.charCounter.textContent = `${len} / 200`;
                this.charCounter.style.color = len > 200 ? 'red' : '#999';
            });
        }

        // Кнопки дневника
        if (this.addBtn) this.addBtn.addEventListener('click', () => this.addEntry());
        if (this.refreshStatsBtn) this.refreshStatsBtn.addEventListener('click', () => this.updateStatsAndAnalytics());
        if (this.consoleGraphBtn) this.consoleGraphBtn.addEventListener('click', () => this.showConsoleGraph());
        if (this.filterBtn) this.filterBtn.addEventListener('click', () => {
            this.updateHistory();
            this.updateStatsAndAnalytics();
            this.updateCharts();
        });
        if (this.updateChartBtn) this.updateChartBtn.addEventListener('click', () => this.updateLineChart());
        if (this.updatePieBtn) this.updatePieBtn.addEventListener('click', () => this.updatePieChart());
        if (this.clearAllBtn) this.clearAllBtn.addEventListener('click', () => this.clearAll());
        if (this.sampleDataBtn) this.sampleDataBtn.addEventListener('click', () => this.loadSampleData());

        // Кнопки выбора настроения
        this.moodButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const mood = parseInt(btn.dataset.mood);
                this.moodValue.value = mood;
                this.moodButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    }

    // Авторизация
    showRegisterModal() {
        this.registerModal.style.display = 'flex';
        this.regMessage.textContent = '';
        this.regEmail.value = '';
        this.regPassword.value = '';
        this.regName.value = '';
    }

    showLoginModal() {
        this.loginModal.style.display = 'flex';
        this.loginMessage.textContent = '';
        this.loginEmail.value = '';
        this.loginPassword.value = '';
    }

    register() {
        try {
            const email = this.regEmail.value.trim();
            const password = this.regPassword.value.trim();
            const name = this.regName.value.trim();
            if (!email || !password) throw new Error('Заполните email и пароль');
            this.diary.register(email, password, name);
            this.regMessage.textContent = 'Регистрация успешна! Теперь войдите.';
            this.regMessage.style.color = 'green';
            setTimeout(() => {
                this.registerModal.style.display = 'none';
                this.showLoginModal();
            }, 1500);
        } catch (e) {
            this.regMessage.textContent = e.message;
            this.regMessage.style.color = 'red';
        }
    }

    login() {
        try {
            const email = this.loginEmail.value.trim();
            const password = this.loginPassword.value.trim();
            const user = this.diary.login(email, password);
            this.loginModal.style.display = 'none';
            this.updateAuthUI(true, user.name);
            this.loadInitialData();
            this.showMessage(`Добро пожаловать, ${user.name}!`, 'success');
        } catch (e) {
            this.loginMessage.textContent = e.message;
            this.loginMessage.style.color = 'red';
        }
    }

    logout() {
        this.diary.logout();
        this.updateAuthUI(false);
        this.clearInterface();
        this.showMessage('Вы вышли из системы', 'info');
    }

    updateAuthUI(isLoggedIn = null, userName = '') {
        const loggedIn = (isLoggedIn !== null) ? isLoggedIn : (this.diary.currentUser !== null);
        if (loggedIn) {
            if (this.authButtonsDiv) this.authButtonsDiv.style.display = 'none';
            if (this.userInfoDiv) this.userInfoDiv.style.display = 'flex';
            if (this.loggedUserSpan) this.loggedUserSpan.textContent = userName || this.diary.getCurrentUserName();
            if (this.mainContent) this.mainContent.style.display = 'block';
            if (this.preLoginMessage) this.preLoginMessage.style.display = 'none';
        } else {
            if (this.authButtonsDiv) this.authButtonsDiv.style.display = 'flex';
            if (this.userInfoDiv) this.userInfoDiv.style.display = 'none';
            if (this.mainContent) this.mainContent.style.display = 'none';
            if (this.preLoginMessage) this.preLoginMessage.style.display = 'block';
        }
    }

    clearInterface() {
        this.totalCount.textContent = '0';
        this.avgMood.textContent = '0';
        this.maxMood.textContent = '0';
        this.minMood.textContent = '0';
        this.trendElem.innerHTML = '➡️ 0';
        this.bestDayElem.textContent = '—';
        this.mostActiveDayElem.textContent = '—';
        this.emotionalSummaryElem.textContent = 'Войдите, чтобы увидеть статистику';
        this.historyList.innerHTML = '<p>Войдите в аккаунт, чтобы просматривать записи</p>';
        if (this.lineChart) this.lineChart.destroy();
        if (this.pieChart) this.pieChart.destroy();
        this.lineChart = null;
        this.pieChart = null;
    }

    loadInitialData() {
        if (!this.diary.currentUser) {
            this.clearInterface();
            return;
        }
        this.updateStatsAndAnalytics();
        this.updateHistory();
        this.updateCharts();
    }

    addEntry() {
        if (!this.diary.currentUser) return;
        try {
            const date = this.entryDate.value;
            const mood = parseInt(this.moodValue.value);
            const note = this.noteTextarea.value;
            if (!date) { this.showMessage(' Выберите дату', 'error'); return; }
            if (!note.trim()) { this.showMessage(' Напишите заметку', 'error'); return; }
            if (note.length > 200) { this.showMessage(' Заметка длиннее 200 символов', 'error'); return; }
            this.diary.addEntry(date, mood, note);
            this.resetForm();
            this.loadInitialData();
            this.showMessage('✅ Запись сохранена!', 'success');
        } catch(err) {
            this.showMessage('❌ Ошибка: ' + err.message, 'error');
        }
    }

    resetForm() {
        this.noteTextarea.value = '';
        this.charCounter.textContent = '0 / 200';
        this.moodButtons.forEach(b => b.classList.remove('active'));
        const defaultBtn = document.querySelector('[data-mood="3"]');
        if (defaultBtn) defaultBtn.classList.add('active');
        this.moodValue.value = 3;
        this.entryDate.value = new Date().toISOString().split('T')[0];
    }

    updateStatsAndAnalytics() {
        if (!this.diary.currentUser) return;
        const start = this.startDate.value;
        const end = this.endDate.value;
        const entries = this.diary.getEntriesByPeriod(start, end);
        const stats = this.diary.calculateStats(entries);
        this.totalCount.textContent = stats.total;
        this.avgMood.textContent = stats.average;
        this.maxMood.textContent = stats.max;
        this.minMood.textContent = stats.min;

        const trend = this.diary.getTrend();
        this.trendElem.innerHTML = `${trend.direction} ${trend.value}`;
        this.bestDayElem.textContent = this.diary.getBestDayOfWeek();
        this.mostActiveDayElem.textContent = this.diary.getMostActiveDay();
        this.emotionalSummaryElem.textContent = this.diary.getEmotionalSummary();
    }

    updateHistory() {
        if (!this.diary.currentUser) return;
        const start = this.startDate.value;
        const end = this.endDate.value;
        let entries = this.diary.getEntriesByPeriod(start, end);
        if (entries.length === 0) {
            this.historyList.innerHTML = '<p style="text-align:center; color:#999;">Нет записей</p>';
            return;
        }
        entries = [...entries].reverse();
        let html = '';
        const getEmoji = (m) => ({1:'😞',2:'😕',3:'😐',4:'🙂',5:'😊'}[m]);
        for (let e of entries) {
            html += `
                <div class="history-item" data-date="${e.date}">
                    <div class="history-date">📅 ${e.date}</div>
                    <div class="history-mood">${getEmoji(e.mood)} Оценка: ${e.mood}/5</div>
                    <div class="history-note">📝 ${this.escapeHtml(e.note)}</div>
                    <div class="history-actions">
                        <button class="edit-entry" data-date="${e.date}" title="Редактировать">✏️</button>
                        <button class="delete-entry" data-date="${e.date}" title="Удалить">🗑️</button>
                    </div>
                </div>
            `;
        }
        this.historyList.innerHTML = html;

        document.querySelectorAll('.edit-entry').forEach(btn => {
            btn.addEventListener('click', () => {
                const date = btn.dataset.date;
                this.editEntry(date);
            });
        });
        document.querySelectorAll('.delete-entry').forEach(btn => {
            btn.addEventListener('click', () => {
                const date = btn.dataset.date;
                this.deleteEntry(date);
            });
        });
    }

    editEntry(date) {
        const entry = this.diary.entries.find(e => e.date === date);
        if (entry) {
            this.entryDate.value = entry.date;
            this.moodValue.value = entry.mood;
            this.noteTextarea.value = entry.note;
            this.charCounter.textContent = `${entry.note.length} / 200`;
            this.moodButtons.forEach(btn => {
                if (parseInt(btn.dataset.mood) === entry.mood) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
            this.diary.deleteEntry(date);
            this.loadInitialData();
            this.showMessage('✏️ Теперь вы можете отредактировать и сохранить', 'info');
        }
    }

    deleteEntry(date) {
        if (confirm(`Удалить запись за ${date}?`)) {
            this.diary.deleteEntry(date);
            this.loadInitialData();
            this.showMessage('🗑️ Запись удалена', 'info');
        }
    }

    updateCharts() {
        if (!this.diary.currentUser) return;
        this.updateLineChart();
        this.updatePieChart();
    }

    updateLineChart() {
        if (!this.diary.currentUser) return;
        const start = this.startDate.value;
        const end = this.endDate.value;
        const entries = this.diary.getEntriesByPeriod(start, end);
        if (entries.length === 0) {
            if (this.lineChart) this.lineChart.destroy();
            return;
        }
        const { dates, moods } = this.diary.getChartData(entries);
        if (this.lineChart) this.lineChart.destroy();
        this.lineChart = new Chart(this.chartCanvas, {
            type: 'line',
            data: {
                labels: dates,
                datasets: [{
                    label: 'Настроение (1-5)',
                    data: moods,
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102,126,234,0.1)',
                    borderWidth: 2,
                    pointRadius: 5,
                    tension: 0.3,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                scales: { y: { min: 1, max: 5, stepSize: 1, title: { display: true, text: 'Оценка' } } }
            }
        });
    }

    updatePieChart() {
        if (!this.diary.currentUser) return;
        const start = this.startDate.value;
        const end = this.endDate.value;
        const entries = this.diary.getEntriesByPeriod(start, end);
        if (entries.length === 0) {
            if (this.pieChart) this.pieChart.destroy();
            return;
        }
        const dist = this.diary.getMoodDistribution(entries);
        const labels = ['😞 1', '😕 2', '😐 3', '🙂 4', '😊 5'];
        const data = [dist[1], dist[2], dist[3], dist[4], dist[5]];
        if (this.pieChart) this.pieChart.destroy();
        this.pieChart = new Chart(this.pieCanvas, {
            type: 'pie',
            data: { labels, datasets: [{ data, backgroundColor: ['#f56565','#ed8936','#ecc94b','#48bb78','#38b2ac'] }] },
            options: { responsive: true }
        });
    }

    showConsoleGraph() {
        const start = this.startDate.value;
        const end = this.endDate.value;
        let entries = this.diary.getEntriesByPeriod(start, end);
        if (entries.length === 0) {
            console.log('Нет данных для символьного графика');
            return;
        }
        entries = entries.sort((a,b) => new Date(a.date) - new Date(b.date));
        console.log('📊 Символьный график настроения (1-5):');
        for (let e of entries) {
            const bar = '#'.repeat(e.mood);
            const empty = ' '.repeat(5 - e.mood);
            console.log(`${e.date} : [${bar}${empty}] ${e.mood}/5`);
        }
        console.log('(Каждый # — 1 балл настроения)');
    }

    clearAll() {
        if (confirm('Удалить ВСЕ записи? Отменить нельзя!')) {
            this.diary.clearAll();
            this.loadInitialData();
            this.showMessage('Все данные очищены', 'info');
        }
    }

    loadSampleData() {
        if (confirm('Загрузить пример данных? При совпадении дат старые записи заменятся.')) {
            this.diary.addSampleData();
            this.loadInitialData();
            this.showMessage('Примеры добавлены', 'success');
        }
    }

    toggleTheme() {
        document.body.classList.toggle('dark-theme');
        const isDark = document.body.classList.contains('dark-theme');
        if (this.themeToggle) {
            this.themeToggle.textContent = isDark ? '☀️ Светлая тема' : '🌙 Тёмная тема';
            localStorage.setItem('moodTheme', isDark ? 'dark' : 'light');
        }
    }

    showMessage(message, type = 'info') {
        const toast = document.getElementById('toastMessage');
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2000);
    }

    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
}

// ЗАПУСК
document.addEventListener('DOMContentLoaded', () => {
    const diary = new MoodDiary();
    const ui = new UI(diary);
});