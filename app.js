// Country code to English name mapping
const countryNames = {
  EN: 'United Kingdom', DE: 'Germany', BG: 'Bulgaria', AZ: 'Azerbaijan',
  BE: 'Belgium', NL: 'Netherlands', CZ: 'Czech Republic', DK: 'Denmark',
  EE: 'Estonia', FR: 'France', AT: 'Austria', PL: 'Poland',
  SK: 'Slovakia', IT: 'Italy', RS: 'Serbia', LU: 'Luxembourg',
  NO: 'Norway', RU: 'Russia', SE: 'Sweden', LV: 'Latvia',
  LT: 'Lithuania', FI: 'Finland', INT: 'International', ES: 'Spain',
  PT: 'Portugal', HU: 'Hungary', RO: 'Romania', HR: 'Croatia',
  SL: 'Slovenia', CH: 'Switzerland', IE: 'Ireland', GR: 'Greece',
  TR: 'Turkey', UA: 'Ukraine', BY: 'Belarus', MD: 'Moldova',
  AL: 'Albania', MK: 'North Macedonia', BA: 'Bosnia & Herzegovina',
  ME: 'Montenegro', IS: 'Iceland', XK: 'Kosovo', US: 'United States',
  CA: 'Canada',
};

// State
let stations = [];
let filteredStations = [];
let currentStation = null;
let isPlaying = false;

// DOM elements
const audio = document.getElementById('audioPlayer');
const btnPlay = document.getElementById('btnPlay');
const btnStop = document.getElementById('btnStop');
const iconPlay = document.getElementById('iconPlay');
const iconPause = document.getElementById('iconPause');
const eqBars = document.getElementById('eqBars');
const currentStationEl = document.getElementById('currentStation');
const currentMetaEl = document.getElementById('currentMeta');
const searchInput = document.getElementById('searchInput');
const btnClear = document.getElementById('btnClear');
const filterCountry = document.getElementById('filterCountry');
const filterGenre = document.getElementById('filterGenre');
const stationList = document.getElementById('stationList');
const stationCount = document.getElementById('stationCount');
const volumeSlider = document.getElementById('volumeSlider');
const btnSpeed = document.getElementById('btnSpeed');
const speedResult = document.getElementById('speedResult');
const btnCloseSpeed = document.getElementById('btnCloseSpeed');

// Load stations
async function loadStations() {
  try {
    const res = await fetch('stations.json');
    stations = await res.json();
    initFilters();
    filteredStations = stations;
    renderStations();
  } catch (e) {
    stationList.innerHTML = '<div class="empty-state"><div class="icon">!</div><p>加载电台数据失败</p></div>';
  }
}

// Initialize filter dropdowns
function initFilters() {
  const countries = [...new Set(stations.map(s => s.country))].sort();
  const genres = [...new Set(stations.flatMap(s => s.genre.split(', ')))].sort();

  countries.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = `${countryNames[c] || c} (${c})`;
    filterCountry.appendChild(opt);
  });

  genres.forEach(g => {
    const opt = document.createElement('option');
    opt.value = g;
    opt.textContent = g;
    filterGenre.appendChild(opt);
  });
}

