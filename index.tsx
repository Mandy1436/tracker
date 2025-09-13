/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// --- TELEGRAM TYPE DEFINITIONS ---
declare global {
  interface Window {
    Telegram: any;
  }
}

// --- DOM ELEMENT SELECTION ---
const balanceEl = document.getElementById('balance') as HTMLElement;
const moneyPlusEl = document.getElementById('money-plus') as HTMLElement;
const moneyMinusEl = document.getElementById('money-minus') as HTMLElement;
const listEl = document.getElementById('list') as HTMLElement;
const formEl = document.getElementById('form') as HTMLFormElement;
const textInput = document.getElementById('text') as HTMLInputElement;
const amountInput = document.getElementById('amount') as HTMLInputElement;
const categorySelect = document.getElementById('category') as HTMLSelectElement;
const incomeBtn = document.getElementById('income-btn') as HTMLButtonElement;
const expenseBtn = document.getElementById('expense-btn') as HTMLButtonElement;
const formTitle = document.getElementById('form-title') as HTMLElement;

// Edit mode elements
const addBtnContainer = document.getElementById('add-btn-container') as HTMLElement;
const editBtnContainer = document.getElementById('edit-btn-container') as HTMLElement;
const updateBtn = document.getElementById('update-btn') as HTMLButtonElement;
const cancelEditBtn = document.getElementById('cancel-edit-btn') as HTMLButtonElement;

// Budget elements
const budgetInput = document.getElementById('budget-input') as HTMLInputElement;
const setBudgetBtn = document.getElementById('set-budget-btn') as HTMLButtonElement;
const budgetProgress = document.getElementById('budget-progress') as HTMLElement;
const budgetSummary = document.getElementById('budget-summary') as HTMLElement;

// Category Summary element
const categorySummaryEl = document.getElementById('category-summary') as HTMLElement;

// Theme and Telegram elements
const themeToggle = document.getElementById('theme-toggle') as HTMLInputElement;
const tgUsernameEl = document.getElementById('tg-username') as HTMLElement;

// Export elements
const exportJsonBtn = document.getElementById('export-json-btn') as HTMLButtonElement;
const exportCsvBtn = document.getElementById('export-csv-btn') as HTMLButtonElement;
const exportTxtBtn = document.getElementById('export-txt-btn') as HTMLButtonElement;


// --- TYPE DEFINITIONS ---
interface Transaction {
  id: number;
  text: string;
  amount: number;
  category: string;
}

// --- STATE MANAGEMENT ---
let transactions: Transaction[] = [];
let monthlyBudget: number = 0;
let editingId: number | null = null;
let currentTheme: 'light' | 'dark' = 'light';


// --- LOCAL STORAGE FUNCTIONS ---
function loadStateFromLocalStorage() {
  const storedTransactions = localStorage.getItem('transactions');
  const storedBudget = localStorage.getItem('monthlyBudget');
  const storedTheme = localStorage.getItem('theme') as 'light' | 'dark';

  transactions = storedTransactions ? JSON.parse(storedTransactions) : [];
  monthlyBudget = storedBudget ? JSON.parse(storedBudget) : 0;
  currentTheme = storedTheme || 'light';
}

function saveStateToLocalStorage() {
  localStorage.setItem('transactions', JSON.stringify(transactions));
  localStorage.setItem('monthlyBudget', JSON.stringify(monthlyBudget));
  localStorage.setItem('theme', currentTheme);
}

// --- TELEGRAM & THEME FUNCTIONS ---

// Trigger haptic feedback if in Telegram app
function triggerHaptic(type: 'success' | 'error' | 'warning' | 'light' | 'soft') {
    if (window.Telegram?.WebApp?.HapticFeedback) {
        if(type === 'light' || type === 'soft') {
            window.Telegram.WebApp.HapticFeedback.impactOccurred(type);
        } else {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred(type);
        }
    }
}

// Apply theme to the document
function applyTheme(theme: 'light' | 'dark') {
    document.body.dataset.theme = theme;
    themeToggle.checked = theme === 'dark';
    currentTheme = theme;
    if (!window.Telegram?.WebApp?.isExpanded) {
        saveStateToLocalStorage();
    }
}


// --- CORE LOGIC ---

// Generate random ID
function generateID(): number {
  return Math.floor(Math.random() * 100000000);
}

// Add transaction to DOM list
function addTransactionDOM(transaction: Transaction) {
  const sign = transaction.amount < 0 ? '-' : '+';
  const item = document.createElement('li');
  item.classList.add(transaction.amount < 0 ? 'minus' : 'plus');

  item.innerHTML = `
    <div>
      <span class="transaction-text">${transaction.text}</span>
      <span class="transaction-category">${transaction.category}</span>
    </div>
    <div class="transaction-details">
      <span>${sign}₹${Math.abs(transaction.amount).toFixed(2)}</span>
      <div class="action-buttons">
        <button class="action-btn edit-btn" onclick="editTransaction(${transaction.id})" aria-label="Edit transaction">
          <i class="fas fa-pencil-alt"></i>
        </button>
        <button class="action-btn delete-btn" onclick="removeTransaction(${transaction.id})" aria-label="Delete transaction">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    </div>
  `;
  listEl.appendChild(item);
}

