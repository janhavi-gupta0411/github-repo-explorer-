const GITHUB_API_BASE = 'https://api.github.com';
const ITEMS_PER_PAGE = 100;

const LANGUAGE_COLORS = {
    'JavaScript': '#f1e05a',
    'TypeScript': '#3178c6',
    'Python': '#3572A5',
    'Java': '#b07219',
    'C++': '#f34b7d',
    'C': '#555555',
    'C#': '#239120',
    'PHP': '#4F5D95',
    'Ruby': '#701516',
    'Go': '#00ADD8',
    'Rust': '#dea584',
    'Swift': '#ffac45',
    'Kotlin': '#7F52FF',
    'HTML': '#e34c26',
    'CSS': '#1572B6',
    'Vue': '#4FC08D',
    'React': '#61DAFB',
    'Angular': '#DD0031',
    'Shell': '#89e051',
    'PowerShell': '#012456',
    'Dockerfile': '#384d54',
    'YAML': '#cb171e',
    'JSON': '#292929',
    'Markdown': '#083fa1',
    'default': '#858585'
};

const usernameInput = document.getElementById('usernameInput');
const searchBtn = document.getElementById('searchBtn');
const errorMessage = document.getElementById('errorMessage');
const errorText = document.getElementById('errorText');
const userProfile = document.getElementById('userProfile');
const repositoriesSection = document.getElementById('repositoriesSection');
const loadingRepos = document.getElementById('loadingRepos');
const repositoriesList = document.getElementById('repositoriesList');
const sortSelect = document.getElementById('sortSelect');

let userData = null;
let repositoriesData = [];
let languagesData = {};

searchBtn.addEventListener('click', handleSearch);
usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleSearch();
    }
});
usernameInput.addEventListener('input', () => {
    hideError();
});
sortSelect.addEventListener('change', () => {
    sortAndDisplayRepositories();
});

async function handleSearch() {
    const username = usernameInput.value.trim();
    
    if (!username) {
        showError('Please enter a GitHub username');
        return;
    }

    setLoadingState(true);
    hideError();
    hideResults();

    try {
        const [user, repositories] = await Promise.all([
            fetchUserData(username),
            fetchUserRepositories(username)
        ]);

        userData = user;
        repositoriesData = repositories;

        await calculateUserStats();
        
        displayUserProfile();
        displayRepositories();
        
        showResults();
        
    } catch (error) {
        console.error('Search error:', error);
        if (error.status === 404) {
            showError('User not found. Please check the username and try again.');
        } else if (error.status === 403) {
            showError('API rate limit exceeded. Please try again later.');
        } else {
            showError('An error occurred while fetching data. Please try again.');
        }
    } finally {
        setLoadingState(false);
    }
}

async function fetchUserData(username) {
    const response = await fetch(`${GITHUB_API_BASE}/users/${username}`);
    
    if (!response.ok) {
        throw { status: response.status, message: response.statusText };
    }
    
    return await response.json();
}

async function fetchUserRepositories(username) {
    const repositories = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
        const response = await fetch(
            `${GITHUB_API_BASE}/users/${username}/repos?per_page=${ITEMS_PER_PAGE}&page=${page}&sort=updated`
        );
        
        if (!response.ok) {
            throw { status: response.status, message: response.statusText };
        }
        
        const repos = await response.json();
        repositories.push(...repos);
        
        hasMore = repos.length === ITEMS_PER_PAGE;
        page++;
    }

    return repositories;
}

async function calculateUserStats() {
    const publicRepos = repositoriesData.filter(repo => !repo.private);
 
    const totalStars = publicRepos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
    userData.total_stars = totalStars;
 
    languagesData = {};
    
    for (const repo of publicRepos) {
        if (repo.language) {
            languagesData[repo.language] = (languagesData[repo.language] || 0) + 1;
        }
    }

    const sortedLanguages = Object.entries(languagesData)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10); 
    
    userData.top_languages = sortedLanguages;
}

