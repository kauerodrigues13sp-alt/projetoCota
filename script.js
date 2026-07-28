document.addEventListener('DOMContentLoaded', () => {
    function playCashSound() {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(987.77, audioCtx.currentTime); 
            osc.frequency.exponentialRampToValueAtTime(1318.51, audioCtx.currentTime + 0.08); 

            gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);

            osc.connect(gain);
            gain.connect(audioCtx.destination);

            osc.start();
            osc.stop(audioCtx.currentTime + 0.25);
        } catch (e) {
            console.log("Áudio bloqueado até interação inicial.");
        }
    }

    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const currencyFrom = document.getElementById('currencyFrom');
    const currencyTo = document.getElementById('currencyTo');
    const swapBtn = document.getElementById('swapBtn');
    const amountInput = document.getElementById('amountInput');
    const taxToggle = document.getElementById('taxToggle');
    const targetRateInput = document.getElementById('targetRateInput');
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

    function init() {
        const today = new Date().toISOString().split('T')[0];
        if (dateInput) {
            dateInput.value = today;
            dateInput.max = today;
        }

        if (currencyFrom && currencyFrom.options.length <= 1) {
            currencyFrom.innerHTML = '';
            currencies.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.code;
                opt.textContent = c.name;
                if (c.code === 'USD') opt.selected = true;
                currencyFrom.appendChild(opt);
            });
        }

        if (currencyTo && currencyTo.options.length <= 1) {
            currencyTo.innerHTML = '';
            currencies.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.code;
                opt.textContent = c.name;
                if (c.code === 'BRL') opt.selected = true;
                currencyTo.appendChild(opt);
            });
        }

        if (localStorage.getItem('theme') === 'light') {
            document.body.classList.add('light-mode');
            if (themeToggleBtn) themeToggleBtn.textContent = '☀️ Light';
        }

        renderHistory();
    }

    themeToggleBtn?.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        const isLight = document.body.classList.contains('light-mode');
        themeToggleBtn.textContent = isLight ? '☀️ Light' : '🌙 Dark';
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
    });

    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            if (currencyFrom) currencyFrom.value = chip.dataset.symbol;
        });
    });

    quickBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (!amountInput) return;
            let val = parseFloat(amountInput.value) || 0;
            val += parseFloat(btn.dataset.add);
            amountInput.value = val;
        });
    });

    swapBtn?.addEventListener('click', () => {
        if (!currencyFrom || !currencyTo) return;
        const temp = currencyFrom.value;
        currencyFrom.value = currencyTo.value;
        currencyTo.value = temp;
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
        });
    });

    btnBackspace?.addEventListener('click', () => {
        if (!amountInput) return;
        amountInput.value = amountInput.value.slice(0, -1);
        if (amountInput.value === '') amountInput.value = '0';
    });

    function cleanCurrencyCode(val) {
        if (!val) return 'USD';
        return val.toString().trim().substring(0, 3).toUpperCase();
    }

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

    function calculateFX(e) {
        if (e) { e.preventDefault(); }

        playCashSound();

        const rawAmount = amountInput ? amountInput.value : '1';
        const amount = parseFloat(evalExpression(rawAmount)) || 0;
        const from = cleanCurrencyCode(currencyFrom?.value || 'USD');
        const to = cleanCurrencyCode(currencyTo?.value || 'BRL');
        const date = dateInput?.value || new Date().toISOString().split('T')[0];
        const isTravelMode = taxToggle ? taxToggle.checked : false;

        if (amount <= 0) {
            alert('Por favor, insira um valor válido.');
            return;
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
            savingsText.innerHTML = `Você economiza cerca de <strong>${formatCurrency(savings, to)}</strong> em relação a bancos operacionais.`;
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

        saveHistory(currentCalculation);
    }

    if (searchBtn) searchBtn.addEventListener('click', calculateFX);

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
            historyList.innerHTML = '<li class="empty-history">Nenhum cálculo efetuado ainda.</li>';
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