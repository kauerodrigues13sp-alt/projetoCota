document.addEventListener('DOMContentLoaded', () => {
    function playCashSound() {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(987.77, audioCtx.currentTime); 
            osc.frequency.exponentialRampToValueAtTime(1318.51, audioCtx.currentTime + 0.08); 

            gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);

            osc.connect(gain);
            gain.connect(audioCtx.destination);

            osc.start();
            osc.stop(audioCtx.currentTime + 0.2);
        } catch (e) {
            console.log("Áudio bloqueado até interação inicial.");
        }
    }

    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const swapBtn = document.getElementById('swapBtn');
    const amountInput = document.getElementById('amountInput');
    const taxToggle = document.getElementById('taxToggle');
    const dateInput = document.getElementById('dateInput');
    const searchBtn = document.getElementById('searchBtn');
    const resultBox = document.getElementById('resultBox');
    
    const resPair = document.getElementById('resPair');
    const resTotal = document.getElementById('resTotal');
    const taxBreakdownRow = document.getElementById('taxBreakdownRow');
    const resPureValue = document.getElementById('resPureValue');
    const savingsText = document.getElementById('savingsText');
    const multiGrid = document.getElementById('multiGrid');
    const resTime = document.getElementById('resTime');
    const qrcodeContainer = document.getElementById('qrcode');

    const copyBtn = document.getElementById('copyBtn');
    const shareBtn = document.getElementById('shareBtn');
    const pdfBtn = document.getElementById('pdfBtn');

    const historyList = document.getElementById('historyList');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');

    const keys = document.querySelectorAll('.key[data-key]');
    const btnBackspace = document.getElementById('btnBackspace');
    const quickBtns = document.querySelectorAll('.btn-quick');
    const chips = document.querySelectorAll('.chip');

    let chartInstance = null;
    let currentCalculation = null;
    let soundTimeout = null;

    const currencies = [
        { code: 'USD', name: '🇺🇸 USD - Dólar Americano' },
        { code: 'EUR', name: '🇪🇺 EUR - Euro' },
        { code: 'GBP', name: '🇬🇧 GBP - Libra Esterlina' },
        { code: 'CAD', name: '🇨🇦 CAD - Dólar Canadense' },
        { code: 'AUD', name: '🇦🇺 AUD - Dólar Australiano' },
        { code: 'CHF', name: '🇨🇭 CHF - Franco Suíço' },
        { code: 'JPY', name: '🇯🇵 JPY - Iene Japonês' },
        { code: 'BRL', name: '🇧🇷 BRL - Real Brasileiro' },
        { code: 'BTC', name: '₿ BTC - Bitcoin' },
        { code: 'ETH', name: 'Ξ ETH - Ethereum' }
    ];

    const fallbackRatesInBRL = {
        'BRL': 1.0, 'USD': 5.45, 'EUR': 5.90, 'GBP': 6.95, 'CAD': 3.98,
        'AUD': 3.58, 'CHF': 6.10, 'JPY': 0.035, 'BTC': 345000.0, 'ETH': 18500.0
    };

    let currentFromCode = 'USD';
    let currentToCode = 'BRL';

    function setupCustomDropdowns() {
        const dropdownFrom = document.getElementById('dropdownFrom');
        const selectedFrom = document.getElementById('selectedFrom');
        const searchFrom = document.getElementById('searchFrom');
        const optionsFrom = document.getElementById('optionsFrom');
        const hiddenFrom = document.getElementById('currencyFrom');

        const dropdownTo = document.getElementById('dropdownTo');
        const selectedTo = document.getElementById('selectedTo');
        const searchTo = document.getElementById('searchTo');
        const optionsTo = document.getElementById('optionsTo');
        const hiddenTo = document.getElementById('currencyTo');

        function renderOptions(container, searchVal, type) {
            container.innerHTML = '';
            const filtered = currencies.filter(c => c.name.toLowerCase().includes(searchVal.toLowerCase()));

            if (filtered.length === 0) {
                container.innerHTML = '<div style="padding: 12px; text-align: center; color: var(--text-secondary); font-size: 0.85rem;">Nenhuma moeda encontrada</div>';
                return;
            }

            filtered.forEach(c => {
                const div = document.createElement('div');
                div.className = `dropdown-option ${(type === 'from' ? currentFromCode : currentToCode) === c.code ? 'selected' : ''}`;
                div.textContent = c.name;
                div.addEventListener('click', () => {
                    if (type === 'from') {
                        currentFromCode = c.code;
                        selectedFrom.querySelector('span').textContent = c.name;
                        hiddenFrom.value = c.code;
                        dropdownFrom.classList.remove('active');
                    } else {
                        currentToCode = c.code;
                        selectedTo.querySelector('span').textContent = c.name;
                        hiddenTo.value = c.code;
                        dropdownTo.classList.remove('active');
                    }
                    calculateFX(true);
                });
                container.appendChild(div);
            });
        }

        selectedFrom.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdownTo.classList.remove('active');
            dropdownFrom.classList.toggle('active');
            if (dropdownFrom.classList.contains('active')) {
                searchFrom.value = '';
                renderOptions(optionsFrom, '', 'from');
                searchFrom.focus();
            }
        });

        searchFrom.addEventListener('input', () => {
            renderOptions(optionsFrom, searchFrom.value, 'from');
        });

        selectedTo.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdownFrom.classList.remove('active');
            dropdownTo.classList.toggle('active');
            if (dropdownTo.classList.contains('active')) {
                searchTo.value = '';
                renderOptions(optionsTo, '', 'to');
                searchTo.focus();
            }
        });

        searchTo.addEventListener('input', () => {
            renderOptions(optionsTo, searchTo.value, 'to');
        });

        document.addEventListener('click', () => {
            dropdownFrom.classList.remove('active');
            dropdownTo.classList.remove('active');
        });

        renderOptions(optionsFrom, '', 'from');
        renderOptions(optionsTo, '', 'to');
    }

    function updateDropdownUI() {
        const itemFrom = currencies.find(c => c.code === currentFromCode);
        const itemTo = currencies.find(c => c.code === currentToCode);
        if (itemFrom) document.querySelector('#selectedFrom span').textContent = itemFrom.name;
        if (itemTo) document.querySelector('#selectedTo span').textContent = itemTo.name;
        document.getElementById('currencyFrom').value = currentFromCode;
        document.getElementById('currencyTo').value = currentToCode;
    }

    function createOceanParticles() {
        const container = document.getElementById('oceanParticles');
        if (!container) return;
        container.innerHTML = '';
        
        for (let i = 0; i < 35; i++) {
            const p = document.createElement('div');
            p.className = 'particle';
            const size = Math.random() * 3 + 1;
            p.style.width = `${size}px`;
            p.style.height = `${size}px`;
            p.style.left = `${Math.random() * 100}vw`;
            p.style.bottom = `${Math.random() * 50}vh`;
            p.style.animationDuration = `${Math.random() * 3 + 2}s`;
            p.style.animationDelay = `${Math.random() * 3}s`;
            container.appendChild(p);
        }
    }

    function init() {
        const today = new Date().toISOString().split('T')[0];
        if (dateInput) {
            dateInput.value = today;
            dateInput.max = today;
        }

        if (localStorage.getItem('theme') === 'light') {
            document.body.classList.add('light-mode');
            if (themeToggleBtn) themeToggleBtn.textContent = '☀️ Light';
        }

        setupCustomDropdowns();
        createOceanParticles();
        renderHistory();
        calculateFX(false);
    }

    themeToggleBtn?.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        const isLight = document.body.classList.contains('light-mode');
        themeToggleBtn.textContent = isLight ? '☀️ Light' : '🌙 Dark';
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
    });

    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            currentFromCode = chip.dataset.symbol;
            updateDropdownUI();
            calculateFX(true);
        });
    });

    quickBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (!amountInput) return;
            let val = parseFloat(amountInput.value) || 0;
            val += parseFloat(btn.dataset.add);
            amountInput.value = val;
            calculateFX(true);
        });
    });

    swapBtn?.addEventListener('click', () => {
        const temp = currentFromCode;
        currentFromCode = currentToCode;
        currentToCode = temp;
        updateDropdownUI();
        calculateFX(true);
    });

    keys.forEach(key => {
        key.addEventListener('click', () => {
            if (!amountInput) return;
            const keyValue = key.dataset.key;
            if (amountInput.value === '0' || amountInput.value === '') {
                amountInput.value = keyValue;
            } else {
                amountInput.value += keyValue;
            }
            calculateFX(true);
        });
    });

    btnBackspace?.addEventListener('click', () => {
        if (!amountInput) return;
        amountInput.value = amountInput.value.slice(0, -1);
        if (amountInput.value === '') amountInput.value = '0';
        calculateFX(true);
    });

    amountInput?.addEventListener('input', () => calculateFX(false));
    taxToggle?.addEventListener('change', () => calculateFX(true));
    dateInput?.addEventListener('change', () => calculateFX(false));

    function formatCurrency(val, currencyCode) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: (currencyCode === 'BTC' || currencyCode === 'ETH') ? 'BRL' : currencyCode
        }).format(val);
    }

    function evalExpression(str) {
        try {
            const cleanStr = str.toString().replace(/×/g, '*').replace(/÷/g, '/');
            return Function(`'use strict'; return (${cleanStr})`)();
        } catch {
            return str;
        }
    }

    function calculateFX(saveToHistoryLog = true) {
        const rawAmount = amountInput ? amountInput.value : '1';
        const amount = parseFloat(evalExpression(rawAmount)) || 0;
        const from = currentFromCode;
        const to = currentToCode;
        const date = dateInput?.value || new Date().toISOString().split('T')[0];
        const isTravelMode = taxToggle ? taxToggle.checked : false;

        if (amount <= 0) {
            if (resTotal) resTotal.textContent = formatCurrency(0, to);
            return;
        }

        if (saveToHistoryLog) {
            clearTimeout(soundTimeout);
            soundTimeout = setTimeout(() => playCashSound(), 150);
        }

        const rateFromInBRL = fallbackRatesInBRL[from] || 5.0;
        const rateToInBRL = fallbackRatesInBRL[to] || 1.0;

        const pureRate = rateFromInBRL / rateToInBRL;
        let pureTotal = amount * pureRate;

        let finalTotal = pureTotal;
        if (isTravelMode) { finalTotal = pureTotal * 1.031; }

        if (resPair) resPair.textContent = `${amount.toLocaleString('pt-BR')} ${from} ➔ ${to}`;
        if (resTotal) resTotal.textContent = formatCurrency(finalTotal, to);

        if (isTravelMode && taxBreakdownRow && resPureValue) {
            taxBreakdownRow.style.display = 'flex';
            resPureValue.textContent = formatCurrency(pureTotal, to);
        } else if (taxBreakdownRow) {
            taxBreakdownRow.style.display = 'none';
        }

        const bankCost = finalTotal * 1.05;
        const savings = bankCost - finalTotal;
        if (savingsText) {
            savingsText.innerHTML = `Você economiza cerca de <strong>${formatCurrency(savings, to)}</strong> em relação a bancos tradicionais.`;
        }

        currentCalculation = { amount, from, to, finalTotal, pureRate, date, isTravelMode };

        if (resultBox) {
            resultBox.style.display = 'block';
        }

        renderMultiGrid(amount, from, rateFromInBRL);
        generateQRCodeFast(currentCalculation);
        renderChart([pureRate * 0.98, pureRate * 0.99, pureRate * 1.01, pureRate]);

        if (resTime) {
            const now = new Date();
            resTime.textContent = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR')}`;
        }

        if (saveToHistoryLog) {
            saveHistory(currentCalculation);
        }
    }

    searchBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        calculateFX(true);
    });

    function generateQRCodeFast(calc) {
        if (!qrcodeContainer) return;
        qrcodeContainer.innerHTML = '';

        const message = `Cotacao GlobalFX: ${calc.amount} ${calc.from} = ${formatCurrency(calc.finalTotal, calc.to)}`;
        const linkUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
        const qrImageUrl = `https://quickchart.io/qr?text=${encodeURIComponent(linkUrl)}&size=130&margin=1`;

        qrcodeContainer.innerHTML = `
            <a href="${linkUrl}" target="_blank">
                <img src="${qrImageUrl}" alt="QR Code" class="qr-glow-img">
            </a>
        `;
    }

    function renderMultiGrid(amount, from, rateFromInBRL) {
        if (!multiGrid) return;
        multiGrid.innerHTML = '';
        const targets = ['USD', 'EUR', 'GBP', 'BTC', 'ETH'].filter(c => c !== from);

        targets.forEach(target => {
            const targetRate = fallbackRatesInBRL[target] || 1.0;
            const converted = (amount * rateFromInBRL) / targetRate;

            const div = document.createElement('div');
            div.className = 'multi-item';
            div.innerHTML = `<span>${target}:</span><span>${converted.toFixed(target === 'BTC' || target === 'ETH' ? 5 : 2)}</span>`;
            multiGrid.appendChild(div);
        });
    }

    function renderChart(dataPoints) {
        const canvas = document.getElementById('sparklineChart');
        if (!canvas || typeof Chart === 'undefined') return;
        
        const ctx = canvas.getContext('2d');
        if (chartInstance) chartInstance.destroy();

        chartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['D-3', 'D-2', 'D-1', 'Hoje'],
                datasets: [{
                    data: dataPoints,
                    borderColor: '#00e676',
                    backgroundColor: 'rgba(0, 230, 118, 0.15)',
                    fill: true,
                    tension: 0.3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { x: { display: false }, y: { display: false } }
            }
        });
    }

    copyBtn?.addEventListener('click', () => {
        if (!currentCalculation) return;
        const text = `GlobalFX: ${currentCalculation.amount} ${currentCalculation.from} = ${formatCurrency(currentCalculation.finalTotal, currentCalculation.to)}`;
        navigator.clipboard.writeText(text);
        alert('Copiado com sucesso!');
    });

    shareBtn?.addEventListener('click', () => {
        if (!currentCalculation) return;
        const text = `📊 *GlobalFX*%0A${currentCalculation.amount} ${currentCalculation.from} ➔ ${formatCurrency(currentCalculation.finalTotal, currentCalculation.to)}`;
        window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
    });

    pdfBtn?.addEventListener('click', () => {
        if (!currentCalculation || !window.jspdf) return;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFontSize(18);
        doc.text('GlobalFX - Comprovante de Cotação', 14, 20);
        
        doc.setFontSize(12);
        doc.text(`Data do Cálculo: ${new Date().toLocaleString('pt-BR')}`, 14, 32);
        doc.text(`Moeda Origem: ${currentCalculation.amount} ${currentCalculation.from}`, 14, 42);
        doc.text(`Moeda Destino: ${currentCalculation.to}`, 14, 52);
        doc.text(`Valor Final: ${formatCurrency(currentCalculation.finalTotal, currentCalculation.to)}`, 14, 62);

        doc.save(`Comprovante_${currentCalculation.from}_${currentCalculation.to}.pdf`);
    });

    function saveHistory(calc) {
        const history = JSON.parse(localStorage.getItem('fx_history') || '[]');
        if (history.length > 0 && history[0].amount === calc.amount && history[0].from === calc.from && history[0].to === calc.to) {
            return;
        }
        history.unshift({ ...calc, id: Date.now() });
        if (history.length > 8) history.pop();
        localStorage.setItem('fx_history', JSON.stringify(history));
        renderHistory();
    }

    function renderHistory() {
        if (!historyList) return;
        const history = JSON.parse(localStorage.getItem('fx_history') || '[]');
        historyList.innerHTML = '';

        if (history.length === 0) {
            historyList.innerHTML = '<li class="empty-history" style="color: var(--text-secondary); text-align: center; padding: 10px;">Nenhum cálculo efetuado ainda.</li>';
            return;
        }

        history.forEach(item => {
            const timeFormatted = new Date(item.id).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            const li = document.createElement('li');
            li.className = 'history-item';
            li.innerHTML = `
                <div>
                    <strong>${item.amount} ${item.from} ➔ ${item.to}</strong> <small style="color: var(--text-secondary);">(${timeFormatted})</small>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="color: var(--accent-green); font-weight: 700;">${formatCurrency(item.finalTotal, item.to)}</span>
                    <button class="btn-delete-item" data-id="${item.id}" style="background: transparent; border: none; cursor: pointer;">🗑️</button>
                </div>
            `;
            historyList.appendChild(li);
        });

        document.querySelectorAll('.btn-delete-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.dataset.id);
                deleteHistoryItem(id);
            });
        });
    }

    function deleteHistoryItem(id) {
        let history = JSON.parse(localStorage.getItem('fx_history') || '[]');
        history = history.filter(item => item.id !== id);
        localStorage.setItem('fx_history', JSON.stringify(history));
        renderHistory();
    }

    clearHistoryBtn?.addEventListener('click', () => {
        localStorage.removeItem('fx_history');
        renderHistory();
    });

    init();
});