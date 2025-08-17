 let githubToken = '';
        let contributionsCache = {};

        function toggleTheme() {
            console.log('Toggle theme called');
            const body = document.body;
            const currentTheme = localStorage.getItem('theme') || 'dark';
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

            console.log('Current theme:', currentTheme, 'New theme:', newTheme);

            if (newTheme === 'light') {
                body.classList.add('light-mode');
            } else {
                body.classList.remove('light-mode');
            }

            localStorage.setItem('theme', newTheme);
            console.log('Theme updated to:', newTheme);
        }

        function loadTheme() {
            const savedTheme = localStorage.getItem('theme') || 'dark';
            console.log('Loading theme:', savedTheme);
            if (savedTheme === 'light') {
                document.body.classList.add('light-mode');
            }
        }

        function setToken() {
            const tokenInput = document.getElementById('github-token');
            githubToken = tokenInput.value.trim();

            if (githubToken) {
                localStorage.setItem('github-token', githubToken);
                tokenInput.style.borderColor = '#28a745';

                // Hide token input and show reset button
                document.getElementById('token-input').classList.add('hidden');
                document.getElementById('reset-button').classList.add('visible');

                // Load data for currently selected year
                const checkedInput = document.querySelector('input[name="gallery-item"]:checked');
                if (checkedInput) {
                    const year = checkedInput.id.split('-')[1];
                    const actualYear = 2000 + parseInt(year);
                    loadContributionsForYear(actualYear);
                }
            } else {
                alert('Please enter a valid GitHub token');
            }
        }

        function resetToken() {
            console.log('Reset token called');
            githubToken = '';
            localStorage.removeItem('github-token');
            contributionsCache = {};

            // Show token input and hide reset button
            document.getElementById('token-input').classList.remove('hidden');
            document.getElementById('reset-button').classList.remove('visible');

            // Clear token input
            document.getElementById('github-token').value = '';
            document.getElementById('github-token').style.borderColor = '#333';

            // Reset all contribution displays
            const contentDivs = document.querySelectorAll('.contribution-content');
            contentDivs.forEach((div, index) => {
                const year = 2000 + index;
                if (year < 2008) {
                    div.innerHTML = '<p>GitHub wasn\'t founded yet (founded in 2008)</p>';
                } else if (year === 2000) {
                    div.innerHTML = '<p>Select a year to view GitHub contributions data</p>';
                } else {
                    div.innerHTML = '<p>Loading contributions data...</p>';
                }
            });
        }

        function loadStoredToken() {
            const stored = localStorage.getItem('github-token');
            if (stored) {
                githubToken = stored;
                document.getElementById('github-token').value = stored;
                document.getElementById('github-token').style.borderColor = '#28a745';

                // Hide token input and show reset button
                document.getElementById('token-input').classList.add('hidden');
                document.getElementById('reset-button').classList.add('visible');
            }
        }

        async function fetchGitHubContributions(year) {
            if (!githubToken) {
                throw new Error('GitHub token not set');
            }

            if (contributionsCache[year]) {
                return contributionsCache[year];
            }

            const query = `
                query {
                    viewer {
                        login
                        contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") {
                            totalCommitContributions
                            totalPullRequestContributions
                            totalPullRequestReviewContributions
                            totalIssueContributions
                            totalRepositoryContributions
                            commitContributionsByRepository(maxRepositories: 5) {
                                repository {
                                    nameWithOwner
                                }
                                contributions(first: 5) {
                                    nodes {
                                        occurredAt
                                        commitCount
                                    }
                                }
                            }
                            pullRequestContributionsByRepository(maxRepositories: 5) {
                                repository {
                                    nameWithOwner
                                }
                                contributions(first: 5) {
                                    nodes {
                                        pullRequest {
                                            title
                                            createdAt
                                            url
                                            merged
                                        }
                                    }
                                }
                            }
                            issueContributionsByRepository(maxRepositories: 5) {
                                repository {
                                    nameWithOwner
                                }
                                contributions(first: 5) {
                                    nodes {
                                        issue {
                                            title
                                            createdAt
                                            url
                                            closed
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            `;

            const response = await fetch('https://api.github.com/graphql', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${githubToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ query })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            if (data.errors) {
                throw new Error(data.errors[0].message);
            }

            contributionsCache[year] = data.data;
            return data.data;
        }

        function formatContributionsData(data, year) {
            const contributions = data.viewer.contributionsCollection;

            let html = `<div class="contribution-stats">
                <div class="stat-item">
                    <span class="stat-label">👤 User</span>
                    <span class="stat-value">${data.viewer.login}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">💻 Commits</span>
                    <span class="stat-value">${contributions.totalCommitContributions}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">🔀 Pull Requests</span>
                    <span class="stat-value">${contributions.totalPullRequestContributions}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">👁️ PR Reviews</span>
                    <span class="stat-value">${contributions.totalPullRequestReviewContributions}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">🐛 Issues</span>
                    <span class="stat-value">${contributions.totalIssueContributions}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">📚 Repositories</span>
                    <span class="stat-value">${contributions.totalRepositoryContributions}</span>
                </div>
            </div>`;

            if (contributions.commitContributionsByRepository.length > 0) {
                html += '<h3 style="margin: 20px 0 10px 0; font-size: 1.1em;">🏆 Top Repositories (Commits)</h3>';
                contributions.commitContributionsByRepository.forEach(repo => {
                    const totalCommits = repo.contributions.nodes.reduce((sum, contribution) => sum + contribution.commitCount, 0);
                    html += `
                        <div class="repository-item">
                            <div class="repo-name">${repo.repository.nameWithOwner}</div>
                            <div class="repo-contributions">${totalCommits} commits</div>
                        </div>
                    `;
                });
            }

            if (contributions.pullRequestContributionsByRepository.length > 0) {
                html += '<h3 style="margin: 20px 0 10px 0; font-size: 1.1em;">🔄 Recent Pull Requests</h3>';
                contributions.pullRequestContributionsByRepository.forEach(repo => {
                    repo.contributions.nodes.slice(0, 2).forEach(contribution => {
                        const pr = contribution.pullRequest;
                        const date = new Date(pr.createdAt).toLocaleDateString();
                        html += `
                            <div class="repository-item">
                                <div class="repo-name">${pr.title}</div>
                                <div class="repo-contributions">${repo.repository.nameWithOwner} • ${date} • ${pr.merged ? '✅ Merged' : '⏳ Open'}</div>
                            </div>
                        `;
                    });
                });
            }

            if (contributions.issueContributionsByRepository.length > 0) {
                html += '<h3 style="margin: 20px 0 10px 0; font-size: 1.1em;">🐛 Recent Issues</h3>';
                contributions.issueContributionsByRepository.forEach(repo => {
                    repo.contributions.nodes.slice(0, 2).forEach(contribution => {
                        const issue = contribution.issue;
                        const date = new Date(issue.createdAt).toLocaleDateString();
                        html += `
                            <div class="repository-item">
                                <div class="repo-name">${issue.title}</div>
                                <div class="repo-contributions">${repo.repository.nameWithOwner} • ${date} • ${issue.closed ? '✅ Closed' : '🔓 Open'}</div>
                            </div>
                        `;
                    });
                });
            }

            if (contributions.totalCommitContributions === 0 &&
                contributions.totalPullRequestContributions === 0 &&
                contributions.totalIssueContributions === 0) {
                html += '<div style="text-align: center; margin: 20px 0; opacity: 0.7;">📭 No contributions found for this year</div>';
            }

            return html;
        }

        async function loadContributionsForYear(year) {
            const yearIndex = year - 2000;
            const contentDiv = document.querySelector(`li:nth-child(${yearIndex + 1}) .contribution-content`);

            if (!contentDiv) return;

            if (year < 2008) {
                contentDiv.innerHTML = '<p>🚫 GitHub wasn\'t founded yet (founded in 2008)</p>';
                return;
            }

            if (!githubToken) {
                contentDiv.innerHTML = '<p class="error">⚠️ Please set your GitHub token first</p>';
                return;
            }

            contentDiv.innerHTML = '<p class="loading">🔄 Loading contributions data...</p>';

            try {
                const data = await fetchGitHubContributions(year);
                contentDiv.innerHTML = formatContributionsData(data, year);
            } catch (error) {
                console.error('Error fetching contributions:', error);
                contentDiv.innerHTML = `<p class="error">❌ Error: ${error.message}</p>`;
            }
        }

        function setupEventListeners() {
            console.log('Setting up event listeners');

            const radioButtons = document.querySelectorAll('input[name="gallery-item"]');
            radioButtons.forEach((radio, index) => {
                radio.addEventListener('change', function () {
                    if (this.checked) {
                        const year = 2000 + index;
                        loadContributionsForYear(year);
                    }
                });
            });

            // Add event listeners for buttons
            const setTokenBtn = document.getElementById('set-token-btn');
            const resetBtn = document.getElementById('reset-button');
            const themeBtn = document.getElementById('theme-toggle');

            if (setTokenBtn) {
                setTokenBtn.addEventListener('click', setToken);
                console.log('Set token button listener added');
            }

            if (resetBtn) {
                resetBtn.addEventListener('click', resetToken);
                console.log('Reset button listener added');
            }

            if (themeBtn) {
                themeBtn.addEventListener('click', function (e) {
                    e.preventDefault();
                    console.log('Theme button clicked');
                    toggleTheme();
                });
                console.log('Theme toggle event listener added');
            } else {
                console.log('Theme toggle button not found');
            }
        }

        // Initialize the app
        document.addEventListener('DOMContentLoaded', function () {
            console.log('DOM loaded, initializing app');
            loadTheme();
            loadStoredToken();
            setupEventListeners();

            // Load data for the initially selected year (2000)
            if (githubToken) {
                loadContributionsForYear(2000);
            }
        });

        // Allow Enter key to submit token
        document.addEventListener('keypress', function (e) {
            if (e.key === 'Enter' && e.target.id === 'github-token') {
                setToken();
            }
        });