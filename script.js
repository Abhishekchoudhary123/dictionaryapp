document.addEventListener('DOMContentLoaded', () => {
    const wordInput = document.getElementById('wordInput');
    const searchBtn = document.getElementById('searchBtn');
    const resultContainer = document.getElementById('resultContainer');
    const loader = document.getElementById('loader');
    const resultContent = document.getElementById('resultContent');
    const wordDisplay = document.getElementById('wordDisplay');
    const meaningDisplay = document.getElementById('meaningDisplay');
    const errorMessage = document.getElementById('errorMessage');
    
    // History elements
    const historyContainer = document.getElementById('historyContainer');
    const historyList = document.getElementById('historyList');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');

    const searchWord = async () => {
        const word = wordInput.value.trim();
        
        if (!word) {
            showError("Please enter a word first.");
            return;
        }

        // Show loader and hide other elements
        showLoader();

        // 1. Offline & Cache Check
        const history = JSON.parse(localStorage.getItem('vocabHistory') || '[]');
        const cachedItem = history.find(item => item.originalWord.toLowerCase() === word.toLowerCase());
        
        if (cachedItem) {
            // Instant load from local storage
            showResult(cachedItem.displayTitle, cachedItem.hindiText);
            saveToHistory(word, cachedItem.displayTitle, cachedItem.hindiText);
            return;
        }

        // If offline and word not found in cache
        if (!navigator.onLine) {
            showError("You are offline. Only previously searched words are available.");
            return;
        }

        try {
            // Step 1: First, try to get the English dictionary meaning
            const dictResponse = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
            
            let englishMeaning = "";
            let isDefinition = false;

            if (dictResponse.ok) {
                const dictData = await dictResponse.json();
                try {
                    englishMeaning = dictData[0].meanings[0].definitions[0].definition;
                    isDefinition = true;
                } catch (e) {
                    console.log("Could not parse dictionary definition.");
                }
            }

            // If we didn't find a dictionary meaning, just use the word itself to translate as fallback
            const queryToTranslate = isDefinition ? englishMeaning : word;

            // Step 2: Translate to Hindi (translation API for meaning/word)
            const transResponse = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(queryToTranslate)}&langpair=en|hi`);
            
            if (!transResponse.ok) {
                throw new Error('Network response was not ok');
            }

            const transData = await transResponse.json();

            // The API returns translation in responseData.translatedText
            if (transData && transData.responseData && transData.responseData.translatedText) {
                let hindiText = transData.responseData.translatedText;
                
                // If the translation returns the exact english text, it might mean failure or rate limit
                if (hindiText.toLowerCase() === queryToTranslate.toLowerCase() && transData.responseStatus === 403) {
                     throw new Error('API limit reached or unable to translate.');
                }
                
                // Step 3: Try to translate just the word if we translated the meaning, to get a nice title
                let displayTitle = word;
                if (isDefinition) {
                    try {
                        const wordRes = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|hi`);
                        const wordData = await wordRes.json();
                        if (wordData && wordData.responseData && wordData.responseData.translatedText) {
                            const transW = wordData.responseData.translatedText;
                            if (transW.toLowerCase() !== word.toLowerCase()) {
                                displayTitle = `${word} (${transW})`;
                            }
                        }
                    } catch (e) {
                        console.log("Failed to translate the single word, skipping title translation.", e);
                    }
                }

                showResult(displayTitle, hindiText);
                saveToHistory(word, displayTitle, hindiText);
            } else {
                showError("Meaning not found for this word.");
            }
        } catch (error) {
            console.error('Error fetching meaning:', error);
            showError("An error occurred while fetching the meaning or translation API limit reached. Please try again later.");
        }
    };


    const showLoader = () => {
        resultContainer.classList.remove('hidden');
        loader.classList.remove('hidden');
        resultContent.classList.add('hidden');
        errorMessage.classList.add('hidden');
    };

    const showResult = (word, meaning) => {
        loader.classList.add('hidden');
        resultContent.classList.remove('hidden');
        errorMessage.classList.add('hidden');
        
        wordDisplay.textContent = word;
        meaningDisplay.textContent = meaning;
    };

    const showError = (msg) => {
        loader.classList.add('hidden');
        resultContent.classList.add('hidden');
        errorMessage.classList.remove('hidden');
        resultContainer.classList.remove('hidden');
        
        errorMessage.textContent = msg;
    };

    const saveToHistory = (originalWord, displayTitle, hindiText) => {
        let history = JSON.parse(localStorage.getItem('vocabHistory') || '[]');
        
        // Remove existing entry if it exists (so it moves to top)
        history = history.filter(item => item.originalWord.toLowerCase() !== originalWord.toLowerCase());
        
        // Add new entry
        history.unshift({
            originalWord,
            displayTitle,
            hindiText
        });
        
        // All searched words are now kept indefinitely!
        
        localStorage.setItem('vocabHistory', JSON.stringify(history));
        loadHistory();
    };

    const loadHistory = () => {
        const history = JSON.parse(localStorage.getItem('vocabHistory') || '[]');
        
        if (history.length === 0) {
            historyContainer.classList.add('hidden');
            return;
        }
        
        historyContainer.classList.remove('hidden');
        historyList.innerHTML = '';
        
        history.forEach(item => {
            const div = document.createElement('div');
            div.className = 'history-item';
            div.innerHTML = `
                <div class="hist-word">${item.displayTitle}</div>
                <div class="hist-meaning">${item.hindiText}</div>
            `;
            
            div.addEventListener('click', () => {
                wordInput.value = item.originalWord;
                // Keep history container visible to show we are searching an old word
                searchWord();
            });
            
            historyList.appendChild(div);
        });
    };

    // Event listeners
    searchBtn.addEventListener('click', searchWord);

    clearHistoryBtn.addEventListener('click', () => {
        localStorage.removeItem('vocabHistory');
        loadHistory();
    });

    wordInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            searchWord();
        }
    });

    // Add focus to input field automatically on load
    wordInput.focus();
    
    // Load history on startup
    loadHistory();
});
