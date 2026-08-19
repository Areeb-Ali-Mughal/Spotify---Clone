let currentSong = new Audio();
let songs = [];
let currFolder = "";
let currentSongIndex = -1;

// Live Server / VS Code Preview cannot always show directory listings.
// Put your MP3 files in the matching folder and add their filenames here.
// Example: "songs/Diljit/song.mp3"
const SONG_MANIFEST = {
    "songs/Diljit": ["song.mp3"]
};

const $ = (selector) => document.querySelector(selector);
const playBtn = $("#play");
const previousBtn = $("#previous");
const nextBtn = $("#next");
const audio = currentSong;

function secondsToMinutesSeconds(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function setPlayIcon(isPlaying) {
    if (playBtn) playBtn.src = isPlaying ? "img/pause.svg" : "img/play.svg";
}

function cleanSongName(song) {
    try {
        return decodeURIComponent(song);
    } catch {
        return song;
    }
}

function songUrl(folder, song) {
    return `/${folder}/${encodeURIComponent(song).replace(/%2F/g, "/")}`;
}

async function getSongs(folder) {
    currFolder = folder;
    let foundSongs = [];

    // First try the original directory-listing method.
    try {
        const response = await fetch(`/${folder}/`, { cache: "no-store" });
        if (response.ok) {
            const html = await response.text();
            const div = document.createElement("div");
            div.innerHTML = html;
            const anchors = div.getElementsByTagName("a");

            for (const element of anchors) {
                const href = element.getAttribute("href") || "";
                if (href.toLowerCase().endsWith(".mp3")) {
                    const name = decodeURIComponent(href.split("/").pop());
                    if (name) foundSongs.push(name);
                }
            }
        }
    } catch (error) {
        console.warn("Directory listing unavailable. Using song manifest.", error);
    }

    // Fallback for Live Server / VS Code Preview.
    if (!foundSongs.length && SONG_MANIFEST[folder]) {
        foundSongs = [...SONG_MANIFEST[folder]];
    }

    songs = [...new Set(foundSongs)];
    currentSongIndex = songs.length ? 0 : -1;

    renderSongList();
    return songs;
}

function renderSongList() {
    const songList = $(".songList ul");
    if (!songList) return;

    songList.innerHTML = "";

    if (!songs.length) {
        songList.innerHTML = `<li class="no-songs"><div class="info"><div>No songs found</div><div>Add an .mp3 file to this album folder.</div></div></li>`;
        return;
    }

    songs.forEach((song, index) => {
        const li = document.createElement("li");
        li.innerHTML = `
            <img class="invert" width="34" src="img/music.svg" alt="">
            <div class="info">
                <div>${escapeHtml(cleanSongName(song))}</div>
                <div>Local song</div>
            </div>
            <div class="playnow">
                <span>Play Now</span>
                <img class="invert" src="img/play.svg" alt="">
            </div>`;

        li.addEventListener("click", () => playMusic(song));
        songList.appendChild(li);
    });
}

function escapeHtml(value) {
    return value.replace(/[&<>'"]/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;"
    }[char]));
}

function playMusic(track, pause = false) {
    if (!track) return;

    const index = songs.indexOf(track);
    if (index !== -1) currentSongIndex = index;

    currentSong.src = songUrl(currFolder, track);
    currentSong.load();

    $(".songinfo").textContent = cleanSongName(track);
    $(".songtime").textContent = "00:00 / 00:00";
    $(".circle").style.left = "0%";

    if (!pause) {
        currentSong.play()
            .then(() => setPlayIcon(true))
            .catch(error => console.error("Song could not be played:", error));
    } else {
        setPlayIcon(false);
    }
}

async function displayAlbums() {
    const cardContainer = $(".cardContainer");
    if (!cardContainer) return;
    cardContainer.innerHTML = "";

    let folders = [];

    // Try the original server directory listing first.
    try {
        const response = await fetch("/songs/", { cache: "no-store" });
        if (response.ok) {
            const html = await response.text();
            const div = document.createElement("div");
            div.innerHTML = html;
            const anchors = div.getElementsByTagName("a");

            for (const anchor of anchors) {
                const href = anchor.getAttribute("href") || "";
                if (!href || href.includes(".htaccess")) continue;
                const match = href.match(/songs\/([^/]+)\/$/i);
                if (match) folders.push(decodeURIComponent(match[1]));
            }
        }
    } catch (error) {
        console.warn("Album directory listing unavailable. Using fallback albums.");
    }

    // Fallback album list for Live Server / VS Code Preview.
    if (!folders.length) {
        folders = ["Angry_(mood)", "Bright_(mood)", "Chill_(mood)", "Dark_(mood)", "Diljit", "Funky_(mood)", "Love_(mood)", "Uplifting_(mood)", "cs", "ncs", "karan aujla"];
    }

    folders = [...new Set(folders)];

    for (const folder of folders) {
        try {
            const response = await fetch(`/songs/${encodeURIComponent(folder)}/info.json`, { cache: "no-store" });
            if (!response.ok) continue;
            const info = await response.json();

            const card = document.createElement("div");
            card.className = "card";
            card.dataset.folder = folder;
            card.innerHTML = `
                <div class="play">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 20V4L19 12L5 20Z" stroke="#141B34" fill="#000" stroke-width="1.5" stroke-linejoin="round" />
                    </svg>
                </div>
                <img src="/songs/${encodeURIComponent(folder)}/cover.jpg" alt="${escapeHtml(info.title || folder)}">
                <h2>${escapeHtml(info.title || folder)}</h2>
                <p>${escapeHtml(info.description || "")}</p>`;

            card.addEventListener("click", async () => {
                const loadedSongs = await getSongs(`songs/${folder}`);
                if (loadedSongs.length) playMusic(loadedSongs[0]);
            });

            cardContainer.appendChild(card);
        } catch (error) {
            console.warn(`Could not load album: ${folder}`, error);
        }
    }
}

