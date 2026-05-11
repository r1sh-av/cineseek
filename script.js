const TMDB_API_KEY = '6f4f0a94f946c2c7afd7bbb9ebfa95ae'; 

        const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
        const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';
        const BACKDROP_BASE_URL = 'https://image.tmdb.org/t/p/original';

        class CineSeekApp {
            constructor() {
                this.apiKey = TMDB_API_KEY;
                this.watchlist = JSON.parse(localStorage.getItem('cineseek_watchlist')) || [];
                this.currentMovies = [];
                this.currentPage = 1;
                this.totalPages = 1;
                this.currentType = 'trending';
                this.currentQuery = '';
                this.isSearching = false;
                this.selectedGenres = [];
                this.currentActorName = '';
                
                this.init();
            }

            init() {
                // Initialize elements
                this.grid = document.getElementById('moviesGrid');
                this.loader = document.getElementById('mainLoader');
                this.searchInput = document.getElementById('searchInput');
                this.watchlistCountEl = document.getElementById('watchlistCount');
                
                // Event Listeners
                this.searchInput.addEventListener('input', this.debounce(() => this.handleSearch(), 500));
                
                // Close genre dropdown when clicking outside
                document.addEventListener('click', (e) => {
                    const dropdown = document.getElementById('genreDropdown');
                    const btn = document.getElementById('genreFilterBtn');
                    if (dropdown && !dropdown.classList.contains('hidden')) {
                        if (!dropdown.contains(e.target) && !btn.contains(e.target)) {
                            dropdown.classList.add('hidden');
                        }
                    }
                });
                
                // Update Watchlist Count
                this.updateWatchlistCount();

                // Check for API Key presence
                if (!this.apiKey || this.apiKey === 'YOUR_API_KEY_HERE') {
                    console.error("CineSeek: No API Key provided. Please edit the code to include your TMDB key.");
                    this.grid.innerHTML = `
                        <div class="col-span-full py-20 text-center">
                            <i class="fas fa-exclamation-triangle text-4xl text-yellow-500 mb-4"></i>
                            <h3 class="text-xl font-bold">API Key Missing</h3>
                            <p class="text-slate-400 mt-2">Please edit the source code and add your TMDB API Key to the <code>TMDB_API_KEY</code> constant.</p>
                        </div>
                    `;
                    this.showLoader(false);
                    return;
                }

                this.fetchGenres();
                this.fetchMovies('trending');
                this.fetchHeroMovie();
            }

            async fetchGenres() {
                try {
                    const response = await fetch(`${TMDB_BASE_URL}/genre/movie/list?api_key=${this.apiKey}`);
                    const data = await response.json();
                    const container = document.getElementById('genreCheckboxes');
                    container.innerHTML = '';
                    
                    data.genres.forEach(genre => {
                        const label = document.createElement('label');
                        label.className = 'flex items-center gap-2 cursor-pointer group';
                        label.innerHTML = `
                            <div class="relative flex items-center justify-center">
                                <input type="checkbox" value="${genre.id}" class="genre-cb peer appearance-none w-4 h-4 border border-slate-500 rounded bg-slate-900 checked:bg-blue-600 checked:border-blue-600 transition-all cursor-pointer">
                                <i class="fas fa-check absolute text-[10px] text-white opacity-0 peer-checked:opacity-100 pointer-events-none"></i>
                            </div>
                            <span class="text-sm text-slate-300 group-hover:text-white transition-colors select-none">${genre.name}</span>
                        `;
                        container.appendChild(label);
                    });
                } catch (e) {
                    console.error("Genre fetch error", e);
                }
            }

            toggleGenreDropdown() {
                document.getElementById('genreDropdown').classList.toggle('hidden');
            }

            clearGenres() {
                document.querySelectorAll('.genre-cb').forEach(cb => cb.checked = false);
                this.selectedGenres = [];
                document.getElementById('genreBtnText').innerText = 'All Genres';
                this.handleSearch(); 
            }

            applyGenreFilter() {
                this.selectedGenres = Array.from(document.querySelectorAll('.genre-cb:checked')).map(cb => cb.value);
                const btnText = document.getElementById('genreBtnText');
                
                if (this.selectedGenres.length === 0) {
                    btnText.innerText = 'All Genres';
                } else if (this.selectedGenres.length === 1) {
                    btnText.innerText = '1 Genre Selected';
                } else {
                    btnText.innerText = `${this.selectedGenres.length} Genres Selected`;
                }

                document.getElementById('genreDropdown').classList.add('hidden');
                
                const query = this.searchInput.value.trim();
                if (query) {
                    this.fetchMovies('search', query);
                } else {
                    this.fetchMovies(this.selectedGenres.length > 0 ? 'discover' : 'trending');
                }
            }

            async fetchMovies(type, query = '', page = 1) {
                if (!this.apiKey || this.apiKey === 'YOUR_API_KEY_HERE') return;
                
                this.showLoader(true);
                this.isSearching = !!query || type === 'search';
                
                this.currentType = type;
                this.currentQuery = query;
                this.currentPage = page;
                
                if (page === 1) {
                    // Update Title
                    const titles = {
                        'trending': 'Trending Movies',
                        'popular': 'Popular Picks',
                        'top_rated': 'Top Rated Masterpieces',
                        'watchlist': 'My Watchlist',
                        'discover': 'Discovered Movies'
                    };
                    
                    let titleText = titles[type] || 'Movies';
                    if (type === 'search') titleText = `Results for "${query}"`;
                    if (type === 'actor') titleText = `Movies starring ${this.currentActorName}`;
                    if (type === 'discover' && this.selectedGenres.length > 0) {
                        titleText = `Filtered Movies`;
                    }
                    if (type === 'search' && this.selectedGenres.length > 0) {
                        titleText = `Results for "${query}" + Filters`;
                    }
                    document.getElementById('sectionTitle').innerText = titleText;

                    // Update Button Active States
                    document.querySelectorAll('.filter-btn').forEach(btn => {
                        btn.classList.remove('bg-blue-600', 'text-white');
                        btn.classList.add('bg-slate-800', 'text-slate-300');
                        if (type !== 'discover' && type !== 'search' && type !== 'actor' && btn.innerText.toLowerCase().includes(type.replace('_', ' '))) {
                            btn.classList.replace('bg-slate-800', 'bg-blue-600');
                            btn.classList.replace('text-slate-300', 'text-white');
                        }
                    });
                }

                try {
                    let endpoint = `${TMDB_BASE_URL}/trending/movie/week?api_key=${this.apiKey}&page=${page}`;
                    let isCombinedSearch = false;
                    
                    if (type === 'popular') endpoint = `${TMDB_BASE_URL}/movie/popular?api_key=${this.apiKey}&page=${page}`;
                    if (type === 'top_rated') endpoint = `${TMDB_BASE_URL}/movie/top_rated?api_key=${this.apiKey}&page=${page}`;
                    if (type === 'actor') endpoint = `${TMDB_BASE_URL}/discover/movie?api_key=${this.apiKey}&with_cast=${query}&page=${page}`;
                    if (type === 'discover') {
                        const genreQuery = this.selectedGenres.join(',');
                        endpoint = `${TMDB_BASE_URL}/discover/movie?api_key=${this.apiKey}&with_genres=${genreQuery}&page=${page}`;
                    }
                    if (type === 'search') {
                        isCombinedSearch = true;
                    }
                    
                    if (type === 'watchlist') {
                        this.renderMovies(this.watchlist, true);
                        document.getElementById('loadMoreContainer').classList.add('hidden');
                        this.showLoader(false);
                        return;
                    }

                    let rawMovies = [];

                    if (isCombinedSearch) {
                        // Parallel fetch to search both movies AND actors
                        const [movieRes, personRes] = await Promise.all([
                            fetch(`${TMDB_BASE_URL}/search/movie?api_key=${this.apiKey}&query=${encodeURIComponent(query)}&page=${page}`),
                            fetch(`${TMDB_BASE_URL}/search/person?api_key=${this.apiKey}&query=${encodeURIComponent(query)}&page=${page}`)
                        ]);
                        
                        const movieData = await movieRes.json();
                        const personData = await personRes.json();

                        this.totalPages = Math.max(movieData.total_pages || 1, personData.total_pages || 1);
                        
                        let combined = [...(movieData.results || [])];
                        
                        // Extract movies from found persons (actors/directors)
                        if (personData.results) {
                            personData.results.forEach(person => {
                                if (person.known_for) {
                                    person.known_for.forEach(item => {
                                        if (item.media_type === 'movie' && !combined.find(m => m.id === item.id)) {
                                            combined.push(item);
                                        }
                                    });
                                }
                            });
                        }
                        
                        // Apply active genre filters on combined search results
                        if (this.selectedGenres.length > 0) {
                            rawMovies = combined.filter(m => {
                                if (!m.genre_ids) return false;
                                return this.selectedGenres.every(gId => m.genre_ids.includes(parseInt(gId)));
                            });
                        } else {
                            rawMovies = combined;
                        }

                    } else {
                        // Standard fetch (trending, popular, discover without text search)
                        const response = await fetch(endpoint);
                        const data = await response.json();
                        this.totalPages = data.total_pages || 1;
                        rawMovies = data.results || [];
                    }
                    
                    if (page === 1) {
                        this.currentMovies = rawMovies;
                        this.renderMovies(this.currentMovies, true);
                    } else {
                        this.currentMovies = [...this.currentMovies, ...rawMovies];
                        this.renderMovies(rawMovies, false); 
                    }
                    
                    const loadMoreContainer = document.getElementById('loadMoreContainer');
                    if (this.currentPage < this.totalPages) {
                        loadMoreContainer.classList.remove('hidden');
                    } else {
                        loadMoreContainer.classList.add('hidden');
                    }
                } catch (error) {
                    console.error("API Error:", error);
                    this.showNotification("Network error occurred.");
                } finally {
                    this.showLoader(false);
                }
            }
            
            loadMore() {
                if (this.currentPage < this.totalPages) {
                    this.fetchMovies(this.currentType, this.currentQuery, this.currentPage + 1);
                }
            }

            async fetchHeroMovie() {
                try {
                    const response = await fetch(`${TMDB_BASE_URL}/movie/now_playing?api_key=${this.apiKey}`);
                    const data = await response.json();
                    const movie = data.results[0];
                    
                    if (movie) {
                        const hero = document.getElementById('heroSection');
                        hero.classList.remove('hidden');
                        document.getElementById('heroImage').src = BACKDROP_BASE_URL + movie.backdrop_path;
                        document.getElementById('heroTitle').innerText = movie.title;
                        document.getElementById('heroDesc').innerText = movie.overview;
                        document.getElementById('heroDetailsBtn').onclick = () => this.openModal(movie.id);
                    }
                } catch (e) {
                    console.error("Hero fetch error", e);
                }
            }

            renderMovies(movies, clearGrid = true) {
                if (clearGrid) {
                    this.grid.innerHTML = '';
                    if (movies.length === 0) {
                        this.grid.innerHTML = '<div class="col-span-full py-20 text-center text-slate-500">No movies found. Try a different search.</div>';
                        return;
                    }
                }

                movies.forEach(movie => {
                    if (!movie.poster_path) return;
                    
                    const card = document.createElement('div');
                    card.className = 'movie-card group relative bg-slate-800 rounded-2xl overflow-hidden cursor-pointer transition-transform duration-300 hover:-translate-y-2 shadow-lg';
                    card.onclick = () => this.openModal(movie.id);
                    
                    card.innerHTML = `
                        <div class="aspect-[2/3] relative">
                            <img 
                                src="${IMAGE_BASE_URL + movie.poster_path}" 
                                alt="${movie.title}" 
                                class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                onerror="this.src='https://placehold.co/500x750/1e293b/475569?text=No+Image'"
                            >
                            <div class="movie-overlay absolute inset-0 bg-black/60 opacity-0 transition-opacity flex flex-col justify-end p-4">
                                <div class="flex items-center gap-1 text-yellow-400 text-xs font-bold mb-1">
                                    <i class="fas fa-star"></i> ${movie.vote_average.toFixed(1)}
                                </div>
                                <h4 class="text-sm font-bold leading-tight">${movie.title}</h4>
                            </div>
                        </div>
                        <div class="p-3">
                            <h4 class="text-xs font-bold truncate">${movie.title}</h4>
                            <p class="text-[10px] text-slate-500">${movie.release_date ? movie.release_date.split('-')[0] : 'N/A'}</p>
                        </div>
                    `;
                    this.grid.appendChild(card);
                });
            }

            async openModal(movieId) {
                const modal = document.getElementById('movieModal');
                
                try {
                    // Fetch details, recommendations, and credits in one call
                    const response = await fetch(`${TMDB_BASE_URL}/movie/${movieId}?api_key=${this.apiKey}&append_to_response=recommendations,credits`);
                    const movie = await response.json();

                    document.getElementById('modalPoster').src = movie.poster_path ? IMAGE_BASE_URL + movie.poster_path : 'https://placehold.co/500x750/1e293b/475569?text=No+Image';
                    document.getElementById('modalTitle').innerText = movie.title;
                    document.getElementById('modalRating').innerText = `⭐ ${movie.vote_average.toFixed(1)}`;
                    document.getElementById('modalYear').innerText = `${movie.release_date ? movie.release_date.split('-')[0] : ''} • ${movie.runtime} min`;
                    document.getElementById('modalOverview').innerText = movie.overview;
                    
                    const genresEl = document.getElementById('modalGenres');
                    genresEl.innerHTML = movie.genres.map(g => `<span class="px-2 py-1 bg-slate-800 border border-slate-700 rounded-md text-[10px] font-medium text-slate-300">${g.name}</span>`).join('');

                    // Render Cast
                    const castContainer = document.getElementById('modalCast');
                    castContainer.innerHTML = '';
                    if (movie.credits && movie.credits.cast && movie.credits.cast.length > 0) {
                        movie.credits.cast.slice(0, 10).forEach(actor => {
                            const imgUrl = actor.profile_path ? IMAGE_BASE_URL + actor.profile_path : 'https://placehold.co/150x225/1e293b/475569?text=No+Image';
                            const actorEl = document.createElement('div');
                            actorEl.className = 'flex-shrink-0 w-24 text-center group cursor-pointer';
                            actorEl.onclick = () => {
                                this.closeModal();
                                this.currentActorName = actor.name;
                                this.fetchMovies('actor', actor.id);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            };
                            actorEl.innerHTML = `
                                <img src="${imgUrl}" alt="${actor.name}" class="w-16 h-16 rounded-full object-cover mx-auto mb-2 border-2 border-slate-700 group-hover:border-blue-500 transition-colors shadow-lg">
                                <p class="text-xs font-bold text-slate-200 truncate group-hover:text-blue-400 transition-colors" title="${actor.name}">${actor.name}</p>
                                <p class="text-[10px] text-slate-500 truncate" title="${actor.character}">${actor.character}</p>
                            `;
                            castContainer.appendChild(actorEl);
                        });
                    } else {
                        castContainer.innerHTML = '<p class="text-[10px] text-slate-500">Cast information not available.</p>';
                    }

                    const watchlistBtn = document.getElementById('modalWatchlistBtn');
                    const isInWatchlist = this.watchlist.some(m => m.id === movie.id);
                    watchlistBtn.innerHTML = isInWatchlist ? '<i class="fas fa-check"></i> In Watchlist' : '<i class="fas fa-plus"></i> Add to Watchlist';
                    watchlistBtn.className = isInWatchlist 
                        ? "flex-1 bg-slate-800 text-slate-300 px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all border border-slate-700"
                        : "flex-1 bg-blue-600 text-white px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 transition-all";
                    
                    watchlistBtn.onclick = () => this.toggleMovieInWatchlist(movie);

                    document.getElementById('modalShareBtn').onclick = () => {
                        const dummy = document.createElement('input');
                        document.body.appendChild(dummy);
                        dummy.value = `Checkout this movie: ${movie.title} - ${window.location.href}`;
                        dummy.select();
                        document.execCommand('copy');
                        document.body.removeChild(dummy);
                        this.showNotification("Link copied to clipboard!");
                    };

                    const recsList = document.getElementById('recommendationsList');
                    recsList.innerHTML = '';
                    const recs = movie.recommendations;
                    if (recs && recs.results && recs.results.length > 0) {
                        recs.results.slice(0, 6).forEach(rec => {
                            const item = document.createElement('div');
                            item.className = 'cursor-pointer hover:opacity-75 transition-opacity';
                            item.onclick = (e) => {
                                e.stopPropagation();
                                this.openModal(rec.id);
                            };
                            item.innerHTML = `
                                <img src="${IMAGE_BASE_URL + rec.poster_path}" class="w-full aspect-[2/3] object-cover rounded-lg shadow-md mb-1" onerror="this.src='https://placehold.co/100x150/1e293b/475569?text=N/A'">
                                <p class="text-[9px] font-bold truncate">${rec.title}</p>
                            `;
                            recsList.appendChild(item);
                        });
                    } else {
                        recsList.innerHTML = '<p class="col-span-full text-[10px] text-slate-500">No recommendations found.</p>';
                    }

                    modal.classList.remove('opacity-0', 'pointer-events-none');
                    document.body.style.overflow = 'hidden';

                } catch (e) {
                    console.error("Modal open error", e);
                    this.showNotification("Error loading movie details.");
                }
            }

            closeModal() {
                const modal = document.getElementById('movieModal');
                modal.classList.add('opacity-0', 'pointer-events-none');
                document.body.style.overflow = 'auto';
            }

            toggleMovieInWatchlist(movie) {
                const index = this.watchlist.findIndex(m => m.id === movie.id);
                if (index > -1) {
                    this.watchlist.splice(index, 1);
                    this.showNotification("Removed from watchlist");
                } else {
                    this.watchlist.push({
                        id: movie.id,
                        title: movie.title,
                        poster_path: movie.poster_path,
                        vote_average: movie.vote_average,
                        release_date: movie.release_date
                    });
                    this.showNotification("Added to watchlist");
                }
                localStorage.setItem('cineseek_watchlist', JSON.stringify(this.watchlist));
                this.updateWatchlistCount();
                
                // Refresh modal UI
                this.openModal(movie.id);
            }

            toggleWatchlist() {
                this.fetchMovies('watchlist');
            }

            updateWatchlistCount() {
                this.watchlistCountEl.innerText = this.watchlist.length;
            }

            handleSearch() {
                const query = this.searchInput.value.trim();
                if (query.length > 2) {
                    this.fetchMovies('search', query);
                } else if (query.length === 0) {
                    this.fetchMovies(this.selectedGenres.length > 0 ? 'discover' : 'trending');
                }
            }

            resetToHome() {
                this.searchInput.value = '';
                this.clearGenres();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }

            // UTILS
            showLoader(show) {
                if (this.loader) {
                    this.loader.style.display = show ? 'flex' : 'none';
                }
            }

            showNotification(text) {
                const toast = document.getElementById('notification');
                document.getElementById('notificationText').innerText = text;
                toast.classList.remove('translate-y-24', 'opacity-0');
                setTimeout(() => {
                    toast.classList.add('translate-y-24', 'opacity-0');
                }, 3000);
            }

            debounce(func, wait) {
                let timeout;
                return function(...args) {
                    clearTimeout(timeout);
                    timeout = setTimeout(() => func.apply(this, args), wait);
                };
            }
        }

        // Initialize App on load
        window.app = new CineSeekApp();

        // Handle ESC key for modal
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') app.closeModal();
        });