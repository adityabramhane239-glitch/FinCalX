/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { Chart, registerables, TooltipItem } from 'chart.js';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

Chart.register(...registerables);

document.addEventListener('DOMContentLoaded', () => {
    // --- SETTINGS & THEME MANAGEMENT ---
    const lightThemeBtn = document.getElementById('light-theme-btn')!;
    const darkThemeBtn = document.getElementById('dark-theme-btn')!;
    const currencySelect = document.getElementById('default-currency') as HTMLSelectElement;
    let currentCurrency = localStorage.getItem('currency') || 'INR';

    const applyTheme = (theme: 'light' | 'dark') => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        lightThemeBtn.classList.toggle('active', theme === 'light');
        darkThemeBtn.classList.toggle('active', theme === 'dark');
    };

    lightThemeBtn.addEventListener('click', () => applyTheme('light'));
    darkThemeBtn.addEventListener('click', () => applyTheme('dark'));
    
    currencySelect.addEventListener('change', () => {
        currentCurrency = currencySelect.value;
        localStorage.setItem('currency', currentCurrency);
        renderHistory(); 
    });

    const loadSettings = () => {
        const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
        applyTheme(savedTheme || 'light');
        currencySelect.value = currentCurrency;
    };


    // --- VIEW NAVIGATION ---
    const views = document.querySelectorAll('.view');
    const navButtons = document.querySelectorAll('.nav-btn');
    const backButtons = document.querySelectorAll('.back-btn');
    const categoryCards = document.querySelectorAll('.category-card');
    const calculatorLinks = document.querySelectorAll('.calculator-list-item');
    const adContainer = document.getElementById('ad-container-wrapper');

    const showView = (viewId: string) => {
        views.forEach(view => {
            view.classList.toggle('active', view.id === viewId);
        });
        navButtons.forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-target') === viewId);
        });
        window.scrollTo(0, 0);

        // Move the ad container to the current active calculator view
        if (adContainer) {
            const activeCalculatorContent = document.querySelector(`#${viewId} .calculator-content`);
            if (activeCalculatorContent) {
                activeCalculatorContent.appendChild(adContainer);
                adContainer.style.display = 'flex';
            } else {
                // If not a calculator view, hide the ad container. 
                if (adContainer.parentElement !== document.body) {
                    document.body.appendChild(adContainer);
                }
                adContainer.style.display = 'none';
            }
        }
    };

    const setupNavigation = (elements: NodeListOf<Element>) => {
         elements.forEach(el => {
            el.addEventListener('click', () => {
                const target = el.getAttribute('data-target');
                if(target) showView(target);
            });
        });
    }

    setupNavigation(navButtons);
    setupNavigation(backButtons);
    setupNavigation(categoryCards);
    setupNavigation(calculatorLinks);

    // --- UTILS ---
    const formatCurrency = (value: number, currencyCode = currentCurrency) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: currencyCode,
            maximumFractionDigits: 2,
            minimumFractionDigits: 0,
        }).format(value);
    };
    
    const getChartOptions = (extraOptions = {}) => ({
        responsive: true, 
        maintainAspectRatio: false, 
        scales: { 
            y: { 
                ticks: { 
                    callback: (v: string | number) => formatCurrency(Number(v)) 
                }
            }
        },
        plugins: {
            tooltip: {
                callbacks: {
                    label: (context: TooltipItem<'line' | 'bar' | 'pie'>) => {
                        let label = context.dataset.label || context.label || '';
                        if (label) {
                            label += ': ';
                        }
                        if (context.parsed.y !== null && context.parsed.y !== undefined) {
                            label += formatCurrency(context.parsed.y);
                        } else if (context.parsed !== null) {
                             label += formatCurrency(context.parsed as number);
                        }
                        return label;
                    }
                }
            }
        },
        ...extraOptions
    });


    const linkInputSlider = (input: HTMLInputElement | null, slider: HTMLInputElement | null) => {
        if (!input || !slider) return;
        const update = (e: Event) => {
           const target = e.target as HTMLInputElement;
           if (target.type === 'range') {
               input.value = target.value;
           } else {
               slider.value = target.value;
           }
        };
        input.addEventListener('input', update);
        slider.addEventListener('input', update);
    };

     const displayError = (inputEl: HTMLInputElement, errorEl: HTMLElement, message: string) => {
        errorEl.textContent = message;
        inputEl.classList.add('error');
    };

    const clearError = (inputEl: HTMLInputElement, errorEl: HTMLElement) => {
        errorEl.textContent = '';
        inputEl.classList.remove('error');
    };
    
    // --- TOOLTIPS ---
    const setupTooltips = () => {
        document.querySelectorAll('.tooltip-trigger').forEach(trigger => {
            const parent = trigger.parentElement;
            if(!parent) return;
            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                parent.classList.toggle('active')
            });
        });
        document.body.addEventListener('click', () => {
             document.querySelectorAll('.tooltip-container.active').forEach(tt => tt.classList.remove('active'));
        });
    };

    // --- PDF & SHARE ---
    const handlePdfDownload = async (elementId: string, filename: string) => {
        const resultsContent = document.getElementById(elementId);
        if (!resultsContent) return;

        const canvas = await html2canvas(resultsContent, { scale: 2 });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        pdf.addImage(imgData, 'PNG', 10, 10, pdfWidth - 20, pdfHeight - 20);
        pdf.save(`${filename}.pdf`);
    };

    const handleShare = async (title: string, text: string) => {
        if (navigator.share) {
            try {
                await navigator.share({ title, text });
            } catch (error) {
                console.error('Error sharing:', error);
            }
        } else {
            navigator.clipboard.writeText(text).then(() => {
                alert('Results copied to clipboard!');
            });
        }
    };
    
    // --- GENERIC BUTTON GROUP HANDLER ---
    const setupButtonGroup = (container: HTMLElement | null, targetInput?: HTMLInputElement) => {
        if (!container) return;
        container.addEventListener('click', (e) => {
            const button = (e.target as HTMLElement).closest('button');
            if (!button) return;
            
            (container.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            if (targetInput) {
                targetInput.value = button.dataset.value || '';
            }
        });
    };


    // --- SIP CALCULATOR ---
    const initialInvestmentInput = document.getElementById('initial-investment') as HTMLInputElement;
    const initialInvestmentSlider = document.getElementById('initial-investment-slider') as HTMLInputElement;
    const monthlyInvestmentInput = document.getElementById('monthly-investment') as HTMLInputElement;
    const returnRateInput = document.getElementById('return-rate') as HTMLInputElement;
    const timePeriodInput = document.getElementById('time-period') as HTMLInputElement;
    const annualIncreaseInput = document.getElementById('annual-increase') as HTMLInputElement;
    const initialInvestmentError = document.getElementById('initial-investment-error') as HTMLParagraphElement;
    const monthlyInvestmentError = document.getElementById('monthly-investment-error') as HTMLParagraphElement;
    const returnRateError = document.getElementById('return-rate-error') as HTMLParagraphElement;
    const timePeriodError = document.getElementById('time-period-error') as HTMLParagraphElement;
    const annualIncreaseError = document.getElementById('annual-increase-error') as HTMLParagraphElement;
    const monthlyInvestmentSlider = document.getElementById('monthly-investment-slider') as HTMLInputElement;
    const returnRateSlider = document.getElementById('return-rate-slider') as HTMLInputElement;
    const timePeriodSlider = document.getElementById('time-period-slider') as HTMLInputElement;
    const annualIncreaseSlider = document.getElementById('annual-increase-slider') as HTMLInputElement;
    const calculateSipBtn = document.getElementById('calculate-sip-btn')!;
    const sipResultsContainer = document.getElementById('sip-results')!;
    const investedAmountEl = document.getElementById('sip-invested-amount')!;
    const estimatedReturnsEl = document.getElementById('sip-estimated-returns')!;
    const totalValueEl = document.getElementById('sip-total-value')!;
    const sipChartCanvas = document.getElementById('sip-chart') as HTMLCanvasElement;
    let sipChart: Chart | null = null;
    const SIP_INPUTS_KEY = 'fincal_sip_inputs_v2';
    let sipType = 'monthly';

    linkInputSlider(initialInvestmentInput, initialInvestmentSlider);
    linkInputSlider(monthlyInvestmentInput, monthlyInvestmentSlider);
    linkInputSlider(returnRateInput, returnRateSlider);
    linkInputSlider(timePeriodInput, timePeriodSlider);
    linkInputSlider(annualIncreaseInput, annualIncreaseSlider);
    
    document.querySelector('#sip-calculator-view .btn-group')?.addEventListener('click', (e) => {
        const target = e.target as HTMLButtonElement;
        if(target.matches('.btn-group-item')) {
            sipType = target.dataset.type || 'monthly';
            document.getElementById('step-up-group')?.classList.toggle('hidden', sipType !== 'stepup');
            document.querySelectorAll('#sip-calculator-view .btn-group-item').forEach(b => b.classList.remove('active'));
            target.classList.add('active');
        }
    });

    const saveSipInputs = () => {
        localStorage.setItem(SIP_INPUTS_KEY, JSON.stringify({
            sipType,
            initialInvestment: initialInvestmentInput.value,
            monthlyInvestment: monthlyInvestmentInput.value,
            returnRate: returnRateInput.value,
            timePeriod: timePeriodInput.value,
            annualIncrease: annualIncreaseInput.value,
        }));
    };

    const loadSipInputs = () => {
        const saved = localStorage.getItem(SIP_INPUTS_KEY);
        if (saved) {
            const inputs = JSON.parse(saved);
            initialInvestmentInput.value = inputs.initialInvestment || '0';
            initialInvestmentSlider.value = inputs.initialInvestment || '0';
            monthlyInvestmentInput.value = inputs.monthlyInvestment || '5000';
            monthlyInvestmentSlider.value = inputs.monthlyInvestment || '5000';
            returnRateInput.value = inputs.returnRate || '12';
            returnRateSlider.value = inputs.returnRate || '12';
            timePeriodInput.value = inputs.timePeriod || '10';
            timePeriodSlider.value = inputs.timePeriod || '10';
            annualIncreaseInput.value = inputs.annualIncrease || '10';
            annualIncreaseSlider.value = inputs.annualIncrease || '10';
            if (inputs.sipType === 'stepup') {
                (document.querySelector('#sip-calculator-view .btn-group-item[data-type="stepup"]') as HTMLElement)?.click();
            } else {
                 (document.querySelector('#sip-calculator-view .btn-group-item[data-type="monthly"]') as HTMLElement)?.click();
            }
        }
    };
    
    const validateSipInputs = () => {
        let isValid = true;
        clearError(initialInvestmentInput, initialInvestmentError);
        clearError(monthlyInvestmentInput, monthlyInvestmentError);
        clearError(returnRateInput, returnRateError);
        clearError(timePeriodInput, timePeriodError);
        clearError(annualIncreaseInput, annualIncreaseError);
        
        if (parseFloat(initialInvestmentInput.value) < 0) {
            displayError(initialInvestmentInput, initialInvestmentError, 'Cannot be negative.');
            isValid = false;
        }
        if (parseFloat(monthlyInvestmentInput.value) < 500) {
            displayError(monthlyInvestmentInput, monthlyInvestmentError, `Must be at least ${formatCurrency(500)}.`);
            isValid = false;
        }
        if (parseFloat(returnRateInput.value) <= 0 || parseFloat(returnRateInput.value) > 30) {
            displayError(returnRateInput, returnRateError, 'Must be between 1% and 30%.');
            isValid = false;
        }
        if (parseInt(timePeriodInput.value) <= 0 || parseInt(timePeriodInput.value) > 40) {
            displayError(timePeriodInput, timePeriodError, 'Must be between 1 and 40 years.');
            isValid = false;
        }
        if (sipType === 'stepup' && (parseFloat(annualIncreaseInput.value) < 0 || parseFloat(annualIncreaseInput.value) > 25)) {
            displayError(annualIncreaseInput, annualIncreaseError, 'Must be between 0% and 25%.');
            isValid = false;
        }
        return isValid;
    };

    calculateSipBtn.addEventListener('click', () => {
        if (!validateSipInputs()) return;
        
        const P = parseFloat(monthlyInvestmentInput.value);
        const initialInvestment = parseFloat(initialInvestmentInput.value) || 0;
        const annualRate = parseFloat(returnRateInput.value);
        const years = parseInt(timePeriodInput.value);
        const annualIncrease = parseFloat(annualIncreaseInput.value) / 100;
        const isStepUp = sipType === 'stepup';

        const { finalValue, totalInvested } = updateSipChart(P, annualRate, years, initialInvestment, isStepUp, annualIncrease);
        const estimatedReturns = finalValue - totalInvested;

        investedAmountEl.textContent = formatCurrency(totalInvested);
        estimatedReturnsEl.textContent = formatCurrency(estimatedReturns);
        totalValueEl.textContent = formatCurrency(finalValue);
        
        sipResultsContainer.classList.remove('hidden');
        saveSipInputs();
        saveCalculation({
            type: `SIP (${isStepUp ? 'Step-up' : 'Monthly'})`,
            inputs: { initialInvestment, monthlyInvestment: P, returnRate: annualRate, timePeriod: years, annualIncrease: isStepUp ? annualIncrease * 100 : undefined },
            results: { totalValue: finalValue, investedAmount: totalInvested, estimatedReturns }
        });
    });
    
    document.getElementById('pdf-sip-btn')?.addEventListener('click', () => handlePdfDownload('sip-results-content', 'sip-calculation'));
    document.getElementById('share-sip-btn')?.addEventListener('click', () => {
        const text = `SIP Calculation Results:\n- Total Value: ${totalValueEl.textContent}\n- Invested Amount: ${investedAmountEl.textContent}\n- Estimated Returns: ${estimatedReturnsEl.textContent}\n\nCalculated with FinCal App.`;
        handleShare('SIP Calculation', text);
    });

    function updateSipChart(P: number, annualRate: number, years: number, initialInvestment: number, isStepUp: boolean, annualIncrease: number) {
        const i = annualRate / 12 / 100;
        const labels = ['Year 0', ...Array.from({ length: years }, (_, idx) => `Year ${idx + 1}`)];
        const valueData = [initialInvestment];
        const investedData = [initialInvestment];

        let totalValue = initialInvestment;
        let totalInvested = initialInvestment;
        let currentMonthlyInv = P;

        for (let y = 1; y <= years; y++) {
            for (let m = 1; m <= 12; m++) {
                totalValue = totalValue * (1 + i) + currentMonthlyInv;
            }
            totalInvested += currentMonthlyInv * 12;
            
            valueData.push(totalValue);
            investedData.push(totalInvested);
            
            if (isStepUp) {
                currentMonthlyInv *= (1 + annualIncrease);
            }
        }
        
        if (sipChart) sipChart.destroy();
        sipChart = new Chart(sipChartCanvas, {
            type: 'line',
            data: { labels, datasets: [
                { label: 'Total Value', data: valueData, borderColor: 'rgb(75, 192, 192)', backgroundColor: 'rgba(75, 192, 192, 0.2)', fill: true, tension: 0.1 },
                { label: 'Invested Amount', data: investedData, borderColor: 'rgb(255, 159, 64)', backgroundColor: 'rgba(255, 159, 64, 0.2)', fill: true, tension: 0.1 }
            ]},
            options: getChartOptions()
        });
        
        return { finalValue: totalValue, totalInvested };
    }


    // --- LUMPSUM CALCULATOR ---
    const lumpsumInvestmentInput = document.getElementById('lumpsum-investment') as HTMLInputElement;
    const lumpsumReturnRateInput = document.getElementById('lumpsum-return-rate') as HTMLInputElement;
    const lumpsumTimePeriodInput = document.getElementById('lumpsum-time-period') as HTMLInputElement;
    const lumpsumInvestmentSlider = document.getElementById('lumpsum-investment-slider') as HTMLInputElement;
    const lumpsumReturnRateSlider = document.getElementById('lumpsum-return-rate-slider') as HTMLInputElement;
    const lumpsumTimePeriodSlider = document.getElementById('lumpsum-time-period-slider') as HTMLInputElement;
    const lumpsumInvestmentError = document.getElementById('lumpsum-investment-error') as HTMLParagraphElement;
    const lumpsumReturnRateError = document.getElementById('lumpsum-return-rate-error') as HTMLParagraphElement;
    const lumpsumTimePeriodError = document.getElementById('lumpsum-time-period-error') as HTMLParagraphElement;
    const calculateLumpsumBtn = document.getElementById('calculate-lumpsum-btn')!;
    const lumpsumResultsContainer = document.getElementById('lumpsum-results')!;
    const lumpsumInvestedEl = document.getElementById('lumpsum-invested-amount')!;
    const lumpsumReturnsEl = document.getElementById('lumpsum-estimated-returns')!;
    const lumpsumTotalEl = document.getElementById('lumpsum-total-value')!;
    const lumpsumChartCanvas = document.getElementById('lumpsum-chart') as HTMLCanvasElement;
    let lumpsumChart: Chart | null = null;
    
    linkInputSlider(lumpsumInvestmentInput, lumpsumInvestmentSlider);
    linkInputSlider(lumpsumReturnRateInput, lumpsumReturnRateSlider);
    linkInputSlider(lumpsumTimePeriodInput, lumpsumTimePeriodSlider);

    const validateLumpsumInputs = () => {
        let isValid = true;
        clearError(lumpsumInvestmentInput, lumpsumInvestmentError);
        clearError(lumpsumReturnRateInput, lumpsumReturnRateError);
        clearError(lumpsumTimePeriodInput, lumpsumTimePeriodError);

        if (parseFloat(lumpsumInvestmentInput.value) < 1000) {
            displayError(lumpsumInvestmentInput, lumpsumInvestmentError, `Must be at least ${formatCurrency(1000)}.`);
            isValid = false;
        }
        if (parseFloat(lumpsumReturnRateInput.value) <= 0 || parseFloat(lumpsumReturnRateInput.value) > 30) {
            displayError(lumpsumReturnRateInput, lumpsumReturnRateError, 'Must be between 1% and 30%.');
            isValid = false;
        }
        if (parseInt(lumpsumTimePeriodInput.value) <= 0 || parseInt(lumpsumTimePeriodInput.value) > 40) {
             displayError(lumpsumTimePeriodInput, lumpsumTimePeriodError, 'Must be between 1 and 40 years.');
            isValid = false;
        }
        return isValid;
    };
    
    calculateLumpsumBtn.addEventListener('click', () => {
        if (!validateLumpsumInputs()) return;

        const P = parseFloat(lumpsumInvestmentInput.value);
        const r = parseFloat(lumpsumReturnRateInput.value) / 100;
        const t = parseInt(lumpsumTimePeriodInput.value);

        const totalValue = P * ((1 + r) ** t);
        const estimatedReturns = totalValue - P;

        lumpsumInvestedEl.textContent = formatCurrency(P);
        lumpsumReturnsEl.textContent = formatCurrency(estimatedReturns);
        lumpsumTotalEl.textContent = formatCurrency(totalValue);
        lumpsumResultsContainer.classList.remove('hidden');
        updateLumpsumChart(P, r, t);
        saveCalculation({
            type: 'Lumpsum',
            inputs: { investment: P, returnRate: r * 100, timePeriod: t },
            results: { totalValue, investedAmount: P, estimatedReturns }
        });
    });
    
    document.getElementById('pdf-lumpsum-btn')?.addEventListener('click', () => handlePdfDownload('lumpsum-results-content', 'lumpsum-calculation'));
    document.getElementById('share-lumpsum-btn')?.addEventListener('click', () => {
        const text = `Lumpsum Calculation Results:\n- Total Value: ${lumpsumTotalEl.textContent}\n- Invested Amount: ${lumpsumInvestedEl.textContent}\n- Estimated Returns: ${lumpsumReturnsEl.textContent}\n\nCalculated with FinCal App.`;
        handleShare('Lumpsum Calculation', text);
    });
    
    function updateLumpsumChart(P: number, r: number, t: number) {
        const labels = Array.from({ length: t + 1 }, (_, idx) => `Year ${idx}`);
        const valueData = labels.map((_, idx) => P * ((1 + r) ** idx));

        if (lumpsumChart) lumpsumChart.destroy();
        lumpsumChart = new Chart(lumpsumChartCanvas, {
            type: 'line',
            data: { labels, datasets: [{ label: 'Total Value', data: valueData, borderColor: 'rgb(75, 192, 192)', backgroundColor: 'rgba(75, 192, 192, 0.2)', fill: true, tension: 0.1 }] },
            options: getChartOptions()
        });
    }

    // --- EMI CALCULATOR ---
    const loanAmountInput = document.getElementById('loan-amount') as HTMLInputElement;
    const loanInterestInput = document.getElementById('loan-interest') as HTMLInputElement;
    const loanTenureInput = document.getElementById('loan-tenure') as HTMLInputElement;
    const loanAmountSlider = document.getElementById('loan-amount-slider') as HTMLInputElement;
    const loanInterestSlider = document.getElementById('loan-interest-slider') as HTMLInputElement;
    const loanTenureSlider = document.getElementById('loan-tenure-slider') as HTMLInputElement;
    const loanAmountError = document.getElementById('loan-amount-error') as HTMLParagraphElement;
    const loanInterestError = document.getElementById('loan-interest-error') as HTMLParagraphElement;
    const loanTenureError = document.getElementById('loan-tenure-error') as HTMLParagraphElement;
    const calculateEmiBtn = document.getElementById('calculate-emi-btn')!;
    const emiResultsContainer = document.getElementById('emi-results')!;
    const monthlyEmiEl = document.getElementById('monthly-emi')!;
    const principalAmountEl = document.getElementById('principal-amount')!;
    const totalInterestEl = document.getElementById('total-interest')!;
    const totalPaymentEl = document.getElementById('total-payment')!;
    const emiChartCanvas = document.getElementById('emi-chart') as HTMLCanvasElement;
    let emiChart: Chart | null = null;
    
    linkInputSlider(loanAmountInput, loanAmountSlider);
    linkInputSlider(loanInterestInput, loanInterestSlider);
    linkInputSlider(loanTenureInput, loanTenureSlider);

     const validateEmiInputs = () => {
        let isValid = true;
        clearError(loanAmountInput, loanAmountError);
        clearError(loanInterestInput, loanInterestError);
        clearError(loanTenureInput, loanTenureError);

        if (parseFloat(loanAmountInput.value) < 1000) {
            displayError(loanAmountInput, loanAmountError, `Must be at least ${formatCurrency(1000)}.`);
            isValid = false;
        }
        if (parseFloat(loanInterestInput.value) <= 0 || parseFloat(loanInterestInput.value) > 20) {
            displayError(loanInterestInput, loanInterestError, 'Must be between 1% and 20%.');
            isValid = false;
        }
        if (parseInt(loanTenureInput.value) <= 0 || parseInt(loanTenureInput.value) > 30) {
             displayError(loanTenureInput, loanTenureError, 'Must be between 1 and 30 years.');
            isValid = false;
        }
        return isValid;
    };

    calculateEmiBtn.addEventListener('click', () => {
        if(!validateEmiInputs()) return;

        const P = parseFloat(loanAmountInput.value);
        const R = parseFloat(loanInterestInput.value) / 12 / 100;
        const N = parseInt(loanTenureInput.value) * 12;

        const emi = (P * R * (1 + R) ** N) / ((1 + R) ** N - 1);
        const totalPayment = emi * N;
        const totalInterest = totalPayment - P;

        monthlyEmiEl.textContent = formatCurrency(emi);
        principalAmountEl.textContent = formatCurrency(P);
        totalInterestEl.textContent = formatCurrency(totalInterest);
        totalPaymentEl.textContent = formatCurrency(totalPayment);
        emiResultsContainer.classList.remove('hidden');
        updateEmiChart(P, totalInterest);
        saveCalculation({
            type: 'EMI',
            inputs: { amount: P, interest: loanInterestInput.value, tenure: loanTenureInput.value },
            results: { monthlyEmi: emi, totalValue: totalPayment, principal: P, interest: totalInterest }
        });
    });
    
    document.getElementById('pdf-emi-btn')?.addEventListener('click', () => handlePdfDownload('emi-results-content', 'emi-calculation'));
    document.getElementById('share-emi-btn')?.addEventListener('click', () => {
        const text = `EMI Calculation Results:\n- Monthly EMI: ${monthlyEmiEl.textContent}\n- Total Payment: ${totalPaymentEl.textContent}\n- Principal: ${principalAmountEl.textContent}\n- Total Interest: ${totalInterestEl.textContent}\n\nCalculated with FinCal App.`;
        handleShare('EMI Calculation', text);
    });

    function updateEmiChart(principal: number, interest: number) {
        if (emiChart) emiChart.destroy();
        emiChart = new Chart(emiChartCanvas, {
            type: 'pie',
            data: {
                labels: ['Principal Amount', 'Total Interest'],
                datasets: [{
                    data: [principal, interest],
                    backgroundColor: ['rgb(75, 192, 192)', 'rgb(255, 99, 132)'],
                    hoverOffset: 4
                }]
            },
            options: getChartOptions()
        });
    }

    // --- RD CALCULATOR ---
    const rdMonthlyInvestmentInput = document.getElementById('rd-monthly-investment') as HTMLInputElement;
    const rdInterestRateInput = document.getElementById('rd-interest-rate') as HTMLInputElement;
    const rdTimePeriodInput = document.getElementById('rd-time-period') as HTMLInputElement;
    const calculateRdBtn = document.getElementById('calculate-rd-btn') as HTMLButtonElement;
    const rdResultsContainer = document.getElementById('rd-results') as HTMLDivElement;
    const rdInvestedAmountEl = document.getElementById('rd-invested-amount')!;
    const rdInterestEarnedEl = document.getElementById('rd-interest-earned')!;
    const rdTotalValueEl = document.getElementById('rd-total-value')!;
    const rdChartCanvas = document.getElementById('rd-chart') as HTMLCanvasElement;
    let rdChart: Chart | null = null;

    linkInputSlider(rdMonthlyInvestmentInput, document.getElementById('rd-monthly-investment-slider') as HTMLInputElement);
    linkInputSlider(rdInterestRateInput, document.getElementById('rd-interest-rate-slider') as HTMLInputElement);
    linkInputSlider(rdTimePeriodInput, document.getElementById('rd-time-period-slider') as HTMLInputElement);

    calculateRdBtn.addEventListener('click', () => {
        const P = parseFloat(rdMonthlyInvestmentInput.value);
        const r = parseFloat(rdInterestRateInput.value) / 100;
        const t = parseInt(rdTimePeriodInput.value);
        
        const nMonths = t * 12;
        const totalInvested = P * nMonths;
        
        let totalValue = 0;
        const ratePerQuarter = r / 4;
        
        for (let i = 1; i <= nMonths; i++) {
            const numQuartersForThisInstallment = Math.floor((nMonths - i + 1) / 3);
            totalValue += P * Math.pow(1 + ratePerQuarter, numQuartersForThisInstallment);
        }

        // Formula for RD compounded quarterly
        const nq = t * 4; // number of quarters
        const iq = r / 4; // quarterly interest rate
        const maturityValue = P * (Math.pow(1 + iq, nq) - 1) / (1 - Math.pow(1 + iq, -1/3));

        const interestEarned = maturityValue - totalInvested;

        rdInvestedAmountEl.textContent = formatCurrency(totalInvested);
        rdInterestEarnedEl.textContent = formatCurrency(interestEarned);
        rdTotalValueEl.textContent = formatCurrency(maturityValue);
        rdResultsContainer.classList.remove('hidden');

        if (rdChart) rdChart.destroy();
        rdChart = new Chart(rdChartCanvas, {
            type: 'pie',
            data: {
                labels: ['Invested Amount', 'Interest Earned'],
                datasets: [{ data: [totalInvested, interestEarned], backgroundColor: ['rgb(255, 159, 64)', 'rgb(75, 192, 192)'], hoverOffset: 4 }]
            },
            options: getChartOptions()
        });
        
        saveCalculation({
            type: 'RD',
            inputs: { monthly: P, rate: r * 100, years: t },
            results: { totalValue: maturityValue, invested: totalInvested, interest: interestEarned }
        });
    });
    
    document.getElementById('pdf-rd-btn')?.addEventListener('click', () => handlePdfDownload('rd-results-content', 'rd-calculation'));
    document.getElementById('share-rd-btn')?.addEventListener('click', () => {
        const text = `RD Results:\n- Maturity Value: ${rdTotalValueEl.textContent}\n- Total Invested: ${rdInvestedAmountEl.textContent}\n- Interest Earned: ${rdInterestEarnedEl.textContent}`;
        handleShare('RD Calculation', text);
    });

    // --- FD CALCULATOR ---
    const fdPrincipalInput = document.getElementById('fd-principal') as HTMLInputElement;
    const fdInterestRateInput = document.getElementById('fd-interest-rate') as HTMLInputElement;
    const fdTimePeriodInput = document.getElementById('fd-time-period') as HTMLInputElement;
    const fdCompoundingInput = document.getElementById('fd-compounding') as HTMLInputElement;
    const calculateFdBtn = document.getElementById('calculate-fd-btn') as HTMLButtonElement;
    const fdResultsContainer = document.getElementById('fd-results') as HTMLDivElement;
    const fdInvestedAmountEl = document.getElementById('fd-invested-amount')!;
    const fdInterestEarnedEl = document.getElementById('fd-interest-earned')!;
    const fdTotalValueEl = document.getElementById('fd-total-value')!;
    const fdChartCanvas = document.getElementById('fd-chart') as HTMLCanvasElement;
    let fdChart: Chart | null = null;
    
    linkInputSlider(fdPrincipalInput, document.getElementById('fd-principal-slider') as HTMLInputElement);
    linkInputSlider(fdInterestRateInput, document.getElementById('fd-interest-rate-slider') as HTMLInputElement);
    linkInputSlider(fdTimePeriodInput, document.getElementById('fd-time-period-slider') as HTMLInputElement);
    setupButtonGroup(document.querySelector('#fd-calculator-view .btn-group'), fdCompoundingInput);

    calculateFdBtn.addEventListener('click', () => {
        const P = parseFloat(fdPrincipalInput.value);
        const r = parseFloat(fdInterestRateInput.value) / 100;
        const t = parseInt(fdTimePeriodInput.value);
        const n = parseInt(fdCompoundingInput.value);

        const totalValue = P * Math.pow((1 + r / n), n * t);
        const interestEarned = totalValue - P;

        fdInvestedAmountEl.textContent = formatCurrency(P);
        fdInterestEarnedEl.textContent = formatCurrency(interestEarned);
        fdTotalValueEl.textContent = formatCurrency(totalValue);
        fdResultsContainer.classList.remove('hidden');

        if (fdChart) fdChart.destroy();
        fdChart = new Chart(fdChartCanvas, {
            type: 'pie',
            data: {
                labels: ['Principal', 'Interest'],
                datasets: [{ data: [P, interestEarned], backgroundColor: ['rgb(255, 159, 64)', 'rgb(75, 192, 192)'], hoverOffset: 4 }]
            },
            options: getChartOptions()
        });
        
        saveCalculation({
            type: 'FD',
            inputs: { principal: P, rate: r * 100, years: t, compounding: n },
            results: { totalValue, interest: interestEarned }
        });
    });
    
    document.getElementById('pdf-fd-btn')?.addEventListener('click', () => handlePdfDownload('fd-results-content', 'fd-calculation'));
    document.getElementById('share-fd-btn')?.addEventListener('click', () => {
        const text = `FD Results:\n- Maturity Value: ${fdTotalValueEl.textContent}\n- Principal: ${fdInvestedAmountEl.textContent}\n- Interest Earned: ${fdInterestEarnedEl.textContent}`;
        handleShare('FD Calculation', text);
    });

     // --- PPF CALCULATOR ---
    const ppfInvestmentInput = document.getElementById('ppf-investment') as HTMLInputElement;
    const ppfTimePeriodInput = document.getElementById('ppf-time-period') as HTMLInputElement;
    const calculatePpfBtn = document.getElementById('calculate-ppf-btn') as HTMLButtonElement;
    const ppfResultsContainer = document.getElementById('ppf-results') as HTMLDivElement;
    const ppfInvestedAmountEl = document.getElementById('ppf-invested-amount')!;
    const ppfInterestEarnedEl = document.getElementById('ppf-interest-earned')!;
    const ppfTotalValueEl = document.getElementById('ppf-total-value')!;
    const ppfChartCanvas = document.getElementById('ppf-chart') as HTMLCanvasElement;
    let ppfChart: Chart | null = null;

    linkInputSlider(ppfInvestmentInput, document.getElementById('ppf-investment-slider') as HTMLInputElement);
    linkInputSlider(ppfTimePeriodInput, document.getElementById('ppf-time-period-slider') as HTMLInputElement);

    calculatePpfBtn.addEventListener('click', () => {
        const yearlyInvestment = parseFloat(ppfInvestmentInput.value);
        const years = parseInt(ppfTimePeriodInput.value);
        const rate = 7.1 / 100;

        let balance = 0;
        let totalInvested = 0;
        const labels: string[] = ['Year 0'];
        const valueData: number[] = [0];

        for (let i = 1; i <= years; i++) {
            balance += yearlyInvestment;
            totalInvested += yearlyInvestment;
            const interest = balance * rate;
            balance += interest;
            labels.push(`Year ${i}`);
            valueData.push(balance);
        }

        const totalInterest = balance - totalInvested;

        ppfInvestedAmountEl.textContent = formatCurrency(totalInvested);
        ppfInterestEarnedEl.textContent = formatCurrency(totalInterest);
        ppfTotalValueEl.textContent = formatCurrency(balance);
        ppfResultsContainer.classList.remove('hidden');

        if (ppfChart) ppfChart.destroy();
        ppfChart = new Chart(ppfChartCanvas, {
            type: 'line',
            data: { labels, datasets: [{ label: 'PPF Balance', data: valueData, borderColor: 'rgb(75, 192, 192)', backgroundColor: 'rgba(75, 192, 192, 0.2)', fill: true }] },
            options: getChartOptions()
        });

        saveCalculation({
            type: 'PPF',
            inputs: { yearlyInvestment, years },
            results: { totalValue: balance, invested: totalInvested, interest: totalInterest }
        });
    });

    document.getElementById('pdf-ppf-btn')?.addEventListener('click', () => handlePdfDownload('ppf-results-content', 'ppf-calculation'));
    document.getElementById('share-ppf-btn')?.addEventListener('click', () => {
        const text = `PPF Results:\n- Maturity Value: ${ppfTotalValueEl.textContent}\n- Invested: ${ppfInvestedAmountEl.textContent}\n- Interest: ${ppfInterestEarnedEl.textContent}`;
        handleShare('PPF Calculation', text);
    });

    // --- GOLD INVESTMENT CALCULATOR ---
    const goldGramsInput = document.getElementById('gold-grams') as HTMLInputElement;
    const goldPurchasePriceInput = document.getElementById('gold-purchase-price') as HTMLInputElement;
    const goldSellingPriceInput = document.getElementById('gold-selling-price') as HTMLInputElement;
    const calculateGoldBtn = document.getElementById('calculate-gold-btn') as HTMLButtonElement;
    const goldResultsContainer = document.getElementById('gold-results') as HTMLDivElement;
    const goldInvestedAmountEl = document.getElementById('gold-invested-amount')!;
    const goldProfitAmountEl = document.getElementById('gold-profit-amount')!;
    const goldReturnPercentEl = document.getElementById('gold-return-percent')!;

    calculateGoldBtn.addEventListener('click', () => {
        const grams = parseFloat(goldGramsInput.value);
        const purchasePrice = parseFloat(goldPurchasePriceInput.value);
        const sellingPrice = parseFloat(goldSellingPriceInput.value);

        const investedAmount = grams * purchasePrice;
        const finalValue = grams * sellingPrice;
        const profit = finalValue - investedAmount;
        const returnPercent = (profit / investedAmount) * 100;

        goldInvestedAmountEl.textContent = formatCurrency(investedAmount);
        goldProfitAmountEl.textContent = formatCurrency(profit);
        goldReturnPercentEl.textContent = `${returnPercent.toFixed(2)}%`;
        goldResultsContainer.classList.remove('hidden');

        saveCalculation({
            type: 'Gold Investment',
            inputs: { grams, purchasePrice, sellingPrice },
            results: { profit, returnPercent }
        });
    });

    document.getElementById('pdf-gold-btn')?.addEventListener('click', () => handlePdfDownload('gold-results-content', 'gold-calculation'));
    document.getElementById('share-gold-btn')?.addEventListener('click', () => {
        const text = `Gold Investment Results:\n- Profit: ${goldProfitAmountEl.textContent}\n- Return: ${goldReturnPercentEl.textContent}`;
        handleShare('Gold Calculation', text);
    });


    // --- CAGR CALCULATOR ---
    const cagrInitialInput = document.getElementById('cagr-initial') as HTMLInputElement;
    const cagrFinalInput = document.getElementById('cagr-final') as HTMLInputElement;
    const cagrYearsInput = document.getElementById('cagr-years') as HTMLInputElement;
    const calculateCagrBtn = document.getElementById('calculate-cagr-btn') as HTMLButtonElement;
    const cagrResultsContainer = document.getElementById('cagr-results') as HTMLDivElement;
    const cagrResultValueEl = document.getElementById('cagr-result-value')!;

    calculateCagrBtn.addEventListener('click', () => {
        const initial = parseFloat(cagrInitialInput.value);
        const final = parseFloat(cagrFinalInput.value);
        const years = parseInt(cagrYearsInput.value);

        const cagr = (Math.pow(final / initial, 1 / years) - 1) * 100;
        
        cagrResultValueEl.textContent = `${cagr.toFixed(2)}%`;
        cagrResultsContainer.classList.remove('hidden');
        
        saveCalculation({
            type: 'CAGR',
            inputs: { initial, final, years },
            results: { cagr: `${cagr.toFixed(2)}%` }
        });
    });
    
    // --- Loan Eligibility Calculator ---
    const eligibilityIncomeInput = document.getElementById('eligibility-income') as HTMLInputElement;
    const eligibilityExpenseInput = document.getElementById('eligibility-expense') as HTMLInputElement;
    const eligibilityInterestInput = document.getElementById('eligibility-interest') as HTMLInputElement;
    const eligibilityTenureInput = document.getElementById('eligibility-tenure') as HTMLInputElement;
    const calculateEligibilityBtn = document.getElementById('calculate-eligibility-btn') as HTMLButtonElement;
    const eligibilityResultsContainer = document.getElementById('eligibility-results') as HTMLDivElement;
    const eligibilityAmountEl = document.getElementById('eligibility-amount')!;
    const eligibilityEmiEl = document.getElementById('eligibility-emi')!;

    calculateEligibilityBtn.addEventListener('click', () => {
        const income = parseFloat(eligibilityIncomeInput.value);
        const expense = parseFloat(eligibilityExpenseInput.value);
        const interest = parseFloat(eligibilityInterestInput.value) / 12 / 100;
        const tenure = parseInt(eligibilityTenureInput.value) * 12;

        const disposable = income - expense;
        const affordableEmi = disposable * 0.50; // FOIR at 50%
        
        const eligibleAmount = (affordableEmi / interest) * (1 - (1 / Math.pow(1 + interest, tenure)));

        eligibilityAmountEl.textContent = formatCurrency(eligibleAmount);
        eligibilityEmiEl.textContent = formatCurrency(affordableEmi);
        eligibilityResultsContainer.classList.remove('hidden');

        saveCalculation({
            type: 'Loan Eligibility',
            inputs: { income, expense },
            results: { eligibleAmount, affordableEmi }
        });
    });

    // --- Home Loan Prepayment Calculator ---
    const prepaymentAmountInput = document.getElementById('prepayment-amount') as HTMLInputElement;
    const prepaymentInterestInput = document.getElementById('prepayment-interest') as HTMLInputElement;
    const prepaymentTenureInput = document.getElementById('prepayment-tenure') as HTMLInputElement;
    const prepaymentExtraInput = document.getElementById('prepayment-extra') as HTMLInputElement;
    const calculatePrepaymentBtn = document.getElementById('calculate-prepayment-btn') as HTMLButtonElement;
    const prepaymentResultsContainer = document.getElementById('prepayment-results') as HTMLDivElement;
    const prepaymentInterestSavedEl = document.getElementById('prepayment-interest-saved')!;
    const prepaymentTenureSavedEl = document.getElementById('prepayment-tenure-saved')!;
    const prepaymentChartCanvas = document.getElementById('prepayment-chart') as HTMLCanvasElement;
    let prepaymentChart: Chart | null = null;
    
    calculatePrepaymentBtn.addEventListener('click', () => {
        const P = parseFloat(prepaymentAmountInput.value);
        const R = parseFloat(prepaymentInterestInput.value) / 12 / 100;
        const N = parseInt(prepaymentTenureInput.value) * 12;
        const prepaymentAmount = parseFloat(prepaymentExtraInput.value);

        // Original Loan
        const emi = (P * R * Math.pow(1 + R, N)) / (Math.pow(1 + R, N) - 1);
        const originalTotalPayment = emi * N;
        const originalTotalInterest = originalTotalPayment - P;

        // With Prepayment
        let balance = P;
        let months = 0;
        
        // Let's assume prepayment is made after 12 months
        for (let i = 0; i < 12; i++) {
            const interestPaid = balance * R;
            const principalPaid = emi - interestPaid;
            balance -= principalPaid;
            months++;
        }
        balance -= prepaymentAmount; // Make prepayment
        
        // Remaining tenure
        const remainingN = Math.log(emi / (emi - (balance * R))) / Math.log(1 + R);
        const newTotalMonths = months + remainingN;
        const newTotalPayment = (emi * newTotalMonths) + prepaymentAmount;
        const newTotalInterest = newTotalPayment - P;
        
        const interestSaved = originalTotalInterest - newTotalInterest;
        const monthsSaved = N - newTotalMonths;
        const yearsSaved = Math.floor(monthsSaved / 12);
        const remainingMonths = Math.round(monthsSaved % 12);

        prepaymentInterestSavedEl.textContent = formatCurrency(interestSaved);
        prepaymentTenureSavedEl.textContent = `${yearsSaved} years, ${remainingMonths} months`;
        prepaymentResultsContainer.classList.remove('hidden');
        
        if (prepaymentChart) prepaymentChart.destroy();
        prepaymentChart = new Chart(prepaymentChartCanvas, {
            type: 'bar',
            data: {
                labels: ['Original Loan', 'With Prepayment'],
                datasets: [
                    { label: 'Principal', data: [P, P], backgroundColor: 'rgb(75, 192, 192)' },
                    { label: 'Interest', data: [originalTotalInterest, newTotalInterest], backgroundColor: 'rgb(255, 99, 132)' }
                ]
            },
            options: getChartOptions({ scales: { x: { stacked: true }, y: { stacked: true } } })
        });
        
        saveCalculation({
            type: 'Prepayment',
            inputs: { loan: P, interest: prepaymentInterestInput.value, prepayment: prepaymentAmount },
            results: { interestSaved }
        });
    });

    // --- Loan Comparison Calculator ---
    const compareAmountAInput = document.getElementById('compare-amount-a') as HTMLInputElement;
    const compareInterestAInput = document.getElementById('compare-interest-a') as HTMLInputElement;
    const compareTenureAInput = document.getElementById('compare-tenure-a') as HTMLInputElement;
    const compareAmountBInput = document.getElementById('compare-amount-b') as HTMLInputElement;
    const compareInterestBInput = document.getElementById('compare-interest-b') as HTMLInputElement;
    const compareTenureBInput = document.getElementById('compare-tenure-b') as HTMLInputElement;
    const calculateLoanComparisonBtn = document.getElementById('calculate-loan-comparison-btn') as HTMLButtonElement;
    const loanComparisonResultsContainer = document.getElementById('loan-comparison-results') as HTMLDivElement;
    const compareResultsAEl = document.getElementById('compare-results-a')!;
    const compareResultsBEl = document.getElementById('compare-results-b')!;
    
    const calculateLoanDetails = (p: number, r: number, t: number) => {
        const R = r / 12 / 100;
        const N = t * 12;
        const emi = (p * R * Math.pow(1 + R, N)) / (Math.pow(1 + R, N) - 1);
        const totalPayment = emi * N;
        const totalInterest = totalPayment - p;
        return { emi, totalInterest, totalPayment };
    };

    calculateLoanComparisonBtn.addEventListener('click', () => {
        const loanA = calculateLoanDetails(
            parseFloat(compareAmountAInput.value),
            parseFloat(compareInterestAInput.value),
            parseInt(compareTenureAInput.value)
        );
        const loanB = calculateLoanDetails(
            parseFloat(compareAmountBInput.value),
            parseFloat(compareInterestBInput.value),
            parseInt(compareTenureBInput.value)
        );

        (document.getElementById('compare-emi-a') as HTMLSpanElement).textContent = formatCurrency(loanA.emi);
        (document.getElementById('compare-total-interest-a') as HTMLSpanElement).textContent = formatCurrency(loanA.totalInterest);
        (document.getElementById('compare-total-payment-a') as HTMLSpanElement).textContent = formatCurrency(loanA.totalPayment);
        (document.getElementById('compare-emi-b') as HTMLSpanElement).textContent = formatCurrency(loanB.emi);
        (document.getElementById('compare-total-interest-b') as HTMLSpanElement).textContent = formatCurrency(loanB.totalInterest);
        (document.getElementById('compare-total-payment-b') as HTMLSpanElement).textContent = formatCurrency(loanB.totalPayment);

        compareResultsAEl.classList.remove('highlight');
        compareResultsBEl.classList.remove('highlight');

        if (loanA.totalPayment < loanB.totalPayment) {
            compareResultsAEl.classList.add('highlight');
        } else if (loanB.totalPayment < loanA.totalPayment) {
            compareResultsBEl.classList.add('highlight');
        }
        
        loanComparisonResultsContainer.classList.remove('hidden');
    });

    // --- TAX SAVINGS CALCULATOR ---
    const tax80cInputs = document.querySelectorAll('.tax-80c-input');
    const tax80dInputs = document.querySelectorAll('.tax-80d-input');
    const calculateTaxSavingsBtn = document.getElementById('calculate-tax-savings-btn') as HTMLButtonElement;
    const taxSavingsResultsContainer = document.getElementById('tax-savings-results') as HTMLDivElement;
    const totalTaxSavingAmountEl = document.getElementById('total-tax-saving-amount') as HTMLSpanElement;
    const taxSavingsBreakdownList = document.getElementById('tax-savings-breakdown-list') as HTMLUListElement;

    calculateTaxSavingsBtn.addEventListener('click', () => {
        let total80c = 0;
        const breakdown: { name: string, value: number }[] = [];

        tax80cInputs.forEach(input => {
            const el = input as HTMLInputElement;
            const value = parseFloat(el.value) || 0;
            if (value > 0) {
                total80c += value;
                const label = el.previousElementSibling as HTMLLabelElement;
                breakdown.push({ name: label.textContent || '80C Item', value });
            }
        });
        
        const capped80c = Math.min(total80c, 150000);
        let total80d = 0;
        tax80dInputs.forEach(input => {
             const el = input as HTMLInputElement;
             const value = parseFloat(el.value) || 0;
             if (value > 0) {
                total80d += value;
                const label = el.previousElementSibling as HTMLLabelElement;
                breakdown.push({ name: label.textContent || '80D Item', value });
            }
        });
        
        const totalSavings = capped80c + total80d;
        
        totalTaxSavingAmountEl.textContent = formatCurrency(totalSavings);
        taxSavingsBreakdownList.innerHTML = breakdown.map(item => `<li><span>${item.name}</span><span>${formatCurrency(item.value)}</span></li>`).join('');
        if(total80c > 150000) {
             taxSavingsBreakdownList.innerHTML += `<li class="total"><span>Total 80C (Capped)</span><span>${formatCurrency(capped80c)}</span></li>`
        }

        taxSavingsResultsContainer.classList.remove('hidden');
        saveCalculation({
            type: 'Tax Savings',
            inputs: { total80c, total80d },
            results: { totalValue: totalSavings, breakdown }
        });
    });
    
    document.getElementById('pdf-tax-savings-btn')?.addEventListener('click', () => handlePdfDownload('tax-savings-results-content', 'tax-savings-calculation'));
    document.getElementById('share-tax-savings-btn')?.addEventListener('click', () => {
        const text = `Tax Savings Calculation:\n- Total Saving Amount: ${totalTaxSavingAmountEl.textContent}\n\nBreakdown:\n${taxSavingsBreakdownList.innerText}\n\nCalculated with FinCal App.`;
        handleShare('Tax Savings Summary', text);
    });
    

    // --- CURRENCY CONVERTER ---
    const currencyAmountInput = document.getElementById('currency-amount') as HTMLInputElement;
    const currencyFromSelect = document.getElementById('currency-from') as HTMLSelectElement;
    const currencyToSelect = document.getElementById('currency-to') as HTMLSelectElement;
    const currencySwapBtn = document.getElementById('currency-swap-btn') as HTMLButtonElement;
    const currencyResultLabel = document.getElementById('currency-result-label') as HTMLParagraphElement;
    const currencyResultValue = document.getElementById('currency-result-value') as HTMLSpanElement;

    const exchangeRates: { [key: string]: number } = {
        USD: 1,
        INR: 83.5,
        EUR: 0.92,
        GBP: 0.79,
        AED: 3.67,
    };

    const convertCurrency = () => {
        const amount = parseFloat(currencyAmountInput.value) || 0;
        const from = currencyFromSelect.value;
        const to = currencyToSelect.value;
        
        const amountInUSD = amount / exchangeRates[from];
        const convertedAmount = amountInUSD * exchangeRates[to];

        currencyResultLabel.textContent = `${amount} ${from} to ${to}`;
        currencyResultValue.textContent = formatCurrency(convertedAmount, to);
    };

    [currencyAmountInput, currencyFromSelect, currencyToSelect].forEach(el => el.addEventListener('input', convertCurrency));
    currencySwapBtn.addEventListener('click', () => {
        [currencyFromSelect.value, currencyToSelect.value] = [currencyToSelect.value, currencyFromSelect.value];
        convertCurrency();
    });
    
    // --- HRA CALCULATOR ---
    const hraBasicSalaryInput = document.getElementById('hra-basic-salary') as HTMLInputElement;
    const hraDaInput = document.getElementById('hra-da') as HTMLInputElement;
    const hraReceivedInput = document.getElementById('hra-received') as HTMLInputElement;
    const hraRentPaidInput = document.getElementById('hra-rent-paid') as HTMLInputElement;
    const hraIsMetroInput = document.getElementById('hra-is-metro') as HTMLInputElement;
    const calculateHraBtn = document.getElementById('calculate-hra-btn') as HTMLButtonElement;
    const hraResultsContainer = document.getElementById('hra-results') as HTMLDivElement;
    const hraExemptedAmountEl = document.getElementById('hra-exempted-amount')!;
    const hraTaxableAmountEl = document.getElementById('hra-taxable-amount')!;

    setupButtonGroup(document.querySelector('#hra-calculator-view .btn-group'), hraIsMetroInput);

    calculateHraBtn.addEventListener('click', () => {
        const basic = parseFloat(hraBasicSalaryInput.value);
        const da = parseFloat(hraDaInput.value);
        const hraReceived = parseFloat(hraReceivedInput.value);
        const rentPaid = parseFloat(hraRentPaidInput.value);
        const isMetro = hraIsMetroInput.value === 'true';

        const salaryForHra = basic + da;
        const rentMinus10PercentSalary = rentPaid - (0.10 * salaryForHra);
        const metroMultiplier = isMetro ? 0.50 : 0.40;
        const percentOfSalary = metroMultiplier * salaryForHra;

        const exempted = Math.max(0, Math.min(hraReceived, rentMinus10PercentSalary, percentOfSalary));
        const taxable = hraReceived - exempted;

        hraExemptedAmountEl.textContent = formatCurrency(exempted);
        hraTaxableAmountEl.textContent = formatCurrency(taxable);
        hraResultsContainer.classList.remove('hidden');
        
        saveCalculation({
            type: 'HRA',
            inputs: { basic, hraReceived, rentPaid },
            results: { exempted, taxable }
        });
    });
    
    // --- INCOME TAX CALCULATOR ---
    const incomeTaxIncomeInput = document.getElementById('income-tax-income') as HTMLInputElement;
    const incomeTaxDeductionsInput = document.getElementById('income-tax-deductions') as HTMLInputElement;
    const incomeTaxRegimeInput = document.getElementById('income-tax-regime') as HTMLInputElement;
    const calculateIncomeTaxBtn = document.getElementById('calculate-income-tax-btn') as HTMLButtonElement;
    const incomeTaxResultsContainer = document.getElementById('income-tax-results') as HTMLDivElement;
    const incomeTaxPayableEl = document.getElementById('income-tax-payable')!;
    
    setupButtonGroup(document.querySelector('#income-tax-calculator-view .btn-group'), incomeTaxRegimeInput);
    
    const calculateTax = (taxableIncome: number, slabs: number[][]) => {
        let tax = 0;
        for (const [limit, rate] of slabs) {
            if (taxableIncome > limit) {
                tax += (taxableIncome - limit) * rate;
                taxableIncome = limit;
            }
        }
        return tax;
    };

    calculateIncomeTaxBtn.addEventListener('click', () => {
        const grossIncome = parseFloat(incomeTaxIncomeInput.value);
        const deductions = parseFloat(incomeTaxDeductionsInput.value);
        const regime = incomeTaxRegimeInput.value;
        const standardDeduction = 50000;
        let tax = 0;

        if (regime === 'new') {
            const taxableIncome = grossIncome - standardDeduction;
            if (taxableIncome <= 700000) {
                tax = 0; // Rebate under 87A
            } else {
                 const newSlabs = [
                    [1500000, 0.30], [1200000, 0.20], [900000, 0.15], [600000, 0.10], [300000, 0.05], [0, 0]
                 ];
                 tax = calculateTax(taxableIncome, newSlabs);
            }
        } else { // Old Regime
            const taxableIncome = grossIncome - standardDeduction - deductions;
             if (taxableIncome <= 500000) {
                tax = 0; // Rebate under 87A
             } else {
                const oldSlabs = [
                    [1000000, 0.30], [500000, 0.20], [250000, 0.05], [0, 0]
                ];
                tax = calculateTax(taxableIncome, oldSlabs);
             }
        }
        
        const cess = tax * 0.04;
        const totalTax = tax + cess;

        incomeTaxPayableEl.textContent = formatCurrency(totalTax);
        incomeTaxResultsContainer.classList.remove('hidden');
        
        saveCalculation({
            type: 'Income Tax',
            inputs: { income: grossIncome, regime },
            results: { tax: totalTax }
        });
    });

    // --- NET SALARY CALCULATOR ---
    const nsBasicInput = document.getElementById('ns-basic') as HTMLInputElement;
    const nsHraInput = document.getElementById('ns-hra') as HTMLInputElement;
    const nsSpecialInput = document.getElementById('ns-special') as HTMLInputElement;
    const nsEpfInput = document.getElementById('ns-epf') as HTMLInputElement;
    const nsPtaxInput = document.getElementById('ns-ptax') as HTMLInputElement;
    const nsInsuranceInput = document.getElementById('ns-insurance') as HTMLInputElement;
    const calculateNetSalaryBtn = document.getElementById('calculate-net-salary-btn') as HTMLButtonElement;
    const netSalaryResultsContainer = document.getElementById('net-salary-results') as HTMLDivElement;
    const nsGrossSalaryEl = document.getElementById('ns-gross-salary')!;
    const nsTotalDeductionsEl = document.getElementById('ns-total-deductions')!;
    const nsNetSalaryEl = document.getElementById('ns-net-salary')!;
    const nsBreakdownList = document.getElementById('net-salary-breakdown-list')!;
    const nsChartCanvas = document.getElementById('net-salary-chart') as HTMLCanvasElement;
    let nsChart: Chart | null = null;
    
    calculateNetSalaryBtn.addEventListener('click', () => {
        const basic = parseFloat(nsBasicInput.value);
        const hra = parseFloat(nsHraInput.value);
        const special = parseFloat(nsSpecialInput.value);
        const epf = parseFloat(nsEpfInput.value);
        const ptax = parseFloat(nsPtaxInput.value);
        const insurance = parseFloat(nsInsuranceInput.value);
        
        const gross = basic + hra + special;
        const deductions = epf + ptax + insurance;
        const net = gross - deductions;

        nsGrossSalaryEl.textContent = formatCurrency(gross);
        nsTotalDeductionsEl.textContent = formatCurrency(deductions);
        nsNetSalaryEl.textContent = formatCurrency(net);
        
        nsBreakdownList.innerHTML = `
            <li><span>Basic Salary</span><span>${formatCurrency(basic)}</span></li>
            <li><span>HRA</span><span>${formatCurrency(hra)}</span></li>
            <li><span>Special Allowance</span><span>${formatCurrency(special)}</span></li>
            <li class="deduction"><span>EPF</span><span>-${formatCurrency(epf)}</span></li>
            <li class="deduction"><span>Professional Tax</span><span>-${formatCurrency(ptax)}</span></li>
            <li class="deduction"><span>Insurance</span><span>-${formatCurrency(insurance)}</span></li>
            <li class="total"><span>Net Salary</span><span>${formatCurrency(net)}</span></li>
        `;

        netSalaryResultsContainer.classList.remove('hidden');

        if (nsChart) nsChart.destroy();
        nsChart = new Chart(nsChartCanvas, {
            type: 'pie',
            data: {
                labels: ['Basic', 'HRA', 'Allowances'],
                datasets: [{ data: [basic, hra, special], backgroundColor: ['#36a2eb', '#ff6384', '#ffcd56'], hoverOffset: 4 }]
            },
            options: getChartOptions()
        });

        saveCalculation({ type: 'Net Salary', inputs: { gross }, results: { net } });
    });
    
    document.getElementById('pdf-net-salary-btn')?.addEventListener('click', () => handlePdfDownload('net-salary-results-content', 'net-salary-calculation'));
    document.getElementById('share-net-salary-btn')?.addEventListener('click', () => {
        const text = `Net Salary: ${nsNetSalaryEl.textContent} (Gross: ${nsGrossSalaryEl.textContent})`;
        handleShare('Net Salary Calculation', text);
    });

    // --- GRATUITY CALCULATOR ---
    const gratuitySalaryInput = document.getElementById('gratuity-salary') as HTMLInputElement;
    const gratuityYearsInput = document.getElementById('gratuity-years') as HTMLInputElement;
    const calculateGratuityBtn = document.getElementById('calculate-gratuity-btn') as HTMLButtonElement;
    const gratuityResultsContainer = document.getElementById('gratuity-results') as HTMLDivElement;
    const gratuityAmountEl = document.getElementById('gratuity-amount')!;

    calculateGratuityBtn.addEventListener('click', () => {
        const salary = parseFloat(gratuitySalaryInput.value);
        const years = parseInt(gratuityYearsInput.value);

        if (years < 5) {
            gratuityAmountEl.textContent = "Not Eligible (Min 5 years)";
        } else {
            const gratuity = (salary * 15 / 26) * years;
            gratuityAmountEl.textContent = formatCurrency(gratuity);
             saveCalculation({ type: 'Gratuity', inputs: { salary, years }, results: { amount: gratuity } });
        }
        gratuityResultsContainer.classList.remove('hidden');
    });

    // --- GST CALCULATOR ---
    const gstAmountInput = document.getElementById('gst-amount') as HTMLInputElement;
    const gstRateInput = document.getElementById('gst-rate') as HTMLInputElement;
    const gstTypeInput = document.getElementById('gst-type') as HTMLInputElement;
    const calculateGstBtn = document.getElementById('calculate-gst-btn') as HTMLButtonElement;
    const gstResultsContainer = document.getElementById('gst-results') as HTMLDivElement;
    const gstBaseAmountEl = document.getElementById('gst-base-amount')!;
    const gstTaxAmountEl = document.getElementById('gst-tax-amount')!;
    const gstTotalAmountEl = document.getElementById('gst-total-amount')!;
    
    setupButtonGroup(document.querySelector('#gst-calculator-view .btn-group'), gstTypeInput);
    
    calculateGstBtn.addEventListener('click', () => {
        const amount = parseFloat(gstAmountInput.value);
        const rate = parseFloat(gstRateInput.value) / 100;
        const type = gstTypeInput.value;

        let base, tax, total;

        if (type === 'add') {
            base = amount;
            tax = amount * rate;
            total = base + tax;
        } else { // remove
            total = amount;
            base = amount / (1 + rate);
            tax = total - base;
        }

        gstBaseAmountEl.textContent = formatCurrency(base);
        gstTaxAmountEl.textContent = formatCurrency(tax);
        gstTotalAmountEl.textContent = formatCurrency(total);
        gstResultsContainer.classList.remove('hidden');

        saveCalculation({ type: 'GST', inputs: { amount, rate: rate*100 }, results: { total } });
    });

    // --- P&L CALCULATOR ---
    const plRevenueInput = document.getElementById('pl-revenue') as HTMLInputElement;
    const plCogsInput = document.getElementById('pl-cogs') as HTMLInputElement;
    const plExpensesInput = document.getElementById('pl-expenses') as HTMLInputElement;
    const calculatePlBtn = document.getElementById('calculate-pl-btn') as HTMLButtonElement;
    const plResultsContainer = document.getElementById('pl-results') as HTMLDivElement;
    const plGrossProfitEl = document.getElementById('pl-gross-profit')!;
    const plNetProfitEl = document.getElementById('pl-net-profit')!;
    const plNetMarginEl = document.getElementById('pl-net-margin')!;
    
    calculatePlBtn.addEventListener('click', () => {
        const revenue = parseFloat(plRevenueInput.value);
        const cogs = parseFloat(plCogsInput.value);
        const expenses = parseFloat(plExpensesInput.value);

        const grossProfit = revenue - cogs;
        const netProfit = grossProfit - expenses;
        const netMargin = (netProfit / revenue) * 100;

        plGrossProfitEl.textContent = formatCurrency(grossProfit);
        plNetProfitEl.textContent = formatCurrency(netProfit);
        plNetMarginEl.textContent = `${netMargin.toFixed(2)}%`;
        plResultsContainer.classList.remove('hidden');

        saveCalculation({ type: 'Profit & Loss', inputs: { revenue, expenses }, results: { netProfit } });
    });

    // --- INVOICE CALCULATOR ---
    const invoiceItemsContainer = document.getElementById('invoice-items-container')!;
    const addInvoiceItemBtn = document.getElementById('add-invoice-item-btn')!;
    const invoiceGstRateInput = document.getElementById('invoice-gst-rate') as HTMLInputElement;
    const calculateInvoiceBtn = document.getElementById('calculate-invoice-btn') as HTMLButtonElement;
    const invoiceResultsContainer = document.getElementById('invoice-results') as HTMLDivElement;
    const invoiceSummaryListEl = document.getElementById('invoice-summary-list')!;
    
    addInvoiceItemBtn.addEventListener('click', () => {
        const row = document.createElement('div');
        row.className = 'invoice-item-row';
        row.innerHTML = `
            <input type="text" class="invoice-item-desc" placeholder="Item Description">
            <input type="number" class="invoice-item-qty" placeholder="Qty" value="1">
            <input type="number" class="invoice-item-price" placeholder="Price">
        `;
        invoiceItemsContainer.appendChild(row);
    });

    calculateInvoiceBtn.addEventListener('click', () => {
        const itemRows = invoiceItemsContainer.querySelectorAll('.invoice-item-row');
        let subtotal = 0;
        
        itemRows.forEach(row => {
            const qty = parseFloat((row.querySelector('.invoice-item-qty') as HTMLInputElement).value) || 0;
            const price = parseFloat((row.querySelector('.invoice-item-price') as HTMLInputElement).value) || 0;
            subtotal += qty * price;
        });
        
        const gstRate = parseFloat(invoiceGstRateInput.value) / 100;
        const gstAmount = subtotal * gstRate;
        const total = subtotal + gstAmount;

        invoiceSummaryListEl.innerHTML = `
            <li><span>Subtotal</span><span>${formatCurrency(subtotal)}</span></li>
            <li><span>GST (${invoiceGstRateInput.value}%)</span><span>${formatCurrency(gstAmount)}</span></li>
            <li class="total"><span>Total</span><span>${formatCurrency(total)}</span></li>
        `;
        invoiceResultsContainer.classList.remove('hidden');
    });

    // --- INTEREST CALCULATOR ---
    const interestPrincipalInput = document.getElementById('interest-principal') as HTMLInputElement;
    const interestRateInput = document.getElementById('interest-rate') as HTMLInputElement;
    const interestTimeInput = document.getElementById('interest-time') as HTMLInputElement;
    const calculateInterestBtn = document.getElementById('calculate-interest-btn') as HTMLButtonElement;
    const interestResultsContainer = document.getElementById('interest-results') as HTMLDivElement;
    const interestSimpleTotalEl = document.getElementById('interest-simple-total')!;
    const interestCompoundTotalEl = document.getElementById('interest-compound-total')!;
    const interestChartCanvas = document.getElementById('interest-chart') as HTMLCanvasElement;
    let interestChart: Chart | null = null;
    
    calculateInterestBtn.addEventListener('click', () => {
        const P = parseFloat(interestPrincipalInput.value);
        const r = parseFloat(interestRateInput.value) / 100;
        const t = parseInt(interestTimeInput.value);

        const simpleInterest = P * r * t;
        const simpleTotal = P + simpleInterest;
        const compoundTotal = P * Math.pow(1 + r, t);
        
        interestSimpleTotalEl.textContent = formatCurrency(simpleTotal);
        interestCompoundTotalEl.textContent = formatCurrency(compoundTotal);
        interestResultsContainer.classList.remove('hidden');
        
        const labels = Array.from({ length: t + 1 }, (_, i) => `Year ${i}`);
        const simpleData = labels.map((_, i) => P + (P * r * i));
        const compoundData = labels.map((_, i) => P * Math.pow(1 + r, i));

        if (interestChart) interestChart.destroy();
        interestChart = new Chart(interestChartCanvas, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    { label: 'Compound Interest', data: compoundData, borderColor: 'rgb(75, 192, 192)', tension: 0.1 },
                    { label: 'Simple Interest', data: simpleData, borderColor: 'rgb(255, 99, 132)', tension: 0.1 }
                ]
            },
            options: getChartOptions()
        });

        saveCalculation({ type: 'Interest', inputs: { principal: P, rate: r * 100, years: t }, results: { compound: compoundTotal } });
    });
    
    // --- INFLATION CALCULATOR ---
    const inflationAmountInput = document.getElementById('inflation-amount') as HTMLInputElement;
    const inflationRateInput = document.getElementById('inflation-rate') as HTMLInputElement;
    const inflationYearsInput = document.getElementById('inflation-years') as HTMLInputElement;
    const calculateInflationBtn = document.getElementById('calculate-inflation-btn') as HTMLButtonElement;
    const inflationResultsContainer = document.getElementById('inflation-results') as HTMLDivElement;
    const inflationFutureValueEl = document.getElementById('inflation-future-value')!;

    calculateInflationBtn.addEventListener('click', () => {
        const amount = parseFloat(inflationAmountInput.value);
        const rate = parseFloat(inflationRateInput.value) / 100;
        const years = parseInt(inflationYearsInput.value);
        
        const futureValue = amount * Math.pow(1 + rate, years);
        
        inflationFutureValueEl.textContent = formatCurrency(futureValue);
        (inflationResultsContainer.querySelector('p') as HTMLElement).textContent = `Value of ${formatCurrency(amount)} after ${years} years`;
        inflationResultsContainer.classList.remove('hidden');

        saveCalculation({ type: 'Inflation', inputs: { amount, rate: rate*100, years }, results: { futureValue } });
    });
    
    // --- EMI vs RENT CALCULATOR ---
    const rentMonthlyInput = document.getElementById('rent-monthly') as HTMLInputElement;
    const rentIncreaseInput = document.getElementById('rent-increase') as HTMLInputElement;
    const buyValueInput = document.getElementById('buy-value') as HTMLInputElement;
    const buyDownpaymentInput = document.getElementById('buy-downpayment') as HTMLInputElement;
    const buyInterestInput = document.getElementById('buy-interest') as HTMLInputElement;
    const rentTenureInput = document.getElementById('rent-tenure') as HTMLInputElement;
    const calculateEmiRentBtn = document.getElementById('calculate-emi-rent-btn') as HTMLButtonElement;
    const emiRentResultsContainer = document.getElementById('emi-rent-results') as HTMLDivElement;
    const rentTotalPaidEl = document.getElementById('rent-total-paid')!;
    const buyTotalPaidEl = document.getElementById('buy-total-paid')!;

    calculateEmiRentBtn.addEventListener('click', () => {
        const periodYears = parseInt(rentTenureInput.value);
        
        // Rent Calculation
        let currentRent = parseFloat(rentMonthlyInput.value);
        const rentIncrease = parseFloat(rentIncreaseInput.value) / 100;
        let totalRentPaid = 0;
        for (let y = 0; y < periodYears; y++) {
            totalRentPaid += currentRent * 12;
            currentRent *= (1 + rentIncrease);
        }

        // Buy Calculation
        const propertyValue = parseFloat(buyValueInput.value);
        const downPayment = parseFloat(buyDownpaymentInput.value);
        const loanAmount = propertyValue - downPayment;
        const loanInterest = parseFloat(buyInterestInput.value);
        const { totalPayment: totalLoanPayment } = calculateLoanDetails(loanAmount, loanInterest, periodYears);
        const totalBuyPaid = downPayment + totalLoanPayment;
        
        rentTotalPaidEl.textContent = formatCurrency(totalRentPaid);
        buyTotalPaidEl.textContent = formatCurrency(totalBuyPaid);
        
        document.getElementById('rent-results-box')?.classList.remove('highlight');
        document.getElementById('buy-results-box')?.classList.remove('highlight');
        
        // This is a simplified comparison, doesn't account for property appreciation
        if (totalRentPaid < totalBuyPaid) {
            document.getElementById('rent-results-box')?.classList.add('highlight');
        } else {
            document.getElementById('buy-results-box')?.classList.add('highlight');
        }

        emiRentResultsContainer.classList.remove('hidden');
    });
    
    // --- GROSS SALARY CALCULATOR ---
    const gsBasicInput = document.getElementById('gs-basic') as HTMLInputElement;
    const gsHraPercentInput = document.getElementById('gs-hra-percent') as HTMLInputElement;
    const gsDaPercentInput = document.getElementById('gs-da-percent') as HTMLInputElement;
    const gsAllowancesInput = document.getElementById('gs-allowances') as HTMLInputElement;
    const calculateGrossSalaryBtn = document.getElementById('calculate-gross-salary-btn') as HTMLButtonElement;
    const grossSalaryResultsContainer = document.getElementById('gross-salary-results') as HTMLDivElement;
    const gsTotalSalaryEl = document.getElementById('gs-total-salary')!;
    const gsBreakdownListEl = document.getElementById('gs-breakdown-list')!;

    calculateGrossSalaryBtn.addEventListener('click', () => {
        const basic = parseFloat(gsBasicInput.value);
        const hraPercent = parseFloat(gsHraPercentInput.value) / 100;
        const daPercent = parseFloat(gsDaPercentInput.value) / 100;
        const allowances = parseFloat(gsAllowancesInput.value);
        
        const hra = basic * hraPercent;
        const da = basic * daPercent;
        const grossSalary = basic + hra + da + allowances;

        gsTotalSalaryEl.textContent = formatCurrency(grossSalary);
        gsBreakdownListEl.innerHTML = `
            <li><span>Basic Salary</span><span>${formatCurrency(basic)}</span></li>
            <li><span>HRA</span><span>${formatCurrency(hra)}</span></li>
            <li><span>DA</span><span>${formatCurrency(da)}</span></li>
            <li><span>Other Allowances</span><span>${formatCurrency(allowances)}</span></li>
            <li class="total"><span>Gross Salary</span><span>${formatCurrency(grossSalary)}</span></li>
        `;
        grossSalaryResultsContainer.classList.remove('hidden');

        saveCalculation({type: 'Gross Salary', inputs: {basic}, results: {gross: grossSalary}});
    });
    
    // --- TDS CALCULATOR ---
    const tdsIncomeInput = document.getElementById('tds-income') as HTMLInputElement;
    const tdsSectionSelect = document.getElementById('tds-section') as HTMLSelectElement;
    const calculateTdsBtn = document.getElementById('calculate-tds-btn')!;
    const tdsResultsContainer = document.getElementById('tds-results')!;
    const tdsAmountEl = document.getElementById('tds-amount')!;

    calculateTdsBtn.addEventListener('click', () => {
        const income = parseFloat(tdsIncomeInput.value);
        const section = tdsSectionSelect.value;
        let tds = 0;

        if (section === '192') { // Salary
            // This is complex, so we do a simple estimation (same as income tax calc)
            const tax = calculateTax(income - 50000, [[1500000, 0.30], [1200000, 0.20], [900000, 0.15], [600000, 0.10], [300000, 0.05], [0, 0]]);
            tds = tax * 1.04; // with cess
        } else if (section === '194J') {
            tds = income * 0.10;
        } else if (section === '194I') {
            tds = income * 0.10;
        } else if (section === '194C') {
            tds = income * 0.01;
        }
        
        tdsAmountEl.textContent = formatCurrency(tds);
        tdsResultsContainer.classList.remove('hidden');
    });

    // --- ADVANCE TAX CALCULATOR ---
    const advTaxIncomeInput = document.getElementById('adv-tax-income') as HTMLInputElement;
    const advTaxDeductionsInput = document.getElementById('adv-tax-deductions') as HTMLInputElement;
    const advTaxRegimeSelect = document.getElementById('adv-tax-regime') as HTMLSelectElement;
    const calculateAdvTaxBtn = document.getElementById('calculate-adv-tax-btn')!;
    const advTaxResultsContainer = document.getElementById('adv-tax-results')!;
    const advTaxPayableEl = document.getElementById('adv-tax-payable')!;

    calculateAdvTaxBtn.addEventListener('click', () => {
        // Re-use income tax logic
        incomeTaxIncomeInput.value = advTaxIncomeInput.value;
        incomeTaxDeductionsInput.value = advTaxDeductionsInput.value;
        incomeTaxRegimeInput.value = advTaxRegimeSelect.value;
        calculateIncomeTaxBtn.click();
        
        advTaxPayableEl.textContent = incomeTaxPayableEl.textContent;
        advTaxResultsContainer.classList.remove('hidden');
    });

    // --- 8TH PAY COMMISSION CALCULATOR ---
    const pay8BasicInput = document.getElementById('pay8-basic') as HTMLInputElement;
    const pay8FitmentInput = document.getElementById('pay8-fitment') as HTMLInputElement;
    const calculatePay8Btn = document.getElementById('calculate-pay8-btn')!;
    const pay8ResultsContainer = document.getElementById('pay8-results')!;
    const pay8NewBasicEl = document.getElementById('pay8-new-basic')!;

    calculatePay8Btn.addEventListener('click', () => {
        const basic = parseFloat(pay8BasicInput.value);
        const fitment = parseFloat(pay8FitmentInput.value);
        const newBasic = basic * fitment;
        pay8NewBasicEl.textContent = formatCurrency(newBasic);
        pay8ResultsContainer.classList.remove('hidden');
    });

    // --- LEAVE ENCASHMENT CALCULATOR ---
    const leBasicInput = document.getElementById('le-basic') as HTMLInputElement;
    const leDaInput = document.getElementById('le-da') as HTMLInputElement;
    const leDaysInput = document.getElementById('le-days') as HTMLInputElement;
    const calculateLeBtn = document.getElementById('calculate-le-btn')!;
    const leResultsContainer = document.getElementById('le-results')!;
    const leAmountEl = document.getElementById('le-amount')!;

    calculateLeBtn.addEventListener('click', () => {
        const basic = parseFloat(leBasicInput.value);
        const da = parseFloat(leDaInput.value);
        const days = parseInt(leDaysInput.value);
        const dailySalary = (basic + da) / 30;
        const amount = dailySalary * days;
        leAmountEl.textContent = formatCurrency(amount);
        leResultsContainer.classList.remove('hidden');
    });

    // --- SPECIAL ALLOWANCES CALCULATOR ---
    const saCeaInput = document.getElementById('sa-cea') as HTMLInputElement;
    const saChildrenInput = document.getElementById('sa-children') as HTMLInputElement;
    const calculateSaBtn = document.getElementById('calculate-sa-btn')!;
    const saResultsContainer = document.getElementById('sa-results')!;
    const saExemptedEl = document.getElementById('sa-exempted')!;
    const saTaxableEl = document.getElementById('sa-taxable')!;

    calculateSaBtn.addEventListener('click', () => {
        const ceaReceived = parseFloat(saCeaInput.value);
        const children = parseInt(saChildrenInput.value);
        const exempted = Math.min(ceaReceived, children * 100 * 12); // ₹100/month/child up to 2
        const taxable = ceaReceived - exempted;
        saExemptedEl.textContent = formatCurrency(exempted);
        saTaxableEl.textContent = formatCurrency(taxable);
        saResultsContainer.classList.remove('hidden');
    });
    
    // --- BONUS CALCULATOR ---
    const bonusBasicInput = document.getElementById('bonus-basic') as HTMLInputElement;
    const bonusPercentInput = document.getElementById('bonus-percent') as HTMLInputElement;
    const calculateBonusBtn = document.getElementById('calculate-bonus-btn')!;
    const bonusResultsContainer = document.getElementById('bonus-results')!;
    const bonusAmountEl = document.getElementById('bonus-amount')!;

    calculateBonusBtn.addEventListener('click', () => {
        const basic = parseFloat(bonusBasicInput.value);
        const percent = parseFloat(bonusPercentInput.value) / 100;
        const amount = basic * percent;
        bonusAmountEl.textContent = formatCurrency(amount);
        bonusResultsContainer.classList.remove('hidden');
    });

    // --- SALARY SLIP GENERATOR ---
    const slipNameInput = document.getElementById('slip-name') as HTMLInputElement;
    const slipDesignationInput = document.getElementById('slip-designation') as HTMLInputElement;
    const slipMonthInput = document.getElementById('slip-month') as HTMLInputElement;
    const slipBasicInput = document.getElementById('slip-basic') as HTMLInputElement;
    const slipHraInput = document.getElementById('slip-hra') as HTMLInputElement;
    const slipAllowancesInput = document.getElementById('slip-allowances') as HTMLInputElement;
    const slipEpfInput = document.getElementById('slip-epf') as HTMLInputElement;
    const slipPtaxInput = document.getElementById('slip-ptax') as HTMLInputElement;
    const slipTdsInput = document.getElementById('slip-tds') as HTMLInputElement;
    const generateSlipBtn = document.getElementById('generate-slip-btn')!;
    const slipResultsContainer = document.getElementById('slip-results')!;

    generateSlipBtn.addEventListener('click', () => {
        // Populate header
        (document.getElementById('slip-res-name')!).textContent = slipNameInput.value;
        (document.getElementById('slip-res-designation')!).textContent = slipDesignationInput.value;
        (document.getElementById('slip-res-month')!).textContent = slipMonthInput.value;

        // Populate earnings
        const earnings = [
            { name: 'Basic', value: parseFloat(slipBasicInput.value) },
            { name: 'HRA', value: parseFloat(slipHraInput.value) },
            { name: 'Allowances', value: parseFloat(slipAllowancesInput.value) }
        ];
        const gross = earnings.reduce((acc, item) => acc + item.value, 0);
        (document.getElementById('slip-res-earnings')!).innerHTML = earnings.map(e => `<li><span>${e.name}</span><span>${formatCurrency(e.value)}</span></li>`).join('');

        // Populate deductions
        const deductions = [
            { name: 'EPF', value: parseFloat(slipEpfInput.value) },
            { name: 'Professional Tax', value: parseFloat(slipPtaxInput.value) },
            { name: 'TDS', value: parseFloat(slipTdsInput.value) }
        ];
        const totalDeductions = deductions.reduce((acc, item) => acc + item.value, 0);
        (document.getElementById('slip-res-deductions')!).innerHTML = deductions.map(d => `<li><span>${d.name}</span><span>${formatCurrency(d.value)}</span></li>`).join('');
        
        // Populate footer
        (document.getElementById('slip-res-gross')!).textContent = formatCurrency(gross);
        (document.getElementById('slip-res-total-deductions')!).textContent = formatCurrency(totalDeductions);
        (document.getElementById('slip-res-net')!).textContent = formatCurrency(gross - totalDeductions);

        slipResultsContainer.classList.remove('hidden');
    });

    document.getElementById('pdf-slip-btn')?.addEventListener('click', () => handlePdfDownload('salary-slip-content', 'salary-slip'));

    // --- PROFESSIONAL TAX CALCULATOR ---
    const ptaxSalaryInput = document.getElementById('ptax-salary') as HTMLInputElement;
    const calculatePtaxBtn = document.getElementById('calculate-ptax-btn')!;
    const ptaxResultsContainer = document.getElementById('ptax-results')!;
    const ptaxAmountEl = document.getElementById('ptax-amount')!;

    calculatePtaxBtn.addEventListener('click', () => {
        const salary = parseFloat(ptaxSalaryInput.value);
        let tax = 0;
        // Slabs for Maharashtra
        if (salary > 10000) {
            tax = 200;
        } else if (salary > 7500) {
            tax = 175;
        }
        ptaxAmountEl.textContent = `${formatCurrency(tax)} (Feb: ${formatCurrency(300)})`;
        ptaxResultsContainer.classList.remove('hidden');
    });
    

    // --- HISTORY MANAGEMENT ---
    const historyContent = document.getElementById('history-content')!;
    const clearHistoryBtn = document.getElementById('clear-history-btn')!;
    const HISTORY_KEY = 'fincal_history';
    let calculationsHistory = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');

    const saveCalculation = (calc: any) => {
        calc.id = Date.now();
        calculationsHistory.unshift(calc);
        if (calculationsHistory.length > 20) {
            calculationsHistory.pop();
        }
        localStorage.setItem(HISTORY_KEY, JSON.stringify(calculationsHistory));
        renderHistory();
    };

    const renderHistory = () => {
        if (calculationsHistory.length === 0) {
            historyContent.innerHTML = '<p class="empty-state">No calculations yet.</p>';
            clearHistoryBtn.classList.add('hidden');
            return;
        }
        
        clearHistoryBtn.classList.remove('hidden');
        historyContent.innerHTML = calculationsHistory.map((calc: any) => {
            let resultText = '';
            let detailsText = '';

            switch(calc.type) {
                case 'SIP (Monthly)':
                case 'SIP (Step-up)':
                    resultText = `Total Value: ${formatCurrency(calc.results.totalValue)}`;
                    detailsText = `Invested ${formatCurrency(calc.inputs.monthlyInvestment)}/month for ${calc.inputs.timePeriod} years`;
                    break;
                case 'Lumpsum':
                    resultText = `Total Value: ${formatCurrency(calc.results.totalValue)}`;
                    detailsText = `Invested ${formatCurrency(calc.inputs.investment)} for ${calc.inputs.timePeriod} years`;
                    break;
                case 'EMI':
                    resultText = `Monthly EMI: ${formatCurrency(calc.results.monthlyEmi)}`;
                    detailsText = `Loan of ${formatCurrency(calc.inputs.amount)} for ${calc.inputs.tenure} years`;
                    break;
                case 'RD':
                case 'FD':
                    resultText = `Maturity: ${formatCurrency(calc.results.totalValue)}`;
                    detailsText = `Invested for ${calc.inputs.years} years`;
                    break;
                case 'Tax Savings':
                    resultText = `Saved: ${formatCurrency(calc.results.totalValue)}`;
                    detailsText = `Based on 80C & 80D investments`;
                    break;
                case 'Net Salary':
                    resultText = `Net Salary: ${formatCurrency(calc.results.net)}`;
                    detailsText = `Gross: ${formatCurrency(calc.inputs.gross)}`;
                    break;
                 default:
                    resultText = `Result: ${formatCurrency(calc.results.totalValue || calc.results.amount || calc.results.tax || 0)}`;
                    detailsText = 'View details';
            }

            return `
                <div class="history-card">
                    <div class="history-header">
                        <h3>${calc.type}</h3>
                        <span>${resultText}</span>
                    </div>
                    <div class="history-body">
                        <span>${detailsText}</span>
                        <small>${new Date(calc.id).toLocaleString()}</small>
                    </div>
                </div>
            `;
        }).join('');
    };
    
    clearHistoryBtn.addEventListener('click', () => {
        if(confirm('Are you sure you want to clear all history?')) {
            calculationsHistory = [];
            localStorage.removeItem(HISTORY_KEY);
            renderHistory();
        }
    });

    // --- INITIALIZATION ---
    loadSettings();
    loadSipInputs();
    setupTooltips();
    renderHistory();
    convertCurrency(); // Initial run for currency converter
});