function playNext() {
    if (!songs.length) return;
    const nextIndex = currentSongIndex + 1;
    if (nextIndex < songs.length) {
        playMusic(songs[nextIndex]);
    }
}

function playPrevious() {
    if (!songs.length) return;
    const previousIndex = currentSongIndex - 1;
    if (previousIndex >= 0) {
        playMusic(songs[previousIndex]);
    } else {
        currentSong.currentTime = 0;
    }
}

async function main() {
    await getSongs("songs/ncs");
    if (songs.length) playMusic(songs[0], true);
    await displayAlbums();

    playBtn?.addEventListener("click", () => {
        if (!currentSong.src) {
            if (songs.length) playMusic(songs[0]);
            return;
        }

        if (currentSong.paused) {
            currentSong.play().then(() => setPlayIcon(true)).catch(console.error);
        } else {
            currentSong.pause();
        }
    });

    currentSong.addEventListener("play", () => setPlayIcon(true));
    currentSong.addEventListener("pause", () => setPlayIcon(false));

    currentSong.addEventListener("timeupdate", () => {
        const duration = currentSong.duration;
        $(".songtime").textContent = `${secondsToMinutesSeconds(currentSong.currentTime)} / ${secondsToMinutesSeconds(duration)}`;
        if (Number.isFinite(duration) && duration > 0) {
            $(".circle").style.left = `${(currentSong.currentTime / duration) * 100}%`;
        }
    });

    currentSong.addEventListener("ended", playNext);

    $(".seekbar")?.addEventListener("click", event => {
        if (!Number.isFinite(currentSong.duration) || currentSong.duration <= 0) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const percent = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        currentSong.currentTime = currentSong.duration * percent;
    });

    $(".hamburger")?.addEventListener("click", () => {
        $(".left").style.left = "0";
    });

    $(".close")?.addEventListener("click", () => {
        $(".left").style.left = "-120%";
    });

    previousBtn?.addEventListener("click", playPrevious);
    nextBtn?.addEventListener("click", playNext);

    const volumeInput = $(".range input");
    const volumeIcon = $(".volume > img");

    if (volumeInput) {
        currentSong.volume = Number(volumeInput.value || 50) / 100;
        volumeInput.addEventListener("input", event => {
            const value = Number(event.target.value) / 100;
            currentSong.volume = value;
            volumeIcon.src = value === 0 ? "img/mute.svg" : "img/volume.svg";
        });
    }

    volumeIcon?.addEventListener("click", () => {
        if (currentSong.volume > 0) {
            currentSong.dataset.previousVolume = currentSong.volume;
            currentSong.volume = 0;
            volumeInput.value = 0;
            volumeIcon.src = "img/mute.svg";
        } else {
            const previousVolume = Number(currentSong.dataset.previousVolume || 0.1);
            currentSong.volume = previousVolume;
            volumeInput.value = Math.round(previousVolume * 100);
            volumeIcon.src = "img/volume.svg";
        }
    });

    // Home button: return to the album view and close mobile sidebar.
    const homeButton = $(".home ul li:first-child");
    homeButton?.addEventListener("click", () => {
        $(".left").style.left = "-120%";
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Simple search button: focus a browser prompt and scroll to matching album.
    const searchButton = $(".home ul li:nth-child(2)");
    searchButton?.addEventListener("click", () => {
        const query = prompt("Search playlist or artist:");
        if (!query) return;
        const cards = Array.from(document.querySelectorAll(".card"));
        const match = cards.find(card => card.textContent.toLowerCase().includes(query.toLowerCase()));
        if (match) match.scrollIntoView({ behavior: "smooth", block: "center" });
        else alert("No matching playlist found.");
    });
}

main().catch(error => console.error("Spotify Clone error:", error));