function displayUserProfile() {
    document.getElementById('userAvatar').src = userData.avatar_url;
    document.getElementById('userName').textContent = userData.name || userData.login;
    document.getElementById('userBio').textContent = userData.bio || 'No bio available';
    document.getElementById('userGithubLink').href = userData.html_url;
    
    const websiteLink = document.getElementById('userWebsite');
    if (userData.blog) {
        websiteLink.href = userData.blog.startsWith('http') ? userData.blog : `https://${userData.blog}`;
        websiteLink.style.display = 'flex';
    } 
    else {
        websiteLink.style.display = 'none';
    }

    document.getElementById('totalRepos').textContent = formatNumber(userData.public_repos);
    document.getElementById('totalStars').textContent = formatNumber(userData.total_stars);
    document.getElementById('followers').textContent = formatNumber(userData.followers);
    document.getElementById('following').textContent = formatNumber(userData.following);

    displayTopLanguages();
}

function displayTopLanguages() {
    const languagesList = document.getElementById('languagesList');
    languagesList.innerHTML = '';
    
    if (userData.top_languages && userData.top_languages.length > 0) {
        userData.top_languages.forEach(([language, count]) => {
            const languageTag = document.createElement('div');
            languageTag.className = 'language-tag';
            languageTag.innerHTML = `
                <span class="language-dot" style="background-color: ${LANGUAGE_COLORS[language] || LANGUAGE_COLORS.default}"></span>
                ${language} (${count})
            `;
            languagesList.appendChild(languageTag);
        });
    } else {
        languagesList.innerHTML = '<p style="color: #666;">No language data available</p>';
    }
}

// Display repositories
function displayRepositories() {
    sortAndDisplayRepositories();
}

function sortAndDisplayRepositories() {
    const sortBy = sortSelect.value;
    const sortedRepos = [...repositoriesData].sort((a, b) => {
        switch (sortBy) {
            case 'stars':
                return b.stargazers_count - a.stargazers_count;
            case 'name':
                return a.name.localeCompare(b.name);
            case 'created':
                return new Date(b.created_at) - new Date(a.created_at);
            case 'updated':
            default:
                return new Date(b.updated_at) - new Date(a.updated_at);
        }
    });

    repositoriesList.innerHTML = '';
    
    if (sortedRepos.length === 0) {
        repositoriesList.innerHTML = '<p style="text-align: center; color: #666; grid-column: 1 / -1;">No public repositories found.</p>';
        return;
    }

    sortedRepos.forEach(repo => {
        const repoCard = createRepositoryCard(repo);
        repositoriesList.appendChild(repoCard);
    });
}

function createRepositoryCard(repo) {
    const card = document.createElement('div');
    card.className = 'repo-card fade-in';
    
    const languageInfo = repo.language ? `
        <div class="repo-language">
            <span class="language-dot" style="background-color: ${LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.default}"></span>
            ${repo.language}
        </div>
    ` : '';
    
    const description = repo.description ? 
        `<p class="repo-description">${escapeHtml(repo.description)}</p>` : 
        '<p class="repo-description" style="color: #999; font-style: italic;">No description available</p>';
    
    card.innerHTML = `
        <div class="repo-header">
            <a href="${repo.html_url}" target="_blank" rel="noopener noreferrer" class="repo-name">
                ${escapeHtml(repo.name)}
            </a>
            <span class="repo-visibility">${repo.private ? 'Private' : 'Public'}</span>
        </div>
        
        ${description}
        
        <div class="repo-meta">
            <div class="repo-stats">
                <div class="stat">
                    <i class="fas fa-star"></i>
                    <span>${formatNumber(repo.stargazers_count)}</span>
                </div>
                <div class="stat">
                    <i class="fas fa-code-branch"></i>
                    <span>${formatNumber(repo.forks_count)}</span>
                </div>
                ${repo.size > 0 ? `
                    <div class="stat">
                        <i class="fas fa-hdd"></i>
                        <span>${formatBytes(repo.size * 1024)}</span>
                    </div>
                ` : ''}
            </div>
            
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px;">
                ${languageInfo}
                <div class="repo-updated">
                    Updated ${formatDate(repo.updated_at)}
                </div>
            </div>
        </div>
    `;

    card.addEventListener('click', (e) => {
        if (e.target.tagName !== 'A') {
            window.open(repo.html_url, '_blank', 'noopener,noreferrer');
        }
    });
    
    return card;
}

