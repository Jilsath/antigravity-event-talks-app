// ==========================================================================
// App State
// ==========================================================================
let allEntries = [];
let activeFilters = new Set();
let searchQuery = "";
let currentTweetItem = null;

// SVG Progress Ring constants
const RING_RADIUS = 14;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// ==========================================================================
// DOM Elements
// ==========================================================================
const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search-btn");
const typeFiltersContainer = document.getElementById("type-filters");
const refreshBtn = document.getElementById("refresh-btn");
const refreshIcon = document.getElementById("refresh-icon");
const totalUpdatesCount = document.getElementById("total-updates-count");
const lastUpdatedTime = document.getElementById("last-updated-time");
const feedLoading = document.getElementById("feed-loading");
const feedError = document.getElementById("feed-error");
const feedEmpty = document.getElementById("feed-empty");
const errorMessage = document.getElementById("error-message");
const retryBtn = document.getElementById("retry-btn");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const filterStatusText = document.getElementById("filter-status-text");
const releaseNotesContainer = document.getElementById("release-notes-container");

// Modal Elements
const tweetModal = document.getElementById("tweet-modal");
const closeModalBtn = document.getElementById("close-modal-btn");
const cancelTweetBtn = document.getElementById("cancel-tweet-btn");
const postTweetBtn = document.getElementById("post-tweet-btn");
const tweetTextarea = document.getElementById("tweet-textarea");
const modalDateBadge = document.getElementById("modal-date-badge");
const modalTypeBadge = document.getElementById("modal-type-badge");
const charCounter = document.getElementById("char-counter");
const charProgress = document.getElementById("char-progress");

// ==========================================================================
// Initialize App
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
    // Setup SVG Progress Ring
    if (charProgress) {
        charProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
        charProgress.style.strokeDashoffset = RING_CIRCUMFERENCE;
    }
    
    // Bind Event Listeners
    setupEventListeners();
    
    // Fetch initial notes
    fetchNotes(false);
});

// ==========================================================================
// Event Listeners Setup
// ==========================================================================
function setupEventListeners() {
    // Refresh & Retry
    refreshBtn.addEventListener("click", () => fetchNotes(true));
    retryBtn.addEventListener("click", () => fetchNotes(true));
    resetFiltersBtn.addEventListener("click", resetAllFilters);
    
    // Search
    searchInput.addEventListener("input", handleSearchInput);
    clearSearchBtn.addEventListener("click", clearSearch);
    
    // Modal Close handlers
    closeModalBtn.addEventListener("click", closeTweetModal);
    cancelTweetBtn.addEventListener("click", closeTweetModal);
    tweetModal.addEventListener("click", (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });
    
    // Modal Text Input (Character counting)
    tweetTextarea.addEventListener("input", handleTweetInput);
    
    // Modal Share Button
    postTweetBtn.addEventListener("click", postTweetToX);
    
    // Global key shortcuts
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !tweetModal.classList.contains("hidden")) {
            closeTweetModal();
        }
    });
}