// Update the balance, income, and expense
function updateValues() {
  const amounts = transactions.map(t => t.amount);
  const total = amounts.reduce((acc, item) => (acc += item), 0).toFixed(2);
  const income = amounts.filter(item => item > 0).reduce((acc, item) => (acc += item), 0).toFixed(2);
  const expense = (amounts.filter(item => item < 0).reduce((acc, item) => (acc += item), 0) * -1).toFixed(2);

  balanceEl.innerText = `₹${total}`;
  moneyPlusEl.innerText = `+₹${income}`;
  moneyMinusEl.innerText = `-₹${expense}`;
}

// Update budget progress bar and summary
function updateBudget() {
    const totalExpenses = transactions
        .filter(t => t.amount < 0)
        .reduce((acc, t) => acc + Math.abs(t.amount), 0);

    budgetInput.value = monthlyBudget > 0 ? String(monthlyBudget) : '';
    
    if (monthlyBudget > 0) {
        const percentage = Math.min((totalExpenses / monthlyBudget) * 100, 100);
        budgetProgress.style.width = `${percentage}%`;

        if (percentage > 90) {
            budgetProgress.style.backgroundColor = 'var(--color-red)';
        } else if (percentage > 70) {
            budgetProgress.style.backgroundColor = '#f39c12'; // Orange
        } else {
            budgetProgress.style.backgroundColor = 'var(--color-green)';
        }
        budgetSummary.textContent = `Spent: ₹${totalExpenses.toFixed(2)} of ₹${monthlyBudget.toFixed(2)}`;
    } else {
        budgetProgress.style.width = '0%';
        budgetSummary.textContent = 'No budget set.';
    }
}

// Update spending by category summary
function updateCategorySummary() {
    categorySummaryEl.innerHTML = '';
    const expenseByCategory = transactions
        .filter(t => t.amount < 0)
        .reduce((acc, t) => {
            acc[t.category] = (acc[t.category] || 0) + Math.abs(t.amount);
            return acc;
        }, {} as Record<string, number>);

    if (Object.keys(expenseByCategory).length === 0) {
        categorySummaryEl.innerHTML = '<p>No expenses recorded yet.</p>';
        return;
    }

    for (const category in expenseByCategory) {
        const item = document.createElement('div');
        item.classList.add('category-item');
        item.innerHTML = `<strong>${category}:</strong> ₹${expenseByCategory[category].toFixed(2)}`;
        categorySummaryEl.appendChild(item);
    }
}


// Add a new transaction
function handleAddTransaction(type: 'income' | 'expense') {
  if (!textInput.value.trim() || !amountInput.value.trim() || !categorySelect.value) {
    triggerHaptic('error');
    alert('Please fill in all fields: Description, Amount, and Category.');
    return;
  }
  
  const amountValue = +amountInput.value;
  if (amountValue <= 0) {
    triggerHaptic('error');
    alert('Please enter a positive amount');
    return;
  }

  const transaction: Transaction = {
    id: generateID(),
    text: textInput.value,
    amount: type === 'income' ? amountValue : -amountValue,
    category: categorySelect.value,
  };

  transactions.push(transaction);
  updateAndSave();
  resetForm();
  triggerHaptic('success');
}

// --- CRUD & UI MODE FUNCTIONS ---

function removeTransaction(id: number) {
  if (confirm('Are you sure you want to delete this transaction?')) {
    transactions = transactions.filter(t => t.id !== id);
    updateAndSave();
    triggerHaptic('success');
  }
}

function editTransaction(id: number) {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;

    editingId = id;
    textInput.value = transaction.text;
    amountInput.value = String(Math.abs(transaction.amount));
    categorySelect.value = transaction.category;
    
    // Switch to edit mode UI
    formTitle.textContent = 'Edit Transaction';
    addBtnContainer.classList.add('hidden');
    editBtnContainer.classList.remove('hidden');
    textInput.focus();
    triggerHaptic('light');
}