function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) {
        return 'yesterday';
    } else if (diffDays < 7) {
        return `${diffDays} days ago`;
    } else if (diffDays < 30) {
        const weeks = Math.floor(diffDays / 7);
        return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
    } else if (diffDays < 365) {
        const months = Math.floor(diffDays / 30);
        return `${months} month${months > 1 ? 's' : ''} ago`;
    } else {
        const years = Math.floor(diffDays / 365);
        return `${years} year${years > 1 ? 's' : ''} ago`;
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function setLoadingState(loading) {
    const searchText = document.querySelector('.search-text');
    const loadingSpinner = document.querySelector('.loading-spinner');
    
    if (loading) {
        searchBtn.disabled = true;
        searchText.style.display = 'none';
        loadingSpinner.style.display = 'block';
        usernameInput.disabled = true;
    } else {
        searchBtn.disabled = false;
        searchText.style.display = 'block';
        loadingSpinner.style.display = 'none';
        usernameInput.disabled = false;
    }
}

function showError(message) {
    errorText.textContent = message;
    errorMessage.style.display = 'flex';
    errorMessage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideError() {
    errorMessage.style.display = 'none';
}

function showResults() {
    userProfile.style.display = 'block';
    repositoriesSection.style.display = 'block';
 
    setTimeout(() => {
        userProfile.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

function hideResults() {
    userProfile.style.display = 'none';
    repositoriesSection.style.display = 'none';
}

function init() {
    usernameInput.focus();

    usernameInput.placeholder = 'e.g., octocat, github, torvalds...';
 
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            usernameInput.focus();
            usernameInput.select();
        }
    });

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

let rateLimitWarned = false;

function checkRateLimit(response) {
    const remaining = response.headers.get('X-RateLimit-Remaining');
    const resetTime = response.headers.get('X-RateLimit-Reset');
    
    if (remaining && parseInt(remaining) < 10 && !rateLimitWarned) {
        rateLimitWarned = true;
        const resetDate = new Date(parseInt(resetTime) * 1000);
        console.warn(`GitHub API rate limit warning: ${remaining} requests remaining. Resets at ${resetDate.toLocaleTimeString()}`);
    }
}

async function fetchWithRetry(url, options = {}, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            checkRateLimit(response);
            
            if (!response.ok) {
                throw { status: response.status, message: response.statusText };
            }
            
            return response;
        } catch (error) {
            if (i === retries - 1) throw error;

            await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

const konamiCode = [38, 38, 40, 40, 37, 39, 37, 39, 66, 65];
let konamiIndex = 0;

document.addEventListener('keydown', (e) => {
    if (e.keyCode === konamiCode[konamiIndex]) {
        konamiIndex++;
        if (konamiIndex === konamiCode.length) {
            console.log('🎉 Konami Code activated! You are a true developer! 🎉');
            document.body.style.animation = 'rainbow 2s infinite';
            konamiIndex = 0;
            
            setTimeout(() => {
                document.body.style.animation = '';
            }, 5000);
        }
    } else {
        konamiIndex = 0;
    }
});

const style = document.createElement('style');
style.textContent = `
    @keyframes rainbow {
        0% { filter: hue-rotate(0deg); }
        100% { filter: hue-rotate(360deg); }
    }
`;
document.head.appendChild(style);