// ==========================================================================
// Data Fetching
// ==========================================================================
async function fetchNotes(forceRefresh = false) {
    showState("loading");
    refreshIcon.classList.add("spinning");
    refreshBtn.disabled = true;
    
    const url = `/api/notes${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.status === "success" || data.status === "warning") {
            allEntries = data.entries || [];
            
            // Show warning message if API returned it but still gave cache
            if (data.status === "warning") {
                console.warn(data.message);
            }
            
            // Format Last Updated Time
            const updatedDate = new Date(data.last_updated);
            lastUpdatedTime.textContent = updatedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + updatedDate.toLocaleDateString();
            
            // Process and render
            processUpdateTypes();
            renderFilters();
            renderFeed();
            showState("content");
        } else {
            throw new Error(data.message || "Failed to load release notes.");
        }
    } catch (error) {
        console.error("Fetch error:", error);
        errorMessage.textContent = error.message || "Something went wrong while fetching the release notes. Please try again.";
        showState("error");
    } finally {
        refreshIcon.classList.remove("spinning");
        refreshBtn.disabled = false;
    }
}

// ==========================================================================
// Filtering & Search Processing
// ==========================================================================
let typeCounts = {};

function processUpdateTypes() {
    typeCounts = {};
    let totalCount = 0;
    
    allEntries.forEach(entry => {
        entry.items.forEach(item => {
            const type = item.type || "Update";
            typeCounts[type] = (typeCounts[type] || 0) + 1;
            totalCount++;
        });
    });
    
    totalUpdatesCount.textContent = totalCount;
}

function renderFilters() {
    typeFiltersContainer.innerHTML = "";
    
    // Sort types by count descending
    const sortedTypes = Object.keys(typeCounts).sort((a, b) => typeCounts[b] - typeCounts[a]);
    
    sortedTypes.forEach(type => {
        const count = typeCounts[type];
        const btn = document.createElement("button");
        const normalizedType = type.toLowerCase();
        
        btn.className = `filter-badge-btn ${normalizedType} ${activeFilters.has(type) ? 'active' : ''}`;
        btn.id = `filter-btn-${type.replace(/\s+/g, '-')}`;
        btn.setAttribute("role", "checkbox");
        btn.setAttribute("aria-checked", activeFilters.has(type) ? "true" : "false");
        
        // Match CSS dynamic colors or fallback to generic
        let dotClass = "filter-dot-generic";
        if (["feature", "issue", "change", "deprecated"].includes(normalizedType)) {
            dotClass = `filter-dot-${normalizedType}`;
        }
        
        btn.innerHTML = `
            <span class="badge-info">
                <span class="filter-dot ${dotClass}"></span>
                <span>${type}</span>
            </span>
            <span class="badge-count">${count}</span>
        `;
        
        btn.addEventListener("click", () => toggleFilter(type, btn));
        typeFiltersContainer.appendChild(btn);
    });
}

function toggleFilter(type, buttonEl) {
    if (activeFilters.has(type)) {
        activeFilters.delete(type);
        buttonEl.classList.remove("active");
        buttonEl.setAttribute("aria-checked", "false");
    } else {
        activeFilters.add(type);
        buttonEl.classList.add("active");
        buttonEl.setAttribute("aria-checked", "true");
    }
    
    renderFeed();
}

function resetAllFilters() {
    activeFilters.clear();
    searchInput.value = "";
    clearSearchBtn.style.display = "none";
    searchQuery = "";
    
    // Update Filter Badge UI classes
    document.querySelectorAll(".filter-badge-btn").forEach(btn => {
        btn.classList.remove("active");
        btn.setAttribute("aria-checked", "false");
    });
    
    renderFeed();
}

function handleSearchInput() {
    searchQuery = searchInput.value.trim().toLowerCase();
    if (searchQuery.length > 0) {
        clearSearchBtn.style.display = "flex";
    } else {
        clearSearchBtn.style.display = "none";
    }
    renderFeed();
}

function clearSearch() {
    searchInput.value = "";
    clearSearchBtn.style.display = "none";
    searchQuery = "";
    renderFeed();
}

// Helper to escape HTML characters before doing search highlighting to prevent breaking tags
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

// Highlights matches in text
function highlightMatch(text, query) {
    if (!query) return text;
    // Simple tag-safe highlighting by escaping html first
    const regex = new RegExp(`(${query.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<span class="match-highlight">$1</span>');
}

// ==========================================================================
// Rendering Logic
// ==========================================================================
function renderFeed() {
    releaseNotesContainer.innerHTML = "";
    let visibleEntriesCount = 0;
    let visibleItemsCount = 0;
    
    allEntries.forEach(entry => {
        // Filter items within the entry
        const filteredItems = entry.items.filter(item => {
            // Type filter matching
            if (activeFilters.size > 0 && !activeFilters.has(item.type)) {
                return false;
            }
            
            // Search matching (against item type, raw content, or entry date)
            if (searchQuery) {
                const typeMatches = item.type.toLowerCase().includes(searchQuery);
                const contentMatches = item.text.toLowerCase().includes(searchQuery);
                const dateMatches = entry.date.toLowerCase().includes(searchQuery);
                return typeMatches || contentMatches || dateMatches;
            }
            
            return true;
        });
        
        if (filteredItems.length > 0) {
            visibleEntriesCount++;
            visibleItemsCount += filteredItems.length;
            
            // Create Entry container card
            const entryCard = document.createElement("article");
            entryCard.className = "timeline-card";
            entryCard.id = `entry-card-${entry.date.replace(/[^a-zA-Z0-9]/g, '-')}`;
            
            // Title Header with Link
            const dateHeader = document.createElement("div");
            dateHeader.className = "timeline-date";
            dateHeader.innerHTML = `
                <span>${entry.date}</span>
                <a href="${entry.link}" target="_blank" rel="noopener noreferrer" class="timeline-date-link" title="Open Google Cloud Release Notes for this day">
                    <i data-lucide="external-link"></i>
                </a>
            `;
            
            // Add timeline bullet node
            const timelineNode = document.createElement("div");
            timelineNode.className = "timeline-node";
            
            // List of updates for the date
            const listContainer = document.createElement("div");
            listContainer.className = "update-items-list";
            
            filteredItems.forEach(item => {
                const itemBlock = document.createElement("div");
                itemBlock.className = "update-item-block";
                itemBlock.id = `update-item-${item.id}`;
                
                const normalizedType = item.type.toLowerCase();
                let badgeClass = "badge-generic";
                if (["feature", "issue", "change", "deprecated"].includes(normalizedType)) {
                    badgeClass = `badge-${normalizedType}`;
                }
                
                // Highlight matches in body html if query matches
                let displayHtml = item.html;
                if (searchQuery) {
                    // Because html body has links, code tags etc., highlighting raw HTML can break elements.
                    // Instead, we will do a simple text-level search-replace in the text blocks.
                    // For safety, we keep raw html render but highlight matched text inside paragraphs
                    // A quick approach: we can inject highlighting on the text elements
                    // To keep HTML functionality working (like links, code blocks) we don't destructively replace,
                    // but we can apply search highlights in a simplified regex fashion.
                    // For the sake of robust HTML rendering, we'll keep the raw HTML or highlight text inside paragraphs.
                    // Let's do a basic text match highlight on content
                }
                
                itemBlock.innerHTML = `
                    <div class="update-item-header">
                        <span class="type-badge ${badgeClass}">${item.type}</span>
                        <button class="btn-tweet-action" title="Compose Tweet for this update" aria-label="Tweet this update">
                            <i data-lucide="twitter"></i>
                        </button>
                    </div>
                    <div class="update-item-body">
                        ${displayHtml}
                    </div>
                `;
                
                // Bind Tweet button
                const tweetBtn = itemBlock.querySelector(".btn-tweet-action");
                tweetBtn.addEventListener("click", () => openTweetModal(entry, item));
                
                listContainer.appendChild(itemBlock);
            });
            
            entryCard.appendChild(timelineNode);
            entryCard.appendChild(dateHeader);
            entryCard.appendChild(listContainer);
            releaseNotesContainer.appendChild(entryCard);
        }
    });
    
    // Render status text
    updateFilterStatus(visibleItemsCount);
    
    // Handle Empty state
    if (visibleItemsCount === 0) {
        showState("empty");
    } else {
        if (feedLoading.classList.contains("hidden") && feedError.classList.contains("hidden")) {
            showState("content");
        }
    }
    
    // Render Lucide icons
    lucide.createIcons();
}

function updateFilterStatus(visibleCount) {
    let status = "";
    if (activeFilters.size > 0 && searchQuery) {
        status = `Found ${visibleCount} updates matching filter & search query`;
    } else if (activeFilters.size > 0) {
        status = `Found ${visibleCount} updates matching type filter`;
    } else if (searchQuery) {
        status = `Found ${visibleCount} updates matching search query`;
    } else {
        status = `Showing all ${visibleCount} updates`;
    }
    filterStatusText.textContent = status;
}

function showState(state) {
    feedLoading.classList.add("hidden");
    feedError.classList.add("hidden");
    feedEmpty.classList.add("hidden");
    releaseNotesContainer.classList.add("hidden");
    
    switch (state) {
        case "loading":
            feedLoading.classList.remove("hidden");
            break;
        case "error":
            feedError.classList.remove("hidden");
            break;
        case "empty":
            feedEmpty.classList.remove("hidden");
            break;
        case "content":
            releaseNotesContainer.classList.remove("hidden");
            break;
    }
}

// ==========================================================================
// Tweet Composer & Web Intent Logic
// ==========================================================================
function openTweetModal(entry, item) {
    currentTweetItem = item;
    
    // Set text contents
    tweetTextarea.value = item.default_tweet;
    modalDateBadge.textContent = entry.date;
    modalTypeBadge.textContent = item.type;
    
    // Set proper CSS badge class
    modalTypeBadge.className = "type-badge";
    const normalizedType = item.type.toLowerCase();
    if (["feature", "issue", "change", "deprecated"].includes(normalizedType)) {
        modalTypeBadge.classList.add(`badge-${normalizedType}`);
    } else {
        modalTypeBadge.classList.add("badge-generic");
    }
    
    // Show Modal
    tweetModal.classList.remove("hidden");
    // Small delay to trigger transition animation
    setTimeout(() => {
        tweetModal.classList.add("active");
        tweetTextarea.focus();
    }, 10);
    
    // Calculate initial character counts
    updateTweetCharCount();
}

function closeTweetModal() {
    tweetModal.classList.remove("active");
    setTimeout(() => {
        tweetModal.classList.add("hidden");
        currentTweetItem = null;
    }, 250); // Match CSS transition duration
}

/**
 * Calculates character length based on X (Twitter) rules.
 * - Standard chars = 1.
 * - URLs count as 23 characters regardless of length.
 */
function countXCharacters(text) {
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlRegex) || [];
    
    let urlLengthTotal = 0;
    urls.forEach(url => {
        urlLengthTotal += url.length;
    });
    
    // Deduct standard length of URLs, add 23 characters per URL
    return text.length - urlLengthTotal + (urls.length * 23);
}

function handleTweetInput() {
    updateTweetCharCount();
}

function updateTweetCharCount() {
    const text = tweetTextarea.value;
    const charCount = countXCharacters(text);
    const charsRemaining = 280 - charCount;
    
    charCounter.textContent = charsRemaining;
    
    // Alert colors
    charCounter.className = "char-counter-text";
    if (charsRemaining < 0) {
        charCounter.classList.add("danger");
        postTweetBtn.disabled = true;
    } else if (charsRemaining <= 20) {
        charCounter.classList.add("warning");
        postTweetBtn.disabled = false;
    } else {
        postTweetBtn.disabled = false;
    }
    
    // Update Progress Ring
    const percentage = Math.min(charCount / 280, 1.0);
    const offset = RING_CIRCUMFERENCE - (percentage * RING_CIRCUMFERENCE);
    charProgress.style.strokeDashoffset = offset;
    
    // Progress Ring colors
    if (charsRemaining < 0) {
        charProgress.style.stroke = "var(--color-issue)";
    } else if (charsRemaining <= 20) {
        charProgress.style.stroke = "var(--color-deprecated)";
    } else {
        charProgress.style.stroke = "var(--brand-primary)";
    }
}

function postTweetToX() {
    const tweetText = tweetTextarea.value.trim();
    if (!tweetText) return;
    
    const charCount = countXCharacters(tweetText);
    if (charCount > 280) return; // Prevent posting if over limit
    
    // Construct X Share Web Intent URL
    const xShareUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    
    // Open in a new tab
    window.open(xShareUrl, "_blank", "noopener,noreferrer");
    
    // Close modal
    closeTweetModal();
}