// Render station list
function renderStations() {
  stationCount.textContent = `共 ${filteredStations.length} 个电台`;

  if (filteredStations.length === 0) {
    stationList.innerHTML = '<div class="empty-state"><div class="icon">?</div><p>未找到匹配的电台</p></div>';
    return;
  }

  stationList.innerHTML = filteredStations.map((s, i) => {
    const displayCountry = countryNames[s.country] || s.country;
    const isActive = currentStation && currentStation.url === s.url;
    return `
      <div class="station-card${isActive ? ' active' : ''}" data-url="${encodeURIComponent(s.url)}" data-index="${i}">
        <div class="station-country-badge">${s.country}</div>
        <div class="station-info">
          <div class="station-title">${escapeHtml(s.name)}</div>
          <div class="station-detail">
            <span>${escapeHtml(s.genre)}</span>
            <span>${displayCountry}</span>
          </div>
          <div class="station-url">${escapeHtml(s.url)}</div>
        </div>
        <div class="station-bitrate">${s.bitrate}kbps</div>
        <div class="station-play-icon">
          <svg viewBox="0 0 24 24" width="20" height="20"><polygon points="5,3 19,12 5,21" fill="currentColor"/></svg>
        </div>
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Filter stations
function applyFilters() {
  const query = searchInput.value.toLowerCase().trim();
  const country = filterCountry.value;
  const genre = filterGenre.value;

  filteredStations = stations.filter(s => {
    if (country && s.country !== country) return false;
    if (genre && !s.genre.includes(genre)) return false;
    if (query) {
      const searchStr = `${s.name} ${s.genre} ${s.country} ${countryNames[s.country] || ''}`.toLowerCase();
      return searchStr.includes(query);
    }
    return true;
  });

  renderStations();
}

// Resolve the actual playback URL
// If we're on HTTPS and the stream is HTTP, route through our proxy to avoid mixed content blocking
function getStreamUrl(url) {
  const isSecurePage = location.protocol === 'https:';
  const isHttpStream = url.startsWith('http://');
  if (isSecurePage && isHttpStream) {
    return '/api/proxy?url=' + encodeURIComponent(url);
  }
  return url;
}

// Play station
function playStation(station) {
  currentStation = station;

  // Reset audio element completely to avoid stale state
  audio.pause();
  audio.removeAttribute('src');
  audio.load();

  audio.src = getStreamUrl(station.url);
  audio.load();

  audio.play().catch(() => {});

  currentStationEl.textContent = station.name;
  currentMetaEl.textContent = `${station.genre} · ${countryNames[station.country] || station.country} · ${station.bitrate}kbps`;

  btnPlay.disabled = false;
  btnStop.disabled = false;
  isPlaying = true;
  updatePlayState();
  renderStations();
}

function updatePlayState() {
  if (isPlaying) {
    iconPlay.style.display = 'none';
    iconPause.style.display = 'block';
    eqBars.classList.add('active');
  } else {
    iconPlay.style.display = 'block';
    iconPause.style.display = 'none';
    eqBars.classList.remove('active');
  }
}

// Network speed test
async function runSpeedTest() {
  btnSpeed.disabled = true;
  btnSpeed.textContent = '测速中...';
  speedResult.style.display = 'block';

  const speedDown = document.getElementById('speedDown');
  const speedLatency = document.getElementById('speedLatency');
  const speedStatus = document.getElementById('speedStatus');

  speedDown.textContent = '测量中...';
  speedLatency.textContent = '测量中...';
  speedStatus.textContent = '测量中...';

  try {
    // Latency test
    const latencies = [];
    for (let i = 0; i < 3; i++) {
      const latencyStart = performance.now();
      try {
        await fetch('https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js?ping=' + Date.now(), {
          cache: 'no-store',
          mode: 'cors',
        });
        latencies.push(Math.round(performance.now() - latencyStart));
      } catch {
        // skip
      }
    }

    if (latencies.length > 0) {
      const avgLatency = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
      speedLatency.textContent = `${avgLatency} ms`;
    } else {
      speedLatency.textContent = '超时';
    }

    // Download speed test - use larger files for more accurate results
    const testUrls = [
      'https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js',
      'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
      'https://cdn.jsdelivr.net/npm/lodash@4.17.21/lodash.min.js',
    ];

    let totalBytes = 0;
    let totalTime = 0;

    for (const url of testUrls) {
      const start = performance.now();
      try {
        const res = await fetch(url + '?_t=' + Date.now(), { cache: 'no-store' });
        const blob = await res.blob();
        const elapsed = (performance.now() - start) / 1000;
        totalBytes += blob.size;
        totalTime += elapsed;
      } catch {
        // skip failed downloads
      }
    }

    if (totalTime > 0 && totalBytes > 0) {
      const speedMbps = ((totalBytes * 8) / totalTime / 1000000).toFixed(2);
      speedDown.textContent = `${speedMbps} Mbps`;

      if (parseFloat(speedMbps) >= 5) {
        speedStatus.textContent = '优秀 - 可流畅播放所有电台';
        speedStatus.style.color = '#10b981';
      } else if (parseFloat(speedMbps) >= 1) {
        speedStatus.textContent = '良好 - 可播放大部分电台';
        speedStatus.style.color = '#f59e0b';
      } else {
        speedStatus.textContent = '较慢 - 建议选择低码率电台';
        speedStatus.style.color = '#ef4444';
      }
    } else {
      speedDown.textContent = '测试失败';
      speedStatus.textContent = '无法完成测速';
      speedStatus.style.color = '#ef4444';
    }
  } catch (e) {
    speedLatency.textContent = '失败';
    speedDown.textContent = '失败';
    speedStatus.textContent = '网络连接异常';
    speedStatus.style.color = '#ef4444';
  }

  btnSpeed.disabled = false;
  btnSpeed.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" fill="currentColor"/></svg> 网络测速';
}

// Event listeners
stationList.addEventListener('click', (e) => {
  const card = e.target.closest('.station-card');
  if (!card) return;
  const url = decodeURIComponent(card.dataset.url);
  const station = filteredStations.find(s => s.url === url);
  if (station) playStation(station);
});

btnPlay.addEventListener('click', () => {
  if (!currentStation) return;
  if (isPlaying) {
    audio.pause();
    isPlaying = false;
  } else {
    audio.play().catch(() => {});
    isPlaying = true;
  }
  updatePlayState();
});

btnStop.addEventListener('click', () => {
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  isPlaying = false;
  currentStation = null;
  currentStationEl.textContent = '未选择电台';
  currentMetaEl.textContent = '点击下方电台开始收听';
  btnPlay.disabled = true;
  btnStop.disabled = true;
  updatePlayState();
  renderStations();
});

volumeSlider.addEventListener('input', () => {
  audio.volume = volumeSlider.value / 100;
});

searchInput.addEventListener('input', () => {
  btnClear.style.display = searchInput.value ? 'block' : 'none';
  applyFilters();
});

btnClear.addEventListener('click', () => {
  searchInput.value = '';
  btnClear.style.display = 'none';
  applyFilters();
});

filterCountry.addEventListener('change', applyFilters);
filterGenre.addEventListener('change', applyFilters);

btnSpeed.addEventListener('click', runSpeedTest);
btnCloseSpeed.addEventListener('click', () => {
  speedResult.style.display = 'none';
});

audio.addEventListener('playing', () => {
  if (currentStation) {
    isPlaying = true;
    updatePlayState();
  }
});

// Init
audio.volume = 0.8;
loadStations();