function handleUpdateTransaction() {
    if (!editingId) return;

    const transaction = transactions.find(t => t.id === editingId);
    if (!transaction) return;
    
    const amountValue = +amountInput.value;
     if (!textInput.value.trim() || !amountInput.value.trim() || !categorySelect.value || amountValue <= 0) {
        triggerHaptic('error');
        alert('Please ensure all fields are filled correctly with a positive amount.');
        return;
    }

    // Keep original sign (+/-) unless category implies a switch
    const isIncomeCategory = ['Salary', 'Freelance'].includes(categorySelect.value);
    const originalSign = Math.sign(transaction.amount);
    
    transaction.text = textInput.value;
    transaction.category = categorySelect.value;
    // If original was expense but new category is income, flip sign, and vice-versa
    if(originalSign < 0 && isIncomeCategory) {
        transaction.amount = amountValue;
    } else if (originalSign > 0 && !isIncomeCategory) {
        transaction.amount = -amountValue;
    } else {
        transaction.amount = amountValue * originalSign;
    }
    
    editingId = null;
    updateAndSave();
    resetForm();
    triggerHaptic('success');
}

function cancelEdit() {
    editingId = null;
    resetForm();
    triggerHaptic('light');
}

function resetForm() {
    formEl.reset();
    formTitle.textContent = 'Add new transaction';
    addBtnContainer.classList.remove('hidden');
    editBtnContainer.classList.add('hidden');
}

// --- DATA EXPORT FUNCTIONS ---
function downloadFile(content: string, fileName: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function exportAsJSON() {
    if(transactions.length === 0) {
        triggerHaptic('error');
        alert('No transactions to export.');
        return;
    }
    const dataStr = JSON.stringify(transactions, null, 2); // Pretty print
    downloadFile(dataStr, `transactions-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
    triggerHaptic('success');
}

function exportAsCSV() {
    if(transactions.length === 0) {
        triggerHaptic('error');
        alert('No transactions to export.');
        return;
    }
    const headers = 'ID,Description,Amount,Category';
    const rows = transactions.map(t =>
        `"${t.id}","${t.text.replace(/"/g, '""')}","${t.amount.toFixed(2)}","${t.category}"`
    );
    const csvContent = [headers, ...rows].join('\n');
    downloadFile(csvContent, `transactions-${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8;');
    triggerHaptic('success');
}

function exportAsTXT() {
    if(transactions.length === 0) {
        triggerHaptic('error');
        alert('No transactions to export.');
        return;
    }
    let txtContent = 'Expense Tracker Report\n';
    txtContent += `Generated on: ${new Date().toLocaleString()}\n`;
    txtContent += '============================\n\n';

    transactions.forEach(t => {
        txtContent += `ID: ${t.id}\n`;
        txtContent += `Description: ${t.text}\n`;
        txtContent += `Amount: ₹${t.amount.toFixed(2)}\n`;
        txtContent += `Category: ${t.category}\n`;
        txtContent += `----------------------------\n`;
    });
    downloadFile(txtContent, `transactions-${new Date().toISOString().split('T')[0]}.txt`, 'text/plain;charset=utf-8;');
    triggerHaptic('success');
}


// --- INITIALIZATION & EVENT LISTENERS ---

// A single function to update UI and save state
function updateAndSave() {
  listEl.innerHTML = '';
  transactions.forEach(addTransactionDOM);
  updateValues();
  updateBudget();
  updateCategorySummary();
  saveStateToLocalStorage();
}

function init() {
  loadStateFromLocalStorage();

  // Telegram Web App Integration
  if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.ready();
      
      // Sync theme with Telegram
      applyTheme(tg.colorScheme);
      tg.onEvent('themeChanged', () => applyTheme(tg.colorScheme));
      themeToggle.disabled = true; // Disable manual toggle

      // Personalize greeting
      if(tg.initDataUnsafe?.user?.first_name) {
          tgUsernameEl.textContent = tg.initDataUnsafe.user.first_name;
      }
      
      // Expand the app to fill the screen
      tg.expand();
  } else {
      applyTheme(currentTheme);
  }

  updateAndSave();
}

// Event Listeners
incomeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    handleAddTransaction('income');
});

expenseBtn.addEventListener('click', (e) => {
    e.preventDefault();
    handleAddTransaction('expense');
});

updateBtn.addEventListener('click', (e) => {
    e.preventDefault();
    handleUpdateTransaction();
});

cancelEditBtn.addEventListener('click', cancelEdit);

setBudgetBtn.addEventListener('click', () => {
    const budgetValue = parseFloat(budgetInput.value);
    monthlyBudget = isNaN(budgetValue) || budgetValue < 0 ? 0 : budgetValue;
    updateAndSave();
    triggerHaptic('success');
});

themeToggle.addEventListener('change', () => {
    applyTheme(themeToggle.checked ? 'dark' : 'light');
    triggerHaptic('light');
});

exportJsonBtn.addEventListener('click', exportAsJSON);
exportCsvBtn.addEventListener('click', exportAsCSV);
exportTxtBtn.addEventListener('click', exportAsTXT);


// Make functions accessible from inline HTML onclick attributes
(window as any).removeTransaction = removeTransaction;
(window as any).editTransaction = editTransaction;

// Initial load
init();
// FIX: Convert this file to a module to allow `declare global` to augment the `Window` type.
// This resolves TypeScript errors about `window.Telegram` being undefined.
export {